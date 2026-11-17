#!/usr/bin/env python3
"""Validate the real frontend fixture against the v0.1 contract.

Prints a machine-readable report. It never coerces a bad record into a good one:
every failure the parser sees is recorded in ``issues`` and the process exits
non-zero when a hard error remains.

Usage:
    python3 spikes/data-contract/validate_fixture.py \
        spikes/fixture/atlas-fixture.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

from contract import (
    GroupEncoding,
    Reliability,
    Severity,
    ValidationResult,
    reliability_summary,
    validate_fixture,
)


def _digest(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _reliability_payload(space) -> dict:
    summary: Reliability = reliability_summary(space)
    return {
        "space_id": summary.space_id,
        "review_states": list(summary.review_states),
        "algorithm_count": summary.algorithm_count,
        "algorithms": list(summary.algorithms),
        "cross_check_state": summary.cross_check_state,
        "has_theorem_check": summary.has_theorem_check,
        "has_certificate": summary.has_certificate,
    }


def build_report(fixture_path: Path) -> tuple[dict, ValidationResult]:
    fixture = json.loads(fixture_path.read_text())
    result = validate_fixture(fixture)
    spaces = result.spaces

    homology = [group for space in spaces for group in space.homology]
    cohomology_groups = [group for space in spaces for ring in space.cohomology for group in ring.groups]
    issue_counts = Counter((issue.severity.value, issue.message) for issue in result.issues)

    report = {
        "schema_version": "homology-db.spike-data-contract-validation/1",
        "fixture": str(fixture_path),
        "fixture_sha256": _digest(fixture_path),
        "fixture_declared_schema": fixture.get("schema_version"),
        "fixture_snapshot": (fixture.get("snapshot") or {}).get("snapshot_id"),
        "counts": {
            "spaces": len(spaces),
            "homology_assertions": len(homology),
            "cohomology_rings": sum(len(space.cohomology) for space in spaces),
            "cohomology_groups": len(cohomology_groups),
            "models": sum(len(space.models) for space in spaces),
            "evidence": sum(len(space.evidence) for space in spaces),
            "certificates": 0,
        },
        "encodings": {
            "homology": dict(Counter(group.encoding.value for group in homology)),
            "cohomology": dict(Counter(group.encoding.value for group in cohomology_groups)),
        },
        "knowledge_states": dict(Counter(group.knowledge_state.value for group in homology)),
        "review_states": dict(
            Counter(ring.review_state.value for space in spaces for ring in space.cohomology)
        ),
        "coverage_kinds": dict(
            Counter(space.coverage.kind for space in spaces if space.coverage is not None)
        ),
        "issue_counts": [
            {"severity": severity, "message": message, "count": count}
            for (severity, message), count in sorted(issue_counts.items())
        ],
        "issues": [issue.as_dict() for issue in result.issues],
        "spaces": [
            {
                "space_id": space.space_id,
                "label": space.label,
                "primary_atlas_eligible": space.primary_atlas_eligible,
                "homology_assertions": len(space.homology),
                "cohomology_rings": len(space.cohomology),
                "coverage_kind": space.coverage.kind if space.coverage else None,
                "reliability": _reliability_payload(space),
            }
            for space in spaces
        ],
        "summary": {
            "errors": len(result.errors),
            "warnings": len(result.warnings),
            "infos": sum(1 for issue in result.issues if issue.severity is Severity.INFO),
            "reliability_cross_check_states": dict(
                Counter(reliability_summary(space).cross_check_state for space in spaces)
            ),
        },
    }
    return report, result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture", type=Path)
    parser.add_argument(
        "--summary-only",
        action="store_true",
        help="print counts and issue categories without every issue path",
    )
    args = parser.parse_args(argv)

    report, result = build_report(args.fixture)
    if args.summary_only:
        report = {key: value for key, value in report.items() if key != "issues"}
        report["summary"]["errors"] = len(result.errors)
        report["summary"]["warnings"] = len(result.warnings)
    print(json.dumps(report, indent=2, sort_keys=True))
    return 1 if result.errors else 0


if __name__ == "__main__":
    sys.exit(main())
