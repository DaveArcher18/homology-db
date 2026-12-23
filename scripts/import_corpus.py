#!/usr/bin/env python3
"""Load corpus/cohomology-tables-v1 into schema/v0.1.sql, then check it.

    python3 scripts/import_corpus.py --db /tmp/homology-db-v01.sqlite3

One derivation the loader performs, stated so it is not a silent assumption:

    H^n(X; Z)  ≅  Free(H_n) ⊕ Torsion(H_{n-1})        (universal coefficients)

The upstream ring record lists the chosen classes, not the group. So the
cohomology groups over Z are derived from the homology record. For a field the
rank is the dimension, and the number of chosen classes is checked against it.

The three checks after the load are the ones ADR 0009 names:

1. every Steenrod coordinate names a class that exists;
2. the producer's slot ledger agrees with the instability rule;
3. every computed slot has exactly one image per source class.

A fourth check joins them: every ring-product coefficient names a class that
exists (`ring_dangling_products`), because a product's positions are JSON too.

The database records the identity of the corpus it holds (`meta`), so a D1 load
and a `corpus/` checkout cannot drift apart without `scripts/verify_v01.py`
noticing. See `corpus_sha256` for the recipe.
"""

from __future__ import annotations

import argparse
import hashlib
import math
import json
import sqlite3
import sys
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path

from import_homotopy import load_homotopy, load_homotopy_sources
from collections import defaultdict
from typing import Any

sys.path.insert(0, str(Path(__file__).resolve().parent))

from checks_v01 import (
    check_coverage,
    check_dangling,
    check_ledger,
    check_ring_products,
    check_slots,
)
from record_checks import check_documents
from import_projection import load_projection

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
SCHEMA = REPOSITORY_ROOT / "schema" / "v0.2.sql"
PROJECTION_SCHEMA = REPOSITORY_ROOT / "schema" / "projection.sql"
CORPUS = REPOSITORY_ROOT / "corpus" / "cohomology-tables-v1"

DEFAULT_DB = Path("/tmp/homology-db-v01.sqlite3")
SLOT_RULE = "steenrod-slots/1"
# The version of schema/v0.2.sql, recorded in `meta`. Not the manifest's
# `schema_version`, which names the shape of the corpus files instead.
SCHEMA_VERSION = "0.2"

THEORIES = {
    "HZ": ("Integral homology and cohomology", None),
    "HQ": ("Rational homology and cohomology", None),
    **{f"HF_{p}": (f"mod {p} homology and cohomology", p) for p in (2, 3, 5, 7, 11)},
}


def digest(value: Any) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


def corpus_sha256(corpus: Path) -> str:
    """The identity of an import source: one hash over every file it ships.

    The database records this so that D1 and `corpus/` cannot drift apart without
    saying so. The recipe is reproducible without this script: the digest is
    SHA-256 over these bytes, in this order,

        <slug>\\n<sha256 of that space file>\\n     once per space, sorted by slug
        <the raw bytes of manifest.json>

    which a shell user reproduces exactly with

        cd corpus/cohomology-tables-v1
        { for file in $(printf '%s\\n' spaces/*.json | LC_ALL=C sort); do
            basename "$file" .json
            shasum -a 256 "$file" | cut -d' ' -f1
          done
          cat manifest.json
        } | shasum -a 256

    (`sha256sum` in place of `shasum -a 256` on GNU systems.) Sorting by file
    name, not by hash, keeps the order a property of the corpus rather than of
    its content: a renamed space changes the hash without shuffling the list.
    Only `spaces/*.json` and `manifest.json` are covered; any other file in the
    directory is not part of the corpus identity.
    """
    hasher = hashlib.sha256()
    for path in sorted((corpus / "spaces").glob("*.json"), key=lambda entry: entry.name):
        hasher.update(path.stem.encode("utf-8") + b"\n")
        hasher.update(hashlib.sha256(path.read_bytes()).hexdigest().encode("ascii") + b"\n")
    hasher.update((corpus / "manifest.json").read_bytes())
    return hasher.hexdigest()


def torsion_order(value: Any) -> int:
    """Parse a decimal integer > 1; malformed notation such as 2^2 raises."""
    if isinstance(value, bool) or not isinstance(value, (int, str)):
        raise ValueError(f"invalid torsion order {value!r}")
    text = str(value)
    if not (text.isascii() and text.isdigit()) or int(text) <= 1:
        raise ValueError(f"torsion order must be a decimal integer > 1, got {value!r}")
    return int(text)


def insert_group(connection: sqlite3.Connection, stats: dict[str, int], space_id: str,
                 theory_id: str, variant: str, degree: int, entry: dict[str, Any]) -> None:
    rank = entry.get("rank") or 0
    orders = [torsion_order(value) for value in entry.get("torsion", [])]
    connection.execute(
        "INSERT INTO groups VALUES (?, ?, ?, ?, ?, ?, ?)",
        (space_id, theory_id, variant, degree, rank, math.lcm(*orders) if orders else 0,
         ",".join(str(order) for order in sorted(orders))),
    )
    for position, order in enumerate(orders, start=1):
        connection.execute(
            "INSERT INTO group_torsion VALUES (?, ?, ?, ?, ?, ?)",
            (space_id, theory_id, variant, degree, position, order),
        )
    stats["groups"] += 1


def terms_from_coefficients(coefficients: list[Any]) -> str:
    """Coordinates are indexed from 1, in the target degree's class list."""
    pairs = []
    for index, coefficient in enumerate(coefficients):
        if str(coefficient) in ("0", "-0", ""):
            continue
        pairs.append([index + 1, str(coefficient)])
    return json.dumps(pairs, separators=(",", ":"))


def insert_computation_provenance(connection: sqlite3.Connection, computation_id: str,
                                  computation: dict[str, Any], document: dict[str, Any],
                                  stats: dict[str, int]) -> None:
    """Record date/git/tools provenance shared by theory and Steenrod computations."""
    tools = dict(computation.get("tools") or {})
    if not computation.get("version") and computation.get("generator"):
        tools["generator"] = computation["generator"]
    dirty = computation.get("git_dirty")
    facets = ((document.get("upstream") or {}).get("complex") or {}).get("facets_sha256")
    connection.execute(
        "INSERT INTO computation_provenance VALUES (?, ?, ?, ?, ?, ?)",
        (
            computation_id, facets, computation.get("git_commit"),
            None if dirty is None else (1 if dirty else 0),
            computation.get("date"), json.dumps(tools, sort_keys=True),
        ),
    )
    stats["provenance"] += 1


def load_space(connection: sqlite3.Connection, document: dict[str, Any], stats: dict[str, int]) -> None:
    space_id = document["id"]
    connection.execute(
        "INSERT INTO spaces VALUES (?, ?, ?)",
        (space_id, document["name"], document.get("kind") or "finite"),
    )
    stats["spaces"] += 1

    for citation in document.get("citations", []):
        connection.execute(
            "INSERT OR IGNORE INTO citations VALUES (?, ?, ?, ?, ?, ?)",
            (
                citation["id"],
                citation.get("title") or citation["id"],
                json.dumps(citation.get("authors", [])),
                citation.get("year"),
                citation.get("url"),
                citation.get("source_kind"),
            ),
        )
        connection.execute(
            "INSERT OR IGNORE INTO space_citations VALUES (?, ?, ?, ?)",
            (space_id, citation["id"], citation.get("role") or "model_and_homology",
             citation.get("locator")),
        )
        stats["space_citations"] += 1

    coverage = document.get("coverage") or {}
    through = coverage.get("computed_through_degree")
    above = coverage.get("upper_vanishing_starts_at")
    if through is None:
        # A space derived from the upstream rather than the catalogue has no
        # catalogue coverage block; its window is the degrees it reports.
        degrees = [
            entry["degree"]
            for section in document["theories"].values()
            for entry in (section.get("homology") or {}).get("degrees", [])
        ]
        if degrees:
            through = max(degrees)
            above = through + 1

    def claim(theory_id: str, variant: str, aspect: str) -> None:
        if through is None:
            return
        if coverage.get("kind") == "periodic" and coverage.get("period") is not None:
            connection.execute(
                "INSERT INTO coverage VALUES (?, ?, ?, ?, 'periodic', ?, NULL, ?, ?)",
                (space_id, theory_id, variant, aspect, through,
                 coverage["period"], coverage.get("detail")),
            )
            stats["coverage"] += 1
            return
        if above is None:
            return
        connection.execute(
            "INSERT INTO coverage VALUES (?, ?, ?, ?, 'vanishes_above', ?, ?, NULL, ?)",
            (space_id, theory_id, variant, aspect, through, above, coverage.get("detail")),
        )
        stats["coverage"] += 1

    for theory_id, section in document["theories"].items():
        homology = (section.get("homology") or {}).get("degrees", [])
        cohomology = (section.get("cohomology") or {}).get("degrees", [])

        # ---- ring
        ring = section.get("ring")
        if ring is not None:
            algebra = {
                "presentation": ring.get("presentation"),
                "algebra_generators": ring.get("algebra_generators", []),
                "relations": ring.get("relations", []),
                "products": ring.get("products", []),
                "product_shape": ["a_degree", "a_index", "b_degree", "b_index",
                                  "coefficients"],
            }
            complete = (section.get("cohomology") or {}).get("complete") is True
            connection.execute(
                "INSERT INTO rings VALUES (?, ?, ?, ?, ?, 'imported_unreviewed')",
                (space_id, theory_id, json.dumps(algebra, sort_keys=True,
                                                 separators=(",", ":")),
                 1 if complete else 0, "zero" if complete else "unknown"),
            )
            stats["rings"] += 1
            claim(theory_id, "cohomology", "ring")

            computation_id = f"cohomology-tables:{space_id}:{theory_id}"
            computation = section.get("computation")
            if not computation:
                raise SystemExit(f"{space_id}/{theory_id}: no computation record")
            connection.execute(
                "INSERT INTO computations VALUES (?, ?, ?, ?, ?, ?, ?)",
                (
                    computation_id,
                    space_id,
                    computation["algorithm_id"],
                    computation["engine"],
                    computation.get("version"),
                    computation.get("citation"),
                    computation.get("model_source"),
                ),
            )
            stats["computations"] += 1
            insert_computation_provenance(
                connection, computation_id, computation, document, stats
            )

        # ---- homology and cohomology groups
        for entry in homology:
            insert_group(connection, stats, space_id, theory_id, "homology", entry["degree"], entry)
        for entry in cohomology:
            degree = entry["degree"]
            insert_group(connection, stats, space_id, theory_id, "cohomology", degree, entry)
            for position, label in enumerate(entry.get("classes", []), start=1):
                connection.execute(
                    "INSERT INTO cohomology_generators VALUES (?, ?, ?, ?, ?)",
                    (space_id, theory_id, degree, position, label),
                )
                stats["classes"] += 1

        claim(theory_id, "homology", "groups")
        claim(theory_id, "cohomology", "groups")

    # ---- Steenrod
    for prime, record in document.get("steenrod", {}).items():
        theory_id = f"HF_{prime}"
        computation_id = f"cohomology-tables:{space_id}:F{prime}"
        computation = record.get("computation")
        if not computation:
            raise SystemExit(f"{space_id}/F{prime}: no computation record")
        connection.execute(
            "INSERT INTO computations VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                computation_id,
                space_id,
                computation["algorithm_id"],
                computation["engine"],
                computation.get("version"),
                computation.get("citation"),
                computation.get("generator"),
            ),
        )
        stats["computations"] += 1
        insert_computation_provenance(
            connection, computation_id, computation, document, stats
        )

        basis = [
            (degree, position, label)
            for degree, position, label in connection.execute(
                "SELECT degree, position, label FROM cohomology_generators "
                "WHERE space_id = ? AND theory_id = ? ORDER BY degree, position",
                (space_id, theory_id),
            )
        ]
        connection.execute(
            "INSERT INTO steenrod_modules VALUES (?, ?, ?, ?, ?, 'imported_unreviewed')",
            (space_id, theory_id, computation_id, SLOT_RULE, digest(basis)),
        )
        stats["modules"] += 1
        claim(theory_id, "cohomology", "steenrod_module")

        for operation in record.get("operations", []):
            op, power, source_degree, source_position, image_degree, coefficients = operation
            connection.execute(
                "INSERT INTO steenrod_actions VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    space_id, theory_id, op, 0 if op == "beta" else power,
                    source_degree, source_position, image_degree,
                    terms_from_coefficients(coefficients),
                ),
            )
            stats["actions"] += 1

        for kind in ("wu", "stiefel_whitney"):
            entries = record.get(kind)
            if not isinstance(entries, list):
                continue
            for entry in entries:
                connection.execute(
                    "INSERT INTO characteristic_classes VALUES (?, ?, ?, ?, ?)",
                    (space_id, theory_id, kind, entry["degree"],
                     terms_from_coefficients(entry.get("coefficients", []))),
                )
                stats["characteristic_classes"] += 1

    load_homotopy(connection, document, stats)


def load_document(
    connection: sqlite3.Connection,
    document: dict[str, Any],
    stats: dict[str, int],
    failures: list[str],
) -> None:
    """Load one space inside a savepoint: all of it, or none of it.

    A failure halfway through a space would otherwise leave the rows it already
    wrote behind with nothing to attach them to. The counters are rolled back
    with the rows, so a rejected space is not reported as loaded.
    """
    before = dict(stats)
    connection.execute("SAVEPOINT space")
    try:
        load_space(connection, document, stats)
    except (sqlite3.IntegrityError, ValueError) as error:
        failures.append(f"{document['id']}: {error}")
        stats.clear()
        stats.update(before)
        try:
            connection.execute("ROLLBACK TO space")
            connection.execute("RELEASE space")
        except sqlite3.Error as rollback_error:
            # A savepoint that will not roll back means the transaction can no
            # longer be trusted; say it and stop rather than commit a database
            # that claims to be checked.
            message = (
                f"{document['id']}: ROLLBACK FAILED after a failed load; "
                f"this space may hold partial rows: {rollback_error}"
            )
            failures.append(message)
            print(f"FATAL: {message}", file=sys.stderr)
            raise
    else:
        connection.execute("RELEASE space")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--corpus", type=Path, default=CORPUS)
    parser.add_argument("--report", type=Path, default=None)
    arguments = parser.parse_args()

    if arguments.db.exists():
        arguments.db.unlink()
    arguments.db.parent.mkdir(parents=True, exist_ok=True)

    stats: defaultdict[str, int] = defaultdict(int)
    failures: list[str] = []

    with closing(sqlite3.connect(arguments.db)) as connection:
        connection.executescript(SCHEMA.read_text(encoding="utf-8"))
        connection.executescript(PROJECTION_SCHEMA.read_text(encoding="utf-8"))
        connection.execute("PRAGMA foreign_keys = ON")

        for theory_id, (name, prime) in THEORIES.items():
            connection.execute(
                "INSERT INTO theories VALUES (?, ?, 'ordinary', ?)",
                (theory_id, name, None if prime is None else json.dumps({"p": prime})),
            )

        manifest = json.loads((arguments.corpus / "manifest.json").read_text())
        for theorem in manifest.get("theorems", []):
            connection.execute(
                "INSERT INTO theorems VALUES (?, ?, ?, ?, NULL, ?)",
                (theorem["id"], theorem["name"], theorem["statement"],
                 theorem.get("citation"), theorem.get("locator")),
            )
        for group in manifest.get("pi1_groups", []):
            connection.execute(
                "INSERT INTO homotopy_groups VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)",
                (
                    group["id"], group["name"], group["kind"],
                    group.get("free_rank"),
                    json.dumps(group["torsion"]) if group.get("torsion") is not None else None,
                    json.dumps(group["generators"]) if group.get("generators") is not None else None,
                    json.dumps(group["relations"]) if group.get("relations") is not None else None,
                    json.dumps(group["factors"]) if group.get("factors") is not None else None,
                    group.get("citation"), group.get("locator"), group.get("note"),
                ),
            )
        documents = [
            json.loads(path.read_text(encoding="utf-8"))
            for path in sorted((arguments.corpus / "spaces").glob("*.json"))
        ]
        checks_report = check_documents(documents, failures, require_all=True)
        corpus_hash = corpus_sha256(arguments.corpus)
        loaded_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        for document in documents:
            stats["slots_checked"] += check_slots(document, failures)
            # One space is one unit of work: a failure halfway through must not
            # leave the rows it already wrote behind.
            load_document(connection, document, stats, failures)

        load_homotopy_sources(connection, arguments.corpus, stats)
        load_projection(
            connection, documents, manifest, checks_report, stats, failures
        )

        for key, value in (
            ("schema_version", SCHEMA_VERSION), ("corpus_sha256", corpus_hash),
            ("loaded_at", loaded_at), ("spaces", str(stats["spaces"])),
        ):
            connection.execute("INSERT INTO meta VALUES (?, ?)", (key, value))
        connection.commit()

        check_dangling(connection, failures)
        check_ring_products(connection, failures)
        check_ledger(connection, failures, stats)
        check_coverage(connection, failures)

        stats["rows_total"] = sum(
            connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in (
                "spaces", "groups", "group_torsion", "cohomology_generators", "rings",
                "steenrod_actions", "characteristic_classes", "citations",
                "space_citations", "computations", "computation_provenance",
                "families", "space_metadata", "space_aliases", "space_tags",
                "group_derivations", "steenrod_slots", "theorem_metadata",
                "theorem_applications", "homotopy_evidence", "trust_checks",
            )
        )

    report = {
        "database": str(arguments.db),
        "corpus": manifest["counts"],
        "corpus_sha256": corpus_hash,
        "loaded": stats,
        "failures": failures,
    }
    print(json.dumps(report, indent=2))
    if arguments.report:
        arguments.report.write_text(json.dumps(report, indent=2) + "\n")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
