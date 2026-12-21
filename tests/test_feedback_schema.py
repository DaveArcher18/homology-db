"""Local SQLite tests for the unified usage_events schema and migration."""
from __future__ import annotations

import sqlite3
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MIGRATION = ROOT / "schema" / "feedback-migration-mcp.sql"

OLD_FEEDBACK_DDL = """
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intent TEXT NOT NULL CHECK (intent IN ('correction','request','review','question')),
  message TEXT NOT NULL,
  name TEXT,
  email TEXT,
  page TEXT NOT NULL,
  space_id TEXT,
  slot TEXT,
  context TEXT,
  corpus_sha256 TEXT,
  created_at TEXT NOT NULL
);
CREATE TABLE thumbs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id TEXT NOT NULL,
  page TEXT NOT NULL,
  space_id TEXT,
  slot TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  vote TEXT NOT NULL CHECK (vote IN ('up','down')),
  corpus_sha256 TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (client_id, page, slot, context)
);
CREATE TABLE usage_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL CHECK (event IN ('query_run')),
  created_at TEXT NOT NULL
);
"""

MCP_ACTIONS = (
    "resolve_subject", "search_spaces", "query_spaces", "read_groups",
    "read_homotopy", "read_ring", "read_steenrod",
    "read_characteristic_classes", "read_coverage", "read_theorems",
    "read_trust_checks", "list_families", "expand_evidence",
)


class FeedbackSchemaTests(unittest.TestCase):
    def setUp(self) -> None:
        self.db = sqlite3.connect(":memory:")
        self.db.executescript(OLD_FEEDBACK_DDL)
        self.db.execute(
            "INSERT INTO feedback (id, intent, message, page, created_at) VALUES (7, 'correction', 'Fix', '/p/', '2026-12-01T00:00:00Z')"
        )
        self.db.execute(
            "INSERT INTO thumbs (id, client_id, page, slot, vote, created_at, updated_at) "
            "VALUES (9, '123e4567-e89b-42d3-a456-426614174000', '/p/', 'home:page', 'up', '2026-12-01T00:00:00Z', '2026-12-01T00:00:00Z')"
        )
        self.db.executemany(
            "INSERT INTO usage_events (id, event, created_at) VALUES (?, 'query_run', ?)",
            [(3, "2026-12-15T01:00:00Z"), (8, "2026-12-16T12:00:00Z")],
        )

    def tearDown(self) -> None:
        self.db.close()

    def test_migration_preserves_old_rows_and_ids(self) -> None:
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))
        columns = [row[1] for row in self.db.execute("PRAGMA table_info(usage_events)")]
        self.assertEqual(columns, ["id", "channel", "action", "client_family", "created_at"])
        rows = self.db.execute(
            "SELECT id, channel, action, client_family, created_at FROM usage_events ORDER BY id"
        ).fetchall()
        self.assertEqual(rows, [
            (3, "web_human", "query_run", None, "2026-12-15T01:00:00Z"),
            (8, "web_human", "query_run", None, "2026-12-16T12:00:00Z"),
        ])
        self.assertEqual(
            self.db.execute("SELECT id, intent, message FROM feedback").fetchall(),
            [(7, "correction", "Fix")],
        )
        self.assertEqual(
            self.db.execute("SELECT id, vote FROM thumbs").fetchall(),
            [(9, "up")],
        )

    def test_migrated_schema_accepts_valid_rows(self) -> None:
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))
        self.db.execute(
            "INSERT INTO usage_events (channel, action, client_family, created_at) "
            "VALUES ('web_human', 'query_run', NULL, '2026-12-17T00:00:00Z')"
        )
        for action in MCP_ACTIONS:
            for family in ("claude", "chatgpt", "other", "unknown"):
                self.db.execute(
                    "INSERT INTO usage_events (channel, action, client_family, created_at) "
                    "VALUES ('mcp_agent', ?, ?, '2026-12-17T00:00:00Z')",
                    (action, family),
                )
        self.db.commit()
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM usage_events").fetchone(), (3 + 13 * 4,))

    def test_migrated_schema_rejects_invalid_combinations(self) -> None:
        self.db.executescript(MIGRATION.read_text(encoding="utf-8"))
        invalid = [
            ("other", "query_run", None),
            ("web_human", "resolve_subject", None),
            ("web_human", "query_run", "claude"),
            ("web_human", "search_spaces", "claude"),
            ("mcp_agent", "query_run", "claude"),
            ("mcp_agent", "read_homology", "claude"),
            ("mcp_agent", "read_groups", "bogus"),
            ("mcp_agent", "read_groups", None),
        ]
        for channel, action, family in invalid:
            with self.subTest(channel=channel, action=action, family=family):
                with self.assertRaises(sqlite3.IntegrityError):
                    self.db.execute(
                        "INSERT INTO usage_events (channel, action, client_family, created_at) "
                        "VALUES (?, ?, ?, '2026-12-17T00:00:00Z')",
                        (channel, action, family),
                    )


if __name__ == "__main__":
    unittest.main()
