"""The curated theorem registry: order, labels, and one governing theorem."""

from __future__ import annotations

import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CORPUS = ROOT / "corpus" / "cohomology-tables-v1"
REGISTRY = CORPUS / "theorems.json"
CLAIM_KINDS = {"vanishing", "nfg", "carry", "model"}


def registry() -> dict:
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


class TheoremRegistryTests(unittest.TestCase):
    def test_the_registry_is_ordered_and_curated(self) -> None:
        ids = [theorem["id"] for theorem in registry()["theorems"]]
        self.assertEqual(ids[0], "hurewicz")
        self.assertEqual(ids[1], "covering-maps")
        self.assertEqual(len(ids), len(set(ids)))
        self.assertEqual(len(ids), 8)
        self.assertNotIn("whitehead", ids)
        self.assertNotIn("carry-over", ids)

    def test_the_projective_rule_is_the_only_entry_we_check(self) -> None:
        checked = [
            theorem["id"]
            for theorem in registry()["theorems"]
            if theorem.get("checked_by_us")
        ]
        self.assertEqual(checked, ["projective-rule"])

    def test_every_rule_names_a_known_theorem(self) -> None:
        data = registry()
        known = {theorem["id"] for theorem in data["theorems"]}
        for key in ("route_theorems", "carry_theorems", "supporting"):
            for rule in data[key]:
                self.assertIn(rule["theorem"], known, key)

    def test_every_claim_names_a_governing_theorem(self) -> None:
        known = {theorem["id"] for theorem in registry()["theorems"]}
        for path in sorted((CORPUS / "spaces").glob("*.json")):
            document = json.loads(path.read_text(encoding="utf-8"))
            block = document.get("homotopy")
            if not block:
                continue
            route = block.get("route") or {}
            claimed = (
                route.get("kind") in CLAIM_KINDS or route.get("carry_over")
            )
            if claimed:
                self.assertIn(route.get("theorem_id"), known, document["id"])
            for theorem_id in route.get("supporting_theorem_ids") or []:
                self.assertIn(theorem_id, known, document["id"])


if __name__ == "__main__":
    unittest.main()
