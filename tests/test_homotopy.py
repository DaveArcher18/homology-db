"""The homotopy tables must not collapse a status into zero, and v0.1 must not move."""

from __future__ import annotations

import hashlib
import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCHEMA = ROOT / "schema" / "v0.2.sql"
MARKER = "-- ================================================================ homotopy"

# The v0.1 part of the file, up to the homotopy marker. Editing a v0.1 table
# changes this hash and fails the test; adding a v0.2 table does not.
CORE_SHA256 = "d34ba83df87150e96d60502e4f1dd798aaee43878e9001eeac12fb9f82211f81"


def schema() -> sqlite3.Connection:
    connection = sqlite3.connect(":memory:")
    connection.executescript(SCHEMA.read_text(encoding="utf-8"))
    connection.execute("INSERT INTO spaces VALUES ('space', 'Space', 'finite')")
    connection.execute("INSERT INTO homotopy_components VALUES ('space', 1)")
    return connection


class HomotopySchemaTests(unittest.TestCase):
    def setUp(self) -> None:
        self.connection = schema()
        self.addCleanup(self.connection.close)

    def insert(self, status: str, free_rank, torsion) -> None:
        self.connection.execute(
            "INSERT INTO homotopy_degrees VALUES ('space', 1, 4, ?, ?, ?, NULL, NULL, NULL, NULL, NULL)",
            (status, free_rank, torsion),
        )

    def test_a_value_status_requires_a_group(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.insert("computed", None, None)

    def test_a_non_value_status_forbids_a_group(self) -> None:
        for status in ("not_finitely_generated", "over_budget", "not_computed"):
            with self.subTest(status=status):
                with self.assertRaises(sqlite3.IntegrityError):
                    self.insert(status, 0, "[]")

    def test_vanishing_is_an_explicit_zero(self) -> None:
        self.insert("vanishing_by_theorem", 0, "[]")
        row = self.connection.execute(
            "SELECT status, free_rank, torsion FROM homotopy_degrees"
        ).fetchone()
        self.assertEqual(row, ("vanishing_by_theorem", 0, "[]"))

    def test_not_computed_is_not_a_zero(self) -> None:
        self.insert("not_computed", None, None)
        self.assertIsNone(
            self.connection.execute(
                "SELECT free_rank FROM homotopy_degrees"
            ).fetchone()[0]
        )

    def test_a_claim_may_be_open_ended(self) -> None:
        self.connection.execute(
            "INSERT INTO theorems VALUES ('t', 'n', 's', NULL, NULL, NULL)"
        )
        self.connection.execute(
            "INSERT INTO homotopy_claims VALUES ('space', 1, 't', 'zero', 2, NULL, NULL)"
        )
        row = self.connection.execute(
            "SELECT from_degree, to_degree FROM homotopy_claims"
        ).fetchone()
        self.assertEqual(row, (2, None))

    def test_the_v01_core_is_frozen(self) -> None:
        core = SCHEMA.read_text(encoding="utf-8").split(MARKER)[0]
        self.assertEqual(hashlib.sha256(core.encode("utf-8")).hexdigest(), CORE_SHA256)


if __name__ == "__main__":
    unittest.main()
