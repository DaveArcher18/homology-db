"""Attach the producer's homotopy records to the projected space documents.

The producer's record is the source of truth. This module drops only what the
schema refuses to store — the derived `group_text`, the summary, and the model
facet lists — and resolves carried-value source records to atlas space ids so
the importer does not need the checkout.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from project_registry import attach as attach_registry

HOMOTOPY_SCHEMA = "homology-db.homotopy-record/1"

# The one heavy stub whose space already exists under a different label (#54).
ALIASES = {"Hom_C6_compl_K5": "hom-complex-c6-compl-k5-small"}


def _space_nodes(spaces_directory: Path) -> dict[str, Path]:
    nodes: dict[str, Path] = {}
    for path in spaces_directory.glob("*.json"):
        document = json.loads(path.read_text())
        label = (document.get("upstream") or {}).get("label")
        if label:
            nodes[label] = path
    return nodes


def _slug_nodes(spaces_directory: Path) -> dict[str, Path]:
    return {path.stem: path for path in spaces_directory.glob("*.json")}


def _stem_map(records: list[dict[str, Any]], nodes: dict[str, Path],
              slugs: dict[str, Path]) -> dict[str, dict[str, str]]:
    stems: dict[str, dict[str, str]] = {}
    for record in records:
        label = record.get("space")
        path = nodes.get(label) or slugs.get(ALIASES.get(label, ""))
        if path:
            document = json.loads(path.read_text())
            stems[record["stem"]] = {
                "id": document["id"],
                "name": document["name"],
                "name_tex": document.get("name_tex"),
            }
    return stems


def _record_stem(name: str) -> str:
    return Path(name).name.removesuffix(".homotopy.json")


def _source_rows(entry: dict[str, Any], stems: dict[str, str]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for source in entry.get("sources") or []:
        name = source.get("source_record") or source.get("record") or ""
        space = stems.get(_record_stem(name))
        degree = source.get("source_degree")
        if space and degree is not None:
            rows.append(
                {
                    "space_id": space["id"],
                    "name": space["name"],
                    "name_tex": space["name_tex"],
                    "component_index": 1,
                    "degree": int(degree),
                    "degree_shift": int(source.get("degree_shift") or 0),
                }
            )
    for origin in entry.get("origin") or []:
        name = origin.get("record") or ""
        space = stems.get(_record_stem(name))
        degree = origin.get("degree")
        if space and degree is not None:
            rows.append(
                {
                    "space_id": space["id"],
                    "name": space["name"],
                    "name_tex": space["name_tex"],
                    "component_index": 1,
                    "degree": int(degree),
                    "degree_shift": 0,
                }
            )
    unique = {tuple(sorted(row.items())): row for row in rows}
    return list(unique.values())


def _degree(entry: dict[str, Any], stems: dict[str, str]) -> dict[str, Any]:
    cleaned = {key: value for key, value in entry.items() if key != "group_text"}
    rows = _source_rows(entry, stems)
    if rows:
        cleaned["source_rows"] = rows
    return cleaned


def _pi1(record: dict[str, Any]) -> dict[str, Any] | None:
    pi1 = record.get("pi1")
    if not pi1:
        return None
    certificate = pi1.get("certificate") or {}
    components = certificate.get("components") or []
    return {
        "outcome": pi1.get("outcome"),
        "certificate_sha256": pi1.get("certificate_sha256"),
        "certificate": certificate or None,
        "abelianizations": [
            {"index": component.get("index", index + 1),
             "abelianization": component.get("abelianization")}
            for index, component in enumerate(components)
        ],
    }


def _model(record: dict[str, Any]) -> dict[str, Any] | None:
    model = record.get("model")
    if not model:
        return None
    return {
        "r": model.get("r"),
        "q": model.get("q"),
        "facets_sha256": model.get("facets_sha256"),
        "model_degrees": model.get("degrees"),
        "description": model.get("description"),
    }


def block(record: dict[str, Any], stems: dict[str, str]) -> dict[str, Any]:
    return {
        "schema": HOMOTOPY_SCHEMA,
        "degrees": record.get("degrees"),
        "route": record.get("route") or {},
        "components": [
            {
                "index": component.get("index", index + 1),
                "degrees": {
                    str(degree): _degree(entry, stems)
                    for degree, entry in (component.get("degrees") or {}).items()
                },
            }
            for index, component in enumerate(record.get("components") or [])
        ],
        "pi1": _pi1(record),
        "model": _model(record),
        "provenance": record.get("provenance"),
        "source": record.get("source"),
    }


def attach(spaces_directory: Path, records_directory: Path,
           registry: dict[str, Any]) -> dict[str, Any]:
    records = [
        json.loads(path.read_text())
        for path in sorted(records_directory.glob("*.homotopy.json"))
    ]
    nodes = _space_nodes(spaces_directory)
    slugs = _slug_nodes(spaces_directory)
    stems = _stem_map(records, nodes, slugs)

    projected = 0
    unmatched: list[str] = []
    degrees = 0
    for record in records:
        label = record.get("space")
        path = nodes.get(label) or slugs.get(ALIASES.get(label, ""))
        if path is None:
            unmatched.append(label)
            continue
        document = json.loads(path.read_text())
        document["homotopy"] = block(record, stems)
        attach_registry(document["homotopy"]["route"], registry)
        path.write_text(
            json.dumps(document, sort_keys=True, indent=1) + "\n", encoding="utf-8"
        )
        projected += 1
        degrees += sum(len(component.get("degrees") or {})
                       for component in document["homotopy"]["components"])

    return {
        "records": len(records),
        "projected": projected,
        "degrees": degrees,
        "unmatched": sorted(unmatched),
    }


def attach_pi1(spaces_directory: Path, annotation: Path) -> dict[str, Any]:
    """Attach our transcribed π₁ groups to spaces that have a homotopy block.

    The annotation is our layer, not the producer's: it carries its own
    citations. Spaces without a homotopy record are left alone.
    """
    data = json.loads(annotation.read_text())
    groups = {group["id"]: group for group in data.get("groups", [])}
    by_id = {}
    for path in spaces_directory.glob("*.json"):
        document = json.loads(path.read_text())
        by_id[document["id"]] = path

    attached = 0
    for row in data.get("spaces", []):
        path = by_id.get(row["space_id"])
        if path is None:
            continue
        document = json.loads(path.read_text())
        block = document.get("homotopy")
        if not block:
            continue
        group = groups.get(row["group_id"])
        if group is None:
            continue
        pi1 = block.setdefault("pi1", {})
        pi1["group_id"] = row["group_id"]
        pi1["group"] = group
        pi1.setdefault("outcome", "nontrivial")
        path.write_text(
            json.dumps(document, sort_keys=True, indent=1) + "\n", encoding="utf-8"
        )
        attached += 1

    return {"groups": sorted(groups.values(), key=lambda g: g["id"]),
            "attached": attached}
