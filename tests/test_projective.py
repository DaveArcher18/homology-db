"""The projective rule must reproduce the six computed projective records.

This is the safety net for the derivation: if the rule drifts, the derived spaces
drift, and nothing else would notice. The comparison is by invariant, not by
serialisation: groups, ring structure, Steenrod images and characteristic classes.
"""

from __future__ import annotations

import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import derive_projective  # noqa: E402
import projective_rule as rule  # noqa: E402

SPACES = ROOT / "corpus" / "cohomology-tables-v1" / "spaces"


def load(family: str, n: int) -> dict:
    name = "real" if family == "rp" else "complex"
    path = SPACES / f"{name}-projective-space-{n}.json"
    return json.loads(path.read_text(encoding="utf-8"))


def groups(rows: list[dict]) -> list[tuple]:
    return [
        (
            row["degree"],
            row.get("rank", 0),
            tuple(row.get("torsion", [])),
            tuple(row.get("classes", [])),
        )
        for row in rows
    ]


def slots(rows: list[dict]) -> list[tuple]:
    return sorted(
        (
            slot["op"],
            slot.get("k"),
            slot["degree"],
            slot["image_degree"],
            slot["status"],
            slot.get("reason"),
        )
        for slot in rows
    )


def operations(rows: list[list]) -> list[tuple]:
    return sorted(tuple(operation) for operation in rows)


class RuleMatchesComputedTests(unittest.TestCase):
    def test_six_computed_spaces(self) -> None:
        for family, n in (("rp", 2), ("rp", 3), ("rp", 4), ("rp", 5),
                          ("cp", 2), ("cp", 3)):
            actual = load(family, n)
            derived = rule.build_space(family, n, finite=True)
            for theory in rule.THEORIES:
                with self.subTest(family=family, n=n, theory=theory):
                    for part in ("homology", "cohomology"):
                        self.assertEqual(
                            groups(actual["theories"][theory][part]["degrees"]),
                            groups(derived["theories"][theory][part]["degrees"]),
                        )
                    left = actual["theories"][theory].get("ring")
                    right = derived["theories"][theory].get("ring")
                    if left:
                        for key in ("presentation", "algebra_generators", "relations"):
                            self.assertEqual(left.get(key), right.get(key), key)
                        self.assertEqual(
                            sorted(left.get("products", [])),
                            sorted(right.get("products", [])),
                        )
            for prime in rule.PRIMES:
                left = actual["steenrod"][str(prime)]
                right = derived["steenrod"][str(prime)]
                with self.subTest(family=family, n=n, prime=prime):
                    self.assertEqual(slots(left["slots"]), slots(right["slots"]))
                    self.assertEqual(
                        operations(left["operations"]),
                        operations(right["operations"]),
                    )
                    self.assertEqual(left.get("wu"), right.get("wu"))
                    self.assertEqual(
                        left.get("stiefel_whitney"),
                        right.get("stiefel_whitney"),
                    )

    def test_derived_files_match_the_rule(self) -> None:
        self.assertEqual(derive_projective.check(), 0)


if __name__ == "__main__":
    unittest.main()
