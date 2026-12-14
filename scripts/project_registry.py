"""The curated theorem registry, and the route-to-theorem mapping.

The registry is authored once at `corpus/cohomology-tables-v1/theorems.json`.
A route names its governing theorem there; prose is never hashed into an id.
This module only reads and resolves it.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any


def load(output: Path) -> dict[str, Any]:
    path = output / "theorems.json"
    if not path.is_file():
        return {"theorems": [], "route_theorems": [], "carry_theorems": [],
                "supporting": []}
    data = json.loads(path.read_text(encoding="utf-8"))
    ids = [theorem["id"] for theorem in data.get("theorems", [])]
    if len(ids) != len(set(ids)):
        raise SystemExit("theorem ids are not unique")
    known = set(ids)
    for key in ("route_theorems", "carry_theorems", "supporting"):
        for rule in data.get(key, []):
            if rule.get("theorem") not in known:
                raise SystemExit(
                    f"{key} names unknown theorem {rule.get('theorem')!r}"
                )
    return {
        "theorems": data.get("theorems", []),
        "route_theorems": data.get("route_theorems", []),
        "carry_theorems": data.get("carry_theorems", []),
        "supporting": data.get("supporting", []),
    }


def _matches(rule: dict[str, Any], kind: str | None, name: str | None) -> bool:
    if rule.get("kind") != kind:
        return False
    wanted = rule.get("name")
    return wanted == "*" or wanted == name


def governing(route: dict[str, Any], registry: dict[str, Any]) -> str | None:
    """The theorem a route's claim rests on, or None when nothing is claimed."""
    citation = (route.get("carry_over") or {}).get("citation") or ""
    for rule in registry["carry_theorems"]:
        if citation.startswith(rule["citation_starts_with"]):
            return rule["theorem"]
    kind, name = route.get("kind"), route.get("name")
    for rule in registry["route_theorems"]:
        if _matches(rule, kind, name):
            return rule["theorem"]
    return None


def supporting(route: dict[str, Any], registry: dict[str, Any]) -> list[str]:
    """Theorems the producer's reasoning uses without resting the claim on them."""
    kind, name = route.get("kind"), route.get("name")
    ids = {
        rule["theorem"]
        for rule in registry["supporting"]
        if _matches(rule, kind, name)
    }
    return sorted(ids)


def attach(route: dict[str, Any], registry: dict[str, Any]) -> dict[str, Any]:
    route["theorem_id"] = governing(route, registry)
    route["supporting_theorem_ids"] = supporting(route, registry)
    return route
