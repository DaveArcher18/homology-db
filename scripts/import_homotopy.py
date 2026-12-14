"""Load the projected homotopy block into the v0.2 tables.

The block is the producer's record with only derived fields dropped. This module
maps it to rows; it never invents a group. A status without a group (nfg, over
budget, not computed) inserts NULLs, and the schema CHECK refuses a value.
"""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

VALUE_STATUSES = {"computed", "known_by_theorem", "vanishing_by_theorem"}


def _digest(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]


def _theorem(connection, route: dict[str, Any]) -> str | None:
    carry = route.get("carry_over") or {}
    statement = carry.get("theorem") or route.get("theorem")
    if not statement:
        return None
    citation = carry.get("citation") or route.get("citation")
    theorem_id = f"route:{_digest(statement + (citation or ''))}"
    connection.execute(
        "INSERT OR IGNORE INTO theorems VALUES (?, ?, ?, ?, NULL, NULL)",
        (theorem_id, route.get("name") or route.get("kind") or "route",
         statement, citation),
    )
    return theorem_id


def _claim(route: dict[str, Any]) -> tuple[str, int, int | None] | None:
    kind = route.get("kind")
    carry = route.get("carry_over") or {}
    bounds = carry.get("degrees") or []
    if kind == "vanishing":
        return ("zero", 2, None)
    if kind == "nfg":
        return ("not_finitely_generated", 2, None)
    if kind in {"carry", "model"} or carry:
        return ("isomorphic_to", int(bounds[0]) if bounds else 2,
                int(bounds[1]) if len(bounds) > 1 else None)
    return None


def _degree_row(entry: dict[str, Any]) -> tuple:
    status = entry["status"]
    group = entry.get("group") or {}
    free_rank = group.get("free_rank") if status in VALUE_STATUSES else None
    torsion = (json.dumps(group.get("torsion", [])) if status in VALUE_STATUSES
               else None)
    reason = entry.get("reason") or (entry.get("own") or {}).get("reason")
    cost = entry.get("cost") or (entry.get("own") or {}).get("cost")
    limit = entry.get("limit") or (entry.get("own") or {}).get("limit")
    mapped = {"status", "group", "reason", "cost", "limit", "source_rows"}
    detail = {key: value for key, value in entry.items() if key not in mapped}
    return (
        status, free_rank, torsion, None, reason,
        json.dumps(cost) if cost is not None else None,
        limit, json.dumps(detail) if detail else None,
    )


def load_homotopy(connection, document: dict[str, Any], stats) -> None:
    block = document.get("homotopy")
    if not block:
        return
    space_id = document["id"]
    route = block.get("route") or {}
    theorem_id = _theorem(connection, route)
    bounds = block.get("degrees") or [2, 16]
    connection.execute(
        "INSERT INTO homotopy_records VALUES (?, ?, ?, ?, ?, ?, ?, NULL)",
        (space_id, block["schema"], int(bounds[0]), int(bounds[1]),
         route.get("kind") or "unknown", route.get("name"), theorem_id),
    )
    stats["homotopy_records"] += 1

    claim = _claim(route)
    for component in block.get("components") or []:
        index = int(component.get("index") or 1)
        connection.execute(
            "INSERT INTO homotopy_components VALUES (?, ?)", (space_id, index)
        )
        stats["homotopy_components"] += 1
        for degree, entry in (component.get("degrees") or {}).items():
            connection.execute(
                "INSERT INTO homotopy_degrees VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (space_id, index, int(degree), *_degree_row(entry)),
            )
            stats["homotopy_degrees"] += 1
        if claim and theorem_id:
            label, start, end = claim
            connection.execute(
                "INSERT OR IGNORE INTO homotopy_claims VALUES (?, ?, ?, ?, ?, ?, NULL)",
                (space_id, index, theorem_id, label, start, end),
            )
            stats["homotopy_claims"] += 1

    pi1 = block.get("pi1") or {}
    if pi1:
        components = pi1.get("abelianizations") or [{"index": 1, "abelianization": None}]
        for component in components:
            index = int(component.get("index") or 1)
            abelianization = component.get("abelianization") or {}
            group_id = pi1.get("group_id")
            connection.execute(
                "INSERT INTO homotopy_pi1 VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (space_id, index, pi1.get("outcome") or "unknown",
                 abelianization.get("free_rank"),
                 json.dumps(abelianization.get("torsion", [])),
                 pi1.get("certificate_sha256"),
                 json.dumps(pi1.get("certificate")) if pi1.get("certificate") else None,
                 group_id),
            )
            if group_id:
                group = pi1.get("group") or {}
                connection.execute(
                    "INSERT INTO homotopy_degrees VALUES "
                    "(?, ?, 1, 'known_by_theorem', NULL, NULL, ?, ?, NULL, NULL, ?)",
                    (space_id, index, group_id, "transcribed pi1",
                     json.dumps({"citation": group.get("citation"),
                                 "locator": group.get("locator")})),
                )
                stats["homotopy_degrees"] += 1
        stats["homotopy_pi1"] += 1

    model = block.get("model")
    if model:
        connection.execute(
            "INSERT INTO homotopy_models VALUES (?, ?, ?, ?, ?)",
            (space_id, model.get("r"), model.get("q"), model.get("facets_sha256"),
             json.dumps(model.get("model_degrees")) if model.get("model_degrees") is not None else None),
        )
        stats["homotopy_models"] += 1


def load_homotopy_sources(connection, corpus: Path, stats) -> None:
    """Second pass: every source space now exists, so the FKs can hold."""
    for path in sorted((corpus / "spaces").glob("*.json")):
        document = json.loads(path.read_text())
        block = document.get("homotopy")
        if not block:
            continue
        space_id = document["id"]
        for component in block.get("components") or []:
            index = int(component.get("index") or 1)
            for degree, entry in (component.get("degrees") or {}).items():
                for source in entry.get("source_rows") or []:
                    connection.execute(
                        "INSERT OR IGNORE INTO homotopy_degree_sources "
                        "VALUES (?, ?, ?, ?, ?, ?, ?)",
                        (space_id, index, int(degree), source["space_id"],
                         int(source["component_index"]), int(source["degree"]),
                         int(source["degree_shift"])),
                    )
                    stats["homotopy_sources"] += 1
