#!/usr/bin/env python3
"""Project Gabriel Ong's cohomology-tables records into corpus/cohomology-tables-v1.

Two inputs, joined on identity:

* the calculation records, from a pinned checkout of
  https://github.com/wgabrielong/cohomology-tables (CC0-1.0) — this is where the
  mathematics comes from;
* the curated catalogue (ids, names, slugs), from the rendered atlas, used once,
  and recorded by hash — after this projection the corpus is the import source.

The join key is `complex.facets_sha256`, which the atlas records as
`models[].artifact_sha256`. 145 of the 194 spaces match that way. The rest are the
classical spaces, where the atlas holds a CW model and the upstream holds a
triangulation, so the presentations differ and the hashes must; those 49 are
matched by the reviewed table below.

What is dropped, and why:

* `cocycle_representatives` — two thirds of the upstream bytes, and presentations
  are deferred. Their `facets_sha256` and the upstream commit are kept, so the
  omission is checkable at the source.
* `method` prose and the `manifold` criterion — identical across records, hoisted
  into the manifest keyed by SHA-256.
* per-record `space`, `coefficients`, `topological_type` — implied by the file and
  its section.

Two lists are stored as positional arrays to keep the corpus readable in size.
Both are lossless: the labels are recoverable from `generators`, and a product's
degree is the sum of its factors'.

    products:    [a_degree, a_index, b_degree, b_index, coefficients]
    operations:  [op, k, a_degree, a_index, image_degree, coefficients]

Run:
    python3 scripts/project_cohomology_tables.py --gabriel /path/to/checkout
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path
from typing import Any

from project_homotopy import attach as attach_homotopy, attach_pi1

from classical_name_map import NAME_MAP

REPOSITORY_ROOT = Path(__file__).resolve().parents[1]
OUTPUT_DIRECTORY = REPOSITORY_ROOT / "corpus" / "cohomology-tables-v1"

CORPUS_VERSION = "homology-db.corpus-space/2"
MANIFEST_VERSION = "homology-db.corpus-manifest/2"

THEORIES = {
    "Z": "HZ",
    "Q": "HQ",
    "F_2": "HF_2",
    "F_3": "HF_3",
    "F_5": "HF_5",
    "F_7": "HF_7",
    "F_11": "HF_11",
}

PRIMES = {"F_2": 2, "F_3": 3, "F_5": 5, "F_7": 7, "F_11": 11}

def digest(value: Any) -> str:
    return hashlib.sha256(
        json.dumps(value, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


def read_atlas(path: Path) -> dict[str, Any]:
    html = path.read_text(encoding="utf-8")
    match = re.search(
        r'<script id="atlas-data" type="application/json">(.*?)</script>', html, re.S
    )
    if not match:
        raise SystemExit(f"no atlas-data block in {path}")
    return json.loads(match.group(1))


def upstream_commit(directory: Path) -> str:
    try:
        return subprocess.run(
            ["git", "-C", str(directory), "rev-parse", "HEAD"],
            check=True,
            capture_output=True,
            text=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"


def complex_block(record: dict[str, Any]) -> dict[str, Any]:
    block = record.get("complex") or {}
    return {
        key: block.get(key)
        for key in ("facets_sha256", "dimension", "f_vector", "n_vertices", "n_facets")
    }


def compact_products(entries: list[dict[str, Any]]) -> list[list[Any]]:
    rows = []
    for entry in entries:
        left, right = entry["a"], entry["b"]
        if entry.get("product_degree") != left["degree"] + right["degree"]:
            raise SystemExit(
                f"product degree is not the sum of its factors: {entry}"
            )
        rows.append(
            [left["degree"], left["index"], right["degree"], right["index"],
             entry["coefficients"]]
        )
    return rows


def compact_operations(entries: list[dict[str, Any]]) -> list[list[Any]]:
    rows = []
    for entry in entries:
        source = entry["a"]
        if entry["image_degree"] <= source["degree"]:
            raise SystemExit(f"operation does not raise degree: {entry}")
        rows.append(
            [entry["op"], entry.get("k"), source["degree"], source["index"],
             entry["image_degree"], entry["coefficients"]]
        )
    return rows



def cohomology_from_homology(
    homology_degrees: list[dict[str, Any]],
    ring_classes: list[dict[str, Any]],
    is_integral: bool,
) -> list[dict[str, Any]]:
    """H^n from H_n and H_{n-1}, by universal coefficients, once.

    Over Z the free part comes from H_n and the torsion from H_{n-1}; over a field
    the cohomology is the dual, so the rank is the dimension and there is no
    torsion. The importer and the page both read this, rather than each deriving it.
    """
    homology = {entry.get("degree"): entry for entry in homology_degrees}
    degrees: list[dict[str, Any]] = []
    for entry in ring_classes:
        degree = entry.get("degree")
        current = homology.get(degree) or {}
        previous = homology.get((degree if degree is not None else 0) - 1) or {}
        classes = entry.get("basis_labels", [])
        if not homology:
            rank, torsion, derivation = len(classes), [], "classes"
        else:
            rank = current.get("rank") or 0
            torsion = (previous.get("torsion") or []) if is_integral else []
            derivation = "uct" if is_integral else "dual"
            if not is_integral and len(classes) != rank:
                raise SystemExit(
                    f"degree {degree}: {len(classes)} classes but homology rank {rank}"
                )
        degrees.append(
            {
                "degree": degree,
                "classes": classes,
                "rank": rank,
                "torsion": torsion,
                "derivation": derivation,
            }
        )
    return degrees


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--gabriel", type=Path, required=True)
    parser.add_argument("--atlas", type=Path, default=REPOSITORY_ROOT / "dist" / "atlas.html")
    parser.add_argument("--output", type=Path, default=OUTPUT_DIRECTORY)
    arguments = parser.parse_args()

    records_directory = arguments.gabriel / "records"
    atlas = read_atlas(arguments.atlas)
    catalogue = {space["id"]: space for space in atlas["conceptual_spaces"]}
    section_labels = {
        section["id"]: (
            section["label"]
            .replace("^2", "²")
            .replace("^3", "³")
            .replace(" x ", " × ")
        )
        for section in atlas.get("sections", [])
    }

    rings: dict[str, dict[str, Any]] = {}
    homology: dict[str, dict[str, Any]] = {}
    steenrod: dict[str, dict[str, Any]] = {}
    hashes: dict[str, str] = {}

    for path in sorted(records_directory.glob("*.json")):
        record = json.loads(path.read_text(encoding="utf-8"))
        label = record["space"]
        schema = record.get("schema", "")
        if schema.endswith("steenrod-record/1"):
            steenrod.setdefault(label, {})[record["coefficients"]] = record
        elif schema.endswith("homology-record/1"):
            homology.setdefault(label, {})[record["coefficients"]] = record
        elif schema.endswith("ring-record/1"):
            rings.setdefault(label, {})[record["coefficients"]] = record
            found = (record.get("complex") or {}).get("facets_sha256")
            if found:
                known = hashes.get(found)
                if known is not None and known != label:
                    raise SystemExit(
                        f"two upstream spaces share facets_sha256 {found}: "
                        f"{known} and {label}; a hash match would be ambiguous"
                    )
                hashes[found] = label

    by_hash: dict[str, str] = {}
    by_name: dict[str, str] = {}
    for space_id, space in catalogue.items():
        digests = [
            model.get("artifact_sha256")
            for model in space.get("models", [])
            if model.get("artifact_sha256")
        ]
        matched = next((value for value in digests if value in hashes), None)
        if matched:
            by_hash[space_id] = hashes[matched]
        elif space_id in NAME_MAP:
            by_name[space_id] = NAME_MAP[space_id]

    # Four upstream spaces are outside the curated catalogue: products of the
    # non-orientable surfaces N_7..N_10 with a circle. They are added here, marked
    # as derived, so the corpus carries every space the upstream computes.
    catalogue_source = {space_id: "dist/atlas.html" for space_id in catalogue}
    used = set(by_hash.values()) | set(by_name.values())
    for label in sorted(set(rings) - used):
        match = re.fullmatch(r"N_(\d+) x S\^1", label)
        if not match:
            continue
        genus = match.group(1)
        space_id = f"nonorientable_surface:{genus}:xs1"
        catalogue[space_id] = {
            "id": space_id,
            "slug": f"n{genus}-xs1",
            "name": {"plain": label.replace(" x S^1", " × S¹"),
                     "tex": label.replace(" x S^1", r" \times S^{1}")},
            "models": [],
            "citations": [],
            # Not in the catalogue: placed in the closed 4-manifolds family by us.
            "taxonomy": {"family": "four_manifold", "tags": ["derived"]},
            "properties": [{"key": "dimension", "label": "dimension", "value": 4}],
        }
        by_name[space_id] = label
        catalogue_source[space_id] = "derived_from_upstream"

    used = set(by_hash.values()) | set(by_name.values())
    unmatched_upstream = sorted(set(rings) - used)

    methods: dict[str, str] = {}
    criteria: dict[str, str] = {}
    spaces_directory = arguments.output / "spaces"
    spaces_directory.mkdir(parents=True, exist_ok=True)
    for stale in spaces_directory.glob("*.json"):
        stale.unlink()

    emitted = 0
    missing: list[str] = []
    family_counts: dict[str, int] = {}
    for space_id, space in catalogue.items():
        label = by_hash.get(space_id) or by_name.get(space_id)
        if label is None:
            missing.append(space_id)
            continue
        slug = space.get("slug") or space_id.replace(":", "_")
        ring_records = rings.get(label, {})
        homology_records = homology.get(label, {})
        steenrod_records = steenrod.get(label, {})
        sample = next(iter(ring_records.values()), {})

        document: dict[str, Any] = {
            "schema_version": CORPUS_VERSION,
            "id": space_id,
            "slug": slug,
            "name": (space.get("name") or {}).get("plain") or space_id,
            "name_tex": (space.get("name") or {}).get("tex"),
            "kind": "finite" if not space.get("infinite_finite_type") else "infinite",
            "catalogue_source": catalogue_source[space_id],
            "topological_type": sample.get("topological_type"),
            "upstream": {
                "label": label,
                "match": "facets_sha256" if space_id in by_hash else "name",
                "complex": complex_block(sample),
                "source": sample.get("source"),
            },
            "coverage": space.get("homology_coverage"),
            "citations": space.get("citations", []),
            "summary": space.get("summary"),
            "aliases": space.get("aliases", []),
            "family": (space.get("taxonomy") or {}).get("family"),
            "family_label": section_labels.get(
                (space.get("taxonomy") or {}).get("family") or "", None
            ),
            "tags": (space.get("taxonomy") or {}).get("tags", []),
            "dimension": next(
                (
                    prop.get("value")
                    for prop in space.get("properties", [])
                    if prop.get("key") == "dimension"
                ),
                None,
            ),
            "theories": {},
            "steenrod": {},
        }

        for upstream_theory, theory_id in THEORIES.items():
            ring = ring_records.get(upstream_theory)
            chain = homology_records.get(upstream_theory)
            if ring is None and chain is None:
                continue
            section: dict[str, Any] = {
                "provenance": (ring or {}).get("provenance"),
                "computation": {
                    "engine": "FpKernel",
                    "algorithm_id": "alexander-whitney-cup/1",
                    "model_source": (ring or {}).get("provenance"),
                    "citation": None,
                    "date": None,
                    "version": None,
                },
            }
            if chain is not None:
                section["homology"] = {
                    "euler_characteristic": chain.get("euler_characteristic"),
                    "degrees": [
                        {
                            "degree": entry.get("degree"),
                            "group": entry.get("group"),
                            "rank": entry.get("rank"),
                            "torsion": entry.get("torsion", []),
                        }
                        for entry in chain.get("homology", [])
                    ],
                }
            if ring is not None:
                section["cohomology"] = {
                    "complete": ring.get("structure_constants_complete"),
                    "degrees": cohomology_from_homology(
                        (section.get("homology") or {}).get("degrees", []),
                        ring.get("cohomology", []),
                        upstream_theory == "Z",
                    ),
                }
                structured = ring.get("ring_presentation_structured") or {}
                section["ring"] = {
                    "presentation": ring.get("ring_presentation"),
                    "algebra_generators": structured.get("generators", []),
                    "relations": structured.get("relations", []),
                    "products": compact_products(ring.get("structure_constants", [])),
                }
            document["theories"][theory_id] = section

        for upstream_prime, prime in PRIMES.items():
            record = steenrod_records.get(upstream_prime)
            if record is None:
                continue
            method = record.get("method")
            criterion = (record.get("manifold") or {}).get("criterion")
            checks = record.get("checks") or {}
            upstream_provenance = record.get("provenance") or {}
            tools = {}
            if upstream_provenance.get("fpkernel_version"):
                tools["fpkernel"] = upstream_provenance["fpkernel_version"]
            if upstream_provenance.get("julia_version"):
                tools["julia"] = upstream_provenance["julia_version"]
            document["steenrod"][str(prime)] = {
                "status": record.get("status"),
                "closed_manifold": (record.get("manifold") or {}).get("closed"),
                "method_sha256": digest(method) if method else None,
                "criterion_sha256": digest(criterion) if criterion else None,
                "checks": {
                    "pass": sum(1 for value in checks.values() if value == "pass"),
                    "fail": sum(1 for value in checks.values() if value == "fail"),
                    "not_applicable": sum(
                        1 for value in checks.values() if value == "not_applicable"
                    ),
                },
                "slots": record.get("slots", []),
                "operations": compact_operations(record.get("operations", [])),
                "wu": record.get("wu", []),
                "stiefel_whitney": record.get("stiefel_whitney", []),
                "provenance": {
                    key: upstream_provenance.get(key)
                    for key in ("date", "fpkernel_version", "julia_version",
                                "git_commit", "git_dirty", "generator")
                },
                "computation": {
                    "engine": "FpKernel",
                    "algorithm_id": "cup-i/medina-mardones-def-7",
                    "model_source": None,
                    "citation": None,
                    "date": upstream_provenance.get("date"),
                    "version": upstream_provenance.get("fpkernel_version"),
                    "git_commit": upstream_provenance.get("git_commit"),
                    "git_dirty": upstream_provenance.get("git_dirty"),
                    "generator": upstream_provenance.get("generator"),
                    "tools": tools or None,
                },
                "upstream_hashes": {
                    "ring": (record.get("ring_record") or {}).get("sha256"),
                    "homology": (record.get("homology_record") or {}).get("sha256"),
                },
            }
            if method:
                methods[digest(method)] = method
            if criterion:
                criteria[digest(criterion)] = criterion

        if document["family"]:
            family_counts[document["family"]] = family_counts.get(document["family"], 0) + 1

        (spaces_directory / f"{slug}.json").write_text(
            json.dumps(document, sort_keys=True, indent=1) + "\n", encoding="utf-8"
        )
        emitted += 1

    homotopy = {"records": 0, "projected": 0, "degrees": 0, "unmatched": []}
    records_directory = arguments.gabriel / "records"
    if records_directory.is_dir():
        homotopy = attach_homotopy(spaces_directory, records_directory)
    pi1 = {"groups": [], "attached": 0}
    annotation = arguments.output / "pi1-transcriptions.json"
    if annotation.is_file():
        pi1 = attach_pi1(spaces_directory, annotation)

    manifest = {
        "schema_version": MANIFEST_VERSION,
        "source": {
            "repository": "https://github.com/wgabrielong/cohomology-tables",
            "commit": upstream_commit(arguments.gabriel),
            "license": "CC0-1.0",
            "catalogue": "dist/atlas.html",
            "catalogue_sha256": hashlib.sha256(arguments.atlas.read_bytes()).hexdigest(),
            "homotopy": {
                "commit": upstream_commit(arguments.gabriel),
                "schema": "cohomology-tables/homotopy-record/1",
                "records": homotopy["records"],
                "projected": homotopy["projected"],
                "degrees": homotopy["degrees"],
                "unmatched": homotopy["unmatched"],
            },
        },
        "shapes": {
            "products": ["a_degree", "a_index", "b_degree", "b_index", "coefficients"],
            "operations": ["op", "k", "a_degree", "a_index", "image_degree",
                           "coefficients"],
        },
        "counts": {
            "spaces": emitted,
            "matched_by_hash": len(by_hash),
            "matched_by_name": len(by_name),
            "theories": sum(len(item["theories"]) for item in
                            (json.loads(p.read_text()) for p in spaces_directory.glob("*.json"))),
            "homotopy_records": homotopy["projected"],
            "pi1_transcriptions": pi1["attached"],
        },
        "unmatched_upstream": unmatched_upstream,
        "unmatched_catalogue": sorted(missing),
        "name_map": NAME_MAP,
        "families": [
            {
                "id": family_id,
                "label": section_labels.get(family_id, family_id.replace("_", " ")),
                "count": count,
            }
            for family_id, count in sorted(family_counts.items(), key=lambda item: -item[1])
        ],
        "methods": methods,
        "criteria": criteria,
        "pi1_groups": pi1["groups"],
    }
    (arguments.output / "manifest.json").write_text(
        json.dumps(manifest, sort_keys=True, indent=1) + "\n", encoding="utf-8"
    )

    total = sum(path.stat().st_size for path in arguments.output.rglob("*.json"))
    print(json.dumps(manifest["counts"], indent=2))
    print("unmatched upstream:", unmatched_upstream)
    print("unmatched catalogue:", manifest["unmatched_catalogue"])
    print(f"wrote {emitted} spaces, {total / 1e6:.1f} MB total")
    return 0


if __name__ == "__main__":
    sys.exit(main())
