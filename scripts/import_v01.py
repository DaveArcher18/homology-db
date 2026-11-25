#!/usr/bin/env python3
"""Load corpus/cohomology-tables-v1 into schema/v0.1.sql, then check it.

    python3 scripts/import_v01.py --db /tmp/homology-db-v01.sqlite3

One derivation the loader performs, stated so it is not a silent assumption:

    H^n(X; Z)  ≅  Free(H_n) ⊕ Torsion(H_{n-1})        (universal coefficients)

The upstream ring record lists the chosen classes, not the group. So the
cohomology groups over Z are derived from the homology record. For a field the
rank is the dimension, and the number of chosen classes is checked against it.

The three checks after the load are the ones ADR 0009 names:

1. every Steenrod coordinate names a class that exists;
2. the producer's slot ledger agrees with the instability rule;
3. every computed slot has exactly one image per source class.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from collections import defaultdict
from typing import Any

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
SCHEMA = REPOSITORY_ROOT / "schema" / "v0.1.sql"
CORPUS = REPOSITORY_ROOT / "corpus" / "cohomology-tables-v1"

DEFAULT_DB = Path("/tmp/homology-db-v01.sqlite3")
SLOT_RULE = "steenrod-slots/1"

THEORIES = {
    "HZ": ("Integral homology and cohomology", None),
    "HQ": ("Rational homology and cohomology", None),
    "HF_2": ("mod 2 homology and cohomology", 2),
    "HF_3": ("mod 3 homology and cohomology", 3),
    "HF_5": ("mod 5 homology and cohomology", 5),
    "HF_7": ("mod 7 homology and cohomology", 7),
    "HF_11": ("mod 11 homology and cohomology", 11),
}


def digest(value: Any) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


def torsion_order(value: Any) -> int:
    text = str(value)
    digits = "".join(character for character in text if character.isdigit())
    if not digits:
        raise ValueError(f"cannot read a torsion order from {value!r}")
    return int(digits)


def terms_from_coefficients(coefficients: list[Any]) -> str:
    """Coordinates are indexed from 1, in the target degree's class list."""
    pairs = []
    for index, coefficient in enumerate(coefficients):
        if str(coefficient) in ("0", "-0", ""):
            continue
        pairs.append([index + 1, str(coefficient)])
    return json.dumps(pairs, separators=(",", ":"))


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
        if through is None or above is None:
            return
        connection.execute(
            "INSERT INTO coverage VALUES (?, ?, ?, ?, 'vanishes_above', ?, ?, NULL, ?)",
            (space_id, theory_id, variant, aspect, through, above, coverage.get("detail")),
        )
        stats["coverage"] += 1

    for theory_id, section in document["theories"].items():
        homology = (section.get("homology") or {}).get("degrees", [])
        cohomology = (section.get("cohomology") or {}).get("degrees", [])
        is_integral = theory_id == "HZ"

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
            connection.execute(
                "INSERT INTO rings VALUES (?, ?, ?, 1, 'zero', 'imported_unreviewed')",
                (space_id, theory_id, json.dumps(algebra, sort_keys=True,
                                                 separators=(",", ":"))),
            )
            stats["rings"] += 1
            claim(theory_id, "cohomology", "ring")

            computation_id = f"cohomology-tables:{space_id}:{theory_id}"
            connection.execute(
                "INSERT INTO computations VALUES (?, ?, ?, ?, ?, NULL, ?)",
                (
                    computation_id,
                    space_id,
                    "alexander-whitney-cup/1",
                    "FpKernel",
                    None,
                    ring.get("provenance") or section.get("provenance"),
                ),
            )
            stats["computations"] += 1

        # ---- homology groups
        ranks: dict[int, int] = {}
        torsions: dict[int, list[int]] = {}
        for entry in homology:
            degree = entry["degree"]
            rank = entry.get("rank") or 0
            orders = [torsion_order(value) for value in entry.get("torsion", [])]
            ranks[degree] = rank
            torsions[degree] = orders
            connection.execute(
                "INSERT INTO groups VALUES (?, ?, 'homology', ?, ?)",
                (space_id, theory_id, degree, rank),
            )
            for position, order in enumerate(orders, start=1):
                connection.execute(
                    "INSERT INTO group_torsion VALUES (?, ?, 'homology', ?, ?, ?)",
                    (space_id, theory_id, degree, position, order),
                )
            stats["groups"] += 1

        # ---- cohomology groups, by universal coefficients
        for entry in cohomology:
            degree = entry["degree"]
            labels = entry.get("classes", [])
            rank = ranks.get(degree, 0)
            orders = torsions.get(degree - 1, []) if is_integral else []
            connection.execute(
                "INSERT INTO groups VALUES (?, ?, 'cohomology', ?, ?)",
                (space_id, theory_id, degree, rank),
            )
            for position, order in enumerate(orders, start=1):
                connection.execute(
                    "INSERT INTO group_torsion VALUES (?, ?, 'cohomology', ?, ?, ?)",
                    (space_id, theory_id, degree, position, order),
                )
            stats["groups"] += 1
            if not is_integral and len(labels) != rank:
                stats.setdefault("class_count_mismatch", 0)
                stats["class_count_mismatch"] += 1
            for position, label in enumerate(labels, start=1):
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
        provenance = record.get("provenance") or {}
        connection.execute(
            "INSERT INTO computations VALUES (?, ?, ?, ?, ?, NULL, ?)",
            (
                computation_id,
                space_id,
                "cup-i/medina-mardones-def-7",
                "FpKernel",
                provenance.get("fpkernel_version"),
                provenance.get("generator"),
            ),
        )
        connection.execute(
            "INSERT INTO computation_provenance VALUES (?, ?, ?, ?, ?, ?)",
            (
                computation_id,
                (document.get("upstream", {}).get("complex") or {}).get("facets_sha256"),
                provenance.get("git_commit"),
                None if provenance.get("git_dirty") is None
                else (1 if provenance["git_dirty"] else 0),
                provenance.get("date"),
                json.dumps(
                    {
                        "fpkernel": provenance.get("fpkernel_version"),
                        "julia": provenance.get("julia_version"),
                    },
                    sort_keys=True,
                ),
            ),
        )
        stats["computations"] += 1
        stats["provenance"] += 1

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



def slot_shift(op: str, power: int, prime: int) -> int:
    if op == "beta":
        return 1
    if op == "Sq":
        return power
    return 2 * power * (prime - 1)


def enumerate_slots(dimension: int, prime: int) -> set[tuple[str, int, int]]:
    slots: set[tuple[str, int, int]] = set()
    if prime == 2:
        for k in range(1, dimension + 1):
            for n in range(0, dimension - k + 1):
                slots.add(("Sq", k, n))
    else:
        for n in range(0, dimension):
            slots.add(("beta", 1, n))
        k = 1
        while 2 * k * (prime - 1) <= dimension:
            for n in range(0, dimension - 2 * k * (prime - 1) + 1):
                slots.add(("P", k, n))
            k += 1
    return slots


def derived_status(op: str, power: int, degree: int) -> str:
    """Instability: the only reason an in-range slot is zero without being computed."""
    if op == "Sq":
        return "zero_by_degree" if power > degree else "computed"
    if op == "P":
        return "zero_by_degree" if 2 * power > degree else "computed"
    return "computed"


def check_slots(document: dict[str, Any], failures: list[str]) -> int:
    """Reconcile the producer's ledger against the rule ADR 0009 names."""
    checked = 0
    up = document.get("upstream", {}).get("complex") or {}
    dimension = up.get("dimension")
    for prime_key, record in document.get("steenrod", {}).items():
        prime = int(prime_key)
        if dimension is None:
            failures.append(f"{document['id']} F{prime}: no dimension to check against")
            continue
        expected = enumerate_slots(dimension, prime)
        reported = set()
        for slot in record.get("slots", []):
            op = slot["op"]
            power = 0 if op == "beta" else slot["k"]
            key = (op, power if op != "beta" else 1, slot["degree"])
            reported.add(key)
            if slot["image_degree"] != slot["degree"] + slot_shift(op, power, prime):
                failures.append(
                    f"{document['id']} F{prime}: {key} has image degree "
                    f"{slot['image_degree']}, expected "
                    f"{slot['degree'] + slot_shift(op, power, prime)}"
                )
            derived = derived_status(op, power, slot["degree"])
            if derived != slot["status"]:
                failures.append(
                    f"{document['id']} F{prime}: {key} reported "
                    f"{slot['status']}, derived {derived}"
                )
            checked += 1
        missing = expected - reported
        extra = reported - expected
        if missing or extra:
            failures.append(
                f"{document['id']} F{prime}: ledger differs from the enumeration "
                f"({len(missing)} missing, {len(extra)} extra, "
                f"e.g. missing {sorted(missing)[:3]}, extra {sorted(extra)[:3]})"
            )
    return checked


def check_ledger(connection: sqlite3.Connection, failures: list[str], stats: dict[str, int]) -> None:
    """The producer's slot ledger must agree with the instability rule."""
    for space_id, theory_id in connection.execute(
        "SELECT space_id, theory_id FROM steenrod_modules ORDER BY space_id, theory_id"
    ):
        prime = int(theory_id.split("_")[1])
        expected: set[tuple[str, int, int]] = set()
        dimension = connection.execute(
            "SELECT MAX(degree) FROM groups WHERE space_id = ? AND theory_id = ? "
            "AND variant = 'cohomology'",
            (space_id, theory_id),
        ).fetchone()[0]
        if prime == 2:
            for k in range(1, dimension + 1):
                for n in range(0, dimension - k + 1):
                    expected.add(("Sq", k, n))
        else:
            for n in range(0, dimension):
                expected.add(("beta", 1, n))
            k = 1
            while 2 * k * (prime - 1) <= dimension:
                for n in range(0, dimension - 2 * k * (prime - 1) + 1):
                    expected.add(("P", k, n))
                k += 1

        # A slot can legitimately have no rows: its source group may be zero, and a
        # zero image has no terms. Row counts are checked separately, so this only
        # rejects rows that fall outside the enumerated range.
        covered = {
            (op, power if op != "beta" else 1, degree)
            for op, power, degree in connection.execute(
                "SELECT DISTINCT op, power, source_degree FROM steenrod_actions "
                "WHERE space_id = ? AND theory_id = ?",
                (space_id, theory_id),
            )
        }
        extra = covered - expected
        if extra:
            failures.append(
                f"{space_id} {theory_id}: {len(extra)} action rows outside the "
                f"enumerated range, e.g. {sorted(extra)[:3]}"
            )

    # every computed slot has exactly one row per source class
    rows = connection.execute(
        """
        SELECT a.space_id, a.theory_id, a.op, a.power, a.source_degree,
               COUNT(*) AS rows_here, g.rank
          FROM steenrod_actions AS a
          JOIN groups AS g
            ON g.space_id = a.space_id AND g.theory_id = a.theory_id
           AND g.variant = 'cohomology' AND g.degree = a.source_degree
         GROUP BY a.space_id, a.theory_id, a.op, a.power, a.source_degree
        """
    ).fetchall()
    for space_id, theory_id, op, power, degree, rows_here, rank in rows:
        if rows_here != rank:
            failures.append(
                f"{space_id} {theory_id}: {op} power {power} on degree {degree} "
                f"has {rows_here} images but the group has rank {rank}"
            )
    stats["ledger_slots_checked"] = len(rows)


def check_dangling(connection: sqlite3.Connection, failures: list[str]) -> int:
    rows = connection.execute(
        "SELECT space_id, theory_id, op, power, source_degree, target_degree, "
        "target_position FROM steenrod_dangling_coordinates"
    ).fetchall()
    for row in rows:
        failures.append(f"dangling coordinate: {row}")
    return len(rows)


def check_coverage(connection: sqlite3.Connection, failures: list[str]) -> None:
    """Every degree inside a coverage window has a group row."""
    rows = connection.execute(
        """
        SELECT c.space_id, c.theory_id, c.variant, c.through_degree, g.degree
          FROM coverage AS c
          LEFT JOIN groups AS g
            ON g.space_id = c.space_id AND g.theory_id = c.theory_id
           AND g.variant = c.variant
         WHERE c.aspect = 'groups' AND c.kind = 'vanishes_above'
         GROUP BY c.space_id, c.theory_id, c.variant
        """
    ).fetchall()
    for space_id, theory_id, variant, through, _degree in rows:
        present = {
            degree
            for (degree,) in connection.execute(
                "SELECT degree FROM groups WHERE space_id = ? AND theory_id = ? "
                "AND variant = ?",
                (space_id, theory_id, variant),
            )
        }
        missing = [degree for degree in range(0, through + 1) if degree not in present]
        if missing:
            failures.append(
                f"{space_id} {theory_id} {variant}: coverage claims through {through} "
                f"but degrees {missing[:5]} have no group"
            )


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
        connection.execute("PRAGMA foreign_keys = ON")

        for theory_id, (name, prime) in THEORIES.items():
            connection.execute(
                "INSERT INTO theories VALUES (?, ?, 'ordinary', ?)",
                (theory_id, name, None if prime is None else json.dumps({"p": prime})),
            )

        manifest = json.loads((arguments.corpus / "manifest.json").read_text())
        documents = [
            json.loads(path.read_text(encoding="utf-8"))
            for path in sorted((arguments.corpus / "spaces").glob("*.json"))
        ]

        for document in documents:
            stats["slots_checked"] += check_slots(document, failures)
            try:
                load_space(connection, document, stats)
            except sqlite3.IntegrityError as error:
                failures.append(f"{document['id']}: {error}")
        connection.commit()

        check_dangling(connection, failures)
        check_ledger(connection, failures, stats)
        check_coverage(connection, failures)

        stats["rows_total"] = sum(
            connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in (
                "spaces", "groups", "group_torsion", "cohomology_generators", "rings",
                "steenrod_actions", "characteristic_classes", "citations",
                "space_citations", "computations", "computation_provenance",
            )
        )

    report = {
        "database": str(arguments.db),
        "corpus": manifest["counts"],
        "loaded": stats,
        "failures": failures,
    }
    print(json.dumps(report, indent=2))
    if arguments.report:
        arguments.report.write_text(json.dumps(report, indent=2) + "\n")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
