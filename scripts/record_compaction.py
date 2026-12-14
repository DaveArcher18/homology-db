"""Compact the producer's per-record shapes for the corpus."""

from __future__ import annotations

from typing import Any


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
