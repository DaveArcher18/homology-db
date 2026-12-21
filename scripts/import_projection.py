"""Load the derived MCP projection inside a savepoint.

`load_projection(connection, documents, manifest, report, stats)` runs after the
canonical rows are loaded. Validation failures roll back every projection row
and append explicit messages to `failures` (or return them); counters move with
the rows. `normalize_name` is the shared normalizer for names and aliases.
"""

from __future__ import annotations

import sqlite3
from collections import Counter
from typing import Any

from projection_validation import (
    PROJECTION_VERSION,
    build_expected,
    normalize_name,
)

__all__ = ["PROJECTION_VERSION", "load_projection", "normalize_name"]

_LOAD_ORDER = (
    ("families", "INSERT INTO families VALUES (?, ?, ?, ?)"),
    ("space_metadata", "INSERT INTO space_metadata VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"),
    ("space_aliases", "INSERT INTO space_aliases VALUES (?, ?, ?, ?)"),
    ("space_tags", "INSERT INTO space_tags VALUES (?, ?, ?)"),
    ("group_derivations", "INSERT INTO group_derivations VALUES (?, ?, ?, ?, ?)"),
    ("steenrod_slots", "INSERT INTO steenrod_slots VALUES (?, ?, ?, ?, ?, ?, ?, ?)"),
    ("theorem_metadata", "INSERT INTO theorem_metadata VALUES (?, ?, ?, ?)"),
    ("theorem_applications", "INSERT INTO theorem_applications VALUES (?, ?, ?)"),
    ("homotopy_evidence", "INSERT INTO homotopy_evidence VALUES (?, ?, ?, ?)"),
    ("trust_checks", "INSERT INTO trust_checks VALUES (?, ?, ?, ?, ?, ?, ?, ?)"),
)

_VERIFY_SELECTS = {
    "families": "SELECT id, label, position, space_count FROM families",
    "space_metadata": (
        "SELECT space_id, slug, name_tex, normalized_name, summary, family, "
        "family_label, family_parameter, topological_type, dimension, "
        "catalogue_source FROM space_metadata"
    ),
    "space_aliases": "SELECT space_id, position, alias, normalized_alias FROM space_aliases",
    "space_tags": "SELECT space_id, position, tag FROM space_tags",
    "group_derivations": (
        "SELECT space_id, theory_id, variant, degree, derivation FROM group_derivations"
    ),
    "steenrod_slots": (
        "SELECT space_id, theory_id, op, power, source_degree, target_degree, "
        "status, reason FROM steenrod_slots"
    ),
    "theorem_metadata": "SELECT theorem_id, checked_by_us, scope, corollary FROM theorem_metadata",
    "theorem_applications": "SELECT theorem_id, space_id, relation FROM theorem_applications",
    "homotopy_evidence": "SELECT space_id, provenance, source, route FROM homotopy_evidence",
    "trust_checks": (
        "SELECT check_name, group_name, description, scope_note, limits_note, "
        "instances_passed, instances_failed, instances_skipped FROM trust_checks"
    ),
}


def _populate(
    connection: sqlite3.Connection,
    expected: dict[str, list[tuple]],
    stats: dict[str, int],
) -> None:
    for table, sql in _LOAD_ORDER:
        for row in expected[table]:
            connection.execute(sql, row)
            stats[table] += 1


def _validate_loaded(
    connection: sqlite3.Connection, expected: dict[str, list[tuple]]
) -> list[str]:
    errors: list[str] = []
    for table, select in _VERIFY_SELECTS.items():
        actual = connection.execute(select).fetchall()
        if Counter(actual) != Counter(expected[table]):
            errors.append(
                f"projection: {table} rows differ from the corpus "
                f"(loaded {len(actual)}, expected {len(expected[table])})"
            )
    actual_counts = {
        family: count
        for family, count in connection.execute(
            "SELECT family, COUNT(*) FROM space_metadata GROUP BY family"
        )
    }
    expected_counts = Counter(
        row[5] for row in expected["space_metadata"] if row[5] is not None
    )
    if actual_counts != dict(expected_counts):
        errors.append(
            "projection: family space counts differ from space_metadata rows"
        )
    return errors


def load_projection(
    connection: sqlite3.Connection,
    documents: list[dict[str, Any]],
    manifest: dict[str, Any],
    report: Any,
    stats: dict[str, int],
    failures: list[str] | None = None,
) -> list[str]:
    """Load all projection rows atomically; return/append explicit failures."""
    result = failures if failures is not None else []
    before = dict(stats)
    connection.execute("SAVEPOINT projection")
    try:
        expected, errors = build_expected(connection, documents, manifest, report)
        if not errors:
            _populate(connection, expected, stats)
            errors.extend(_validate_loaded(connection, expected))
        if errors:
            connection.execute("ROLLBACK TO projection")
            connection.execute("RELEASE projection")
            stats.clear()
            stats.update(before)
            result.extend(errors)
            return result
        connection.execute(
            "INSERT OR REPLACE INTO meta (key, value) VALUES "
            "('projection_version', ?)",
            (PROJECTION_VERSION,),
        )
        connection.execute("RELEASE projection")
        return result
    except (sqlite3.Error, KeyError, TypeError, ValueError) as error:
        try:
            connection.execute("ROLLBACK TO projection")
            connection.execute("RELEASE projection")
        except sqlite3.Error as rollback_error:
            message = (
                "projection: ROLLBACK FAILED after a projection failure; "
                f"partial projection rows may remain: {rollback_error}"
            )
            result.append(message)
            raise
        stats.clear()
        stats.update(before)
        result.append(f"projection: {error}")
        return result
