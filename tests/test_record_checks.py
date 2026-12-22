"""Record-level consistency checks on corpus documents (a small sample, not the full gate)."""
from __future__ import annotations

import copy
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from record_checks import CHECK_METADATA, CHECK_NAMES, check_documents  # noqa: E402

SPACES = ROOT / "corpus" / "cohomology-tables-v1" / "spaces"


def load(slug: str) -> dict:
    return json.loads((SPACES / f"{slug}.json").read_text(encoding="utf-8"))


class RecordCheckTests(unittest.TestCase):
    def test_a_computed_space_passes_ring_and_homology_checks(self) -> None:
        report = check_documents([load("real-projective-space-4")])
        self.assertEqual(dict(report.problems), {})
        self.assertGreater(report.tally["associativity"]["pass"], 0)
        self.assertGreater(report.tally["poincare_duality_pairing"]["pass"], 0)
        self.assertGreater(report.tally["uct_cohomology_dims"]["pass"], 0)

    def test_lens_linking_form_check_runs_on_lens_spaces(self) -> None:
        report = check_documents([load("lens-5-3-1-1")])
        self.assertEqual(dict(report.problems), {})
        self.assertEqual(report.tally["lens_linking_form_p5"], {"pass": 1})

    def test_homotopy_checks_run_on_simply_connected_spaces(self) -> None:
        report = check_documents([load("complex-projective-space-2")])
        self.assertEqual(dict(report.problems), {})
        self.assertGreater(report.tally["modC_hurewicz_at_connectivity"]["pass"], 0)

    def test_a_forged_cup_product_fails_the_gate(self) -> None:
        document = copy.deepcopy(load("complex-projective-space-2"))
        for row in document["theories"]["HZ"]["ring"]["products"]:
            if row[:4] == [2, 1, 2, 1]:
                row[4] = ["0"]
        failures: list[str] = []
        report = check_documents([document], failures)
        self.assertIn("fail", report.tally["poincare_duality_pairing"])
        self.assertTrue(any("poincare_duality_pairing" in line for line in failures))

    def test_every_implemented_check_is_documented(self) -> None:
        documentation = (ROOT / "docs" / "architecture" / "record-checks.md").read_text(encoding="utf-8")
        documented = re.findall(r"^\| `([^`]+)` \|", documentation, re.M)
        self.assertEqual(documented, list(CHECK_NAMES))

    def test_gate_requires_all_registered_checks_on_a_full_run(self) -> None:
        failures: list[str] = []
        check_documents([load("real-projective-space-4")], failures, require_all=True)
        self.assertTrue(any("missing check(s)" in line for line in failures))

    def test_check_metadata_matches_registered_check_names(self) -> None:
        self.assertEqual(list(CHECK_METADATA), list(CHECK_NAMES))
        for name, metadata in CHECK_METADATA.items():
            self.assertEqual(set(metadata), {"group", "description", "scope", "limits"}, name)
            for key, value in metadata.items():
                self.assertIsInstance(value, str, f"{name}.{key}")
                self.assertTrue(value.strip(), f"{name}.{key} is empty")


if __name__ == "__main__":
    unittest.main()
