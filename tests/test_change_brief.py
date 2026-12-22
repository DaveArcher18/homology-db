import importlib.util
import json
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location(
    "check_change_brief", ROOT / "scripts" / "check_change_brief.py"
)
MODULE = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(MODULE)


def body(tier: str = "Quick", extra: str = "", ui: str = "No — docs only") -> str:
    text = (
        "## Change brief\n\n"
        f"Change tier: {tier}\n"
        "Story: Existing story: https://example.test/issues/1\n"
        "Functionality: Documentation\n"
        f"UI implications: {ui}\n"
        "Docs delta: docs/architecture/change-framework.md\n"
        "Evidence: npm test\n"
    )
    return text + extra


def standard_extra() -> str:
    return (
        "Outcome and acceptance: users find the checklist\n"
        "Scope and non-goals: docs only; no code\n"
        "Data and provenance impact: None\n"
        "Performance/cost: N/A — docs\n"
        "Metric/target: N/A — deterministic docs\n"
        "Verification plan: link and file-map checks\n"
        "Failure modes: stale links; fix before merge\n"
        "Learning/experiment note: N/A — docs\n"
    )


class ChangeBriefTest(unittest.TestCase):
    def test_valid_quick_brief(self) -> None:
        self.assertEqual(MODULE.validate_body(body()), [])

    def test_valid_standard_brief(self) -> None:
        text = body("Standard", standard_extra())
        self.assertEqual(MODULE.validate_body(text), [])

    def test_valid_high_risk_brief(self) -> None:
        text = body(
            "High-risk",
            standard_extra()
            + "Rollback and monitoring: revert commit; watch errors\n"
            + "Owner sign-off: Pending until the merge/deploy gate\n",
        )
        self.assertEqual(MODULE.validate_body(text), [])

    def test_quick_ignores_standard_fields(self) -> None:
        self.assertEqual(MODULE.validate_body(body("Quick")), [])

    def test_missing_base_field_fails(self) -> None:
        errors = MODULE.validate_body(body().replace("Evidence: npm test\n", ""))
        self.assertTrue(any("Evidence" in error for error in errors))

    def test_placeholder_template_fails(self) -> None:
        errors = MODULE.validate_body(
            body("Standard", "<Outcome and acceptance>")
        )
        self.assertTrue(any("Outcome and acceptance" in error for error in errors))

    def test_standard_requires_extra_fields(self) -> None:
        errors = MODULE.validate_body(body("Standard"))
        self.assertTrue(any("Outcome and acceptance" in error for error in errors))

    def test_high_risk_requires_rollback(self) -> None:
        text = body("High-risk", standard_extra())
        errors = MODULE.validate_body(text)
        self.assertTrue(any("Rollback and monitoring" in error for error in errors))

    def test_ui_implications_need_shape_and_reason(self) -> None:
        self.assertTrue(MODULE.validate_body(body(ui="Maybe")))
        self.assertTrue(MODULE.validate_body(body(ui="Yes")))
        self.assertEqual(MODULE.validate_body(body(ui="Yes — new page")), [])

    def test_cli_reads_event_body(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / "event.json"
            path.write_text(
                json.dumps({"pull_request": {"body": body()}}), encoding="utf-8"
            )
            self.assertEqual(MODULE.main([str(path)]), 0)
            path.write_text(
                json.dumps({"pull_request": {"body": "no brief"}}), encoding="utf-8"
            )
            self.assertEqual(MODULE.main([str(path)]), 1)


if __name__ == "__main__":
    unittest.main()
