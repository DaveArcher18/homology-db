"""The universal-coefficient rule, in the one place it is applied."""

from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from project_cohomology_tables import cohomology_from_homology


def entry(degree: int | None, rank: int, torsion: list[str]) -> dict:
    return {"degree": degree, "rank": rank, "torsion": torsion}


class CohomologyFromHomologyTests(unittest.TestCase):
    def test_integral_torsion_moves_up_one_degree(self) -> None:
        # RP^2: H_1 = Z/2, H_2 = 0, so H^2 = Z/2 and H^1 = 0.
        homology = [entry(0, 1, []), entry(1, 0, ["2"]), entry(2, 0, [])]
        classes = [
            {"degree": 0, "basis_labels": ["1"]},
            {"degree": 1, "basis_labels": []},
            {"degree": 2, "basis_labels": ["x2"]},
        ]
        result = cohomology_from_homology(homology, classes, True)
        self.assertEqual([row["rank"] for row in result], [1, 0, 0])
        self.assertEqual([row["torsion"] for row in result], [[], [], ["2"]])
        self.assertEqual({row["derivation"] for row in result}, {"uct"})

    def test_over_a_field_the_rank_is_the_dimension_and_torsion_is_empty(self) -> None:
        homology = [entry(0, 1, []), entry(1, 1, []), entry(2, 1, [])]
        classes = [
            {"degree": 0, "basis_labels": ["1"]},
            {"degree": 1, "basis_labels": ["x1"]},
            {"degree": 2, "basis_labels": ["x2"]},
        ]
        result = cohomology_from_homology(homology, classes, False)
        self.assertEqual([row["rank"] for row in result], [1, 1, 1])
        self.assertEqual([row["torsion"] for row in result], [[], [], []])
        self.assertEqual({row["derivation"] for row in result}, {"dual"})

    def test_a_field_record_that_disagrees_with_homology_fails_loudly(self) -> None:
        homology = [entry(0, 1, []), entry(1, 1, [])]
        classes = [{"degree": 0, "basis_labels": ["1"]}, {"degree": 1, "basis_labels": []}]
        with self.assertRaises(SystemExit):
            cohomology_from_homology(homology, classes, False)

    def test_without_a_homology_record_the_class_count_is_the_rank(self) -> None:
        result = cohomology_from_homology([], [{"degree": 0, "basis_labels": ["1", "a"]}], True)
        self.assertEqual(result[0]["rank"], 2)
        self.assertEqual(result[0]["derivation"], "classes")


if __name__ == "__main__":
    unittest.main()
