#!/usr/bin/env python3
"""Check that a pull request body contains the change brief from the framework.

    python3 scripts/check_change_brief.py [path/to/github-event.json]

Only field presence and shape are checked; the content is for review. In CI the
event path is found through GITHUB_EVENT_PATH.
"""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

BASE_FIELDS = (
    "Change tier",
    "Story",
    "Functionality",
    "UI implications",
    "Docs delta",
    "Evidence",
)
STANDARD_FIELDS = BASE_FIELDS + (
    "Outcome and acceptance",
    "Scope and non-goals",
    "Data and provenance impact",
    "Performance/cost",
    "Metric/target",
    "Verification plan",
    "Failure modes",
    "Learning/experiment note",
)
HIGH_FIELDS = STANDARD_FIELDS + ("Rollback and monitoring", "Owner sign-off")
KNOWN = {field.lower(): field for field in HIGH_FIELDS}
PLACEHOLDER = re.compile(r"<[^>\n]*>")
STORY = re.compile(r"^(new user story|existing( story)?\b|maintenance\b)", re.I)
FUNCTIONALITY = re.compile(
    r"^(new functionality|adjustment|bug fix|refactor|documentation|"
    r"data/provenance|infrastructure/ops)\b",
    re.I,
)
UI_IMPLICATIONS = re.compile(r"^(yes|no|n/a)\b(.*)$", re.I)


def parse_fields(body: str) -> dict[str, str]:
    """Extract known label: value lines, ignoring markdown decoration."""
    fields: dict[str, str] = {}
    for raw in body.splitlines():
        line = raw.strip()
        line = re.sub(r"^[-*+]\s+", "", line)
        line = re.sub(r"^#{1,6}\s*", "", line)
        line = line.replace("**", "").replace("__", "")
        match = re.match(r"^([A-Za-z][A-Za-z /-]*?)\s*:\s*(.*)$", line)
        if not match:
            continue
        key = " ".join(match.group(1).strip().split()).lower()
        if key in KNOWN:
            value = re.sub(r"<!--.*?-->", "", match.group(2)).strip()
            fields[key] = value
    return fields


def _invalid(value: str | None) -> bool:
    if value is None:
        return True
    value = value.strip()
    if not value:
        return True
    if PLACEHOLDER.search(value):
        return True
    return value.lower() in {"tbd", "todo", "...", "—"}


def validate_body(body: str) -> list[str]:
    """Return human-readable errors; an empty list means the brief is valid."""
    fields = parse_fields(body)
    raw_tier = fields.get("change tier", "").strip().lower().replace(" ", "-")
    tiers = {
        "quick": BASE_FIELDS,
        "standard": STANDARD_FIELDS,
        "high-risk": HIGH_FIELDS,
    }
    errors: list[str] = []
    if raw_tier not in tiers:
        errors.append(
            "Change tier must be Quick, Standard or High-risk "
            f"(got {fields.get('change tier', '')!r})"
        )
    required = tiers.get(raw_tier, BASE_FIELDS)
    for field in required:
        if _invalid(fields.get(field.lower())):
            errors.append(f"missing or placeholder field: {field}")
    if errors:
        return errors

    if not STORY.match(fields["story"]):
        errors.append(
            "Story must start with New user story, Existing story or Maintenance"
        )
    if not FUNCTIONALITY.match(fields["functionality"]):
        errors.append(
            "Functionality must start with one of: New functionality, Adjustment, "
            "Bug fix, Refactor, Documentation, Data/provenance, Infrastructure/ops"
        )
    ui = UI_IMPLICATIONS.match(fields["ui implications"])
    if not ui:
        errors.append("UI implications must start with Yes, No or N/A")
    else:
        tail = ui.group(2).strip().strip("-—:; ")
        if not tail:
            errors.append("UI implications must give a brief/link or reason")
    return errors


def main(argv: list[str] | None = None) -> int:
    argv = sys.argv[1:] if argv is None else argv
    event_path = argv[0] if argv else os.environ.get("GITHUB_EVENT_PATH")
    if not event_path:
        print("check_change_brief: no event path supplied", file=sys.stderr)
        return 2
    event = json.loads(Path(event_path).read_text(encoding="utf-8"))
    if "pull_request" not in event:
        print("check_change_brief: not a pull_request event; skipping")
        return 0
    body = (event.get("pull_request") or {}).get("body") or ""
    errors = validate_body(body)
    if errors:
        for error in errors:
            print(f"- {error}", file=sys.stderr)
        return 1
    tier = parse_fields(body)["change tier"].strip()
    print(f"change brief: {tier} ok")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
