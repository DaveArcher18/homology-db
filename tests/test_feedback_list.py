"""Tests for scripts/feedback_list.py formatting and counting."""
from __future__ import annotations

import contextlib
import io
import sys
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import feedback_list as fl


class FeedbackListTests(unittest.TestCase):
    def test_empty_states(self) -> None:
        self.assertEqual(fl.format_feedback([]), ["No feedback recorded."])
        self.assertEqual(fl.format_thumbs([]), ["No thumb votes recorded."])
        self.assertEqual(fl.format_usage([]), ["No query runs recorded."])
        self.assertEqual(fl.format_mcp([]), ["No MCP tool calls recorded."])

    def test_feedback_fields_and_optional_contact(self) -> None:
        row = {"created_at": "2026-12-16T10:00:00Z", "intent": "correction", "message": "Fix degree 3", "name": "Ada", "email": None, "page": "/spaces/S2/", "space_id": "S2", "slot": "space:groups", "context": "HF_2", "corpus_sha256": "abc"}
        out = "\n".join(fl.format_feedback([row]))
        for part in ("correction", "Fix degree 3", "page=/spaces/S2/", "space_id=S2", "slot=space:groups", "context=HF_2", "corpus_sha256=abc", "name=Ada"):
            self.assertIn(part, out)
        self.assertNotIn("email=", out)

    def test_thumbs_grouped_by_slot_and_context(self) -> None:
        rows = [{"page": "/q/", "slot": "query:results", "context": "", "vote": "up"}, {"page": "/q/", "slot": "query:results", "context": "", "vote": "up"}, {"page": "/s/x/", "slot": "space:steenrod", "context": "HF_2", "vote": "down"}, {"page": "/s/x/", "slot": "space:steenrod", "context": "HF_3", "vote": "up"}]
        self.assertEqual(fl.format_thumbs(rows), ["/q/ / query:results: up 2, down 0", "/s/x/ / space:steenrod (HF_2): up 0, down 1", "/s/x/ / space:steenrod (HF_3): up 1, down 0"])

    def test_usage_totals_by_day(self) -> None:
        rows = [
            {"channel": "web_human", "action": "query_run", "client_family": None, "created_at": "2026-12-15T01:00:00Z"},
            {"channel": "web_human", "action": "query_run", "client_family": None, "created_at": "2026-12-15T09:00:00Z"},
            {"channel": "web_human", "action": "query_run", "client_family": None, "created_at": "2026-12-16T12:00:00Z"},
        ]
        self.assertEqual(fl.format_usage(rows), ["query_run total: 3", "  2026-12-16: 1", "  2026-12-15: 2"])

    def test_mcp_calls_grouped_by_family_tool_and_day(self) -> None:
        rows = [
            {"channel": "mcp_agent", "action": "resolve_subject", "client_family": "claude", "created_at": "2026-12-20T10:00:00Z"},
            {"channel": "mcp_agent", "action": "search_spaces", "client_family": "claude", "created_at": "2026-12-20T11:00:00Z"},
            {"channel": "mcp_agent", "action": "resolve_subject", "client_family": "chatgpt", "created_at": "2026-12-21T09:00:00Z"},
            {"channel": "mcp_agent", "action": "read_groups", "client_family": "unknown", "created_at": "2026-12-21T12:00:00Z"},
        ]
        self.assertEqual(fl.format_mcp(rows), [
            "mcp_agent total: 4",
            "  client families:",
            "    claude: 2",
            "    chatgpt: 1",
            "    other: 0",
            "    unknown: 1",
            "  tools:",
            "    read_groups: 1",
            "    resolve_subject: 2",
            "    search_spaces: 1",
            "  days:",
            "    2026-12-21: 2",
            "    2026-12-20: 2",
        ])

    def test_channels_are_reported_separately(self) -> None:
        rows = [
            {"channel": "web_human", "action": "query_run", "client_family": None, "created_at": "2026-12-20T01:00:00Z"},
            {"channel": "mcp_agent", "action": "read_ring", "client_family": "other", "created_at": "2026-12-20T02:00:00Z"},
        ]
        self.assertEqual(fl.format_usage(rows), ["query_run total: 1", "  2026-12-20: 1"])
        mcp = fl.format_mcp(rows)
        self.assertNotIn("resolve_subject", mcp)
        self.assertNotIn("query_run", "\n".join(mcp))
        self.assertNotIn("web_human", "\n".join(mcp))
        self.assertEqual(fl.format_mcp([rows[0]]), ["No MCP tool calls recorded."])
        self.assertEqual(fl.format_usage([rows[1]]), ["No query runs recorded."])

    def test_main_prints_headings_in_order(self) -> None:
        feedback = [{"created_at": "2026-12-16T10:00:00Z", "intent": "correction", "message": "Fix", "name": None, "email": None, "page": "/p/", "space_id": None, "slot": None, "context": None, "corpus_sha256": None}]
        thumbs = [{"page": "/p/", "slot": "home:page", "context": "", "vote": "up"}]
        usage = [
            {"channel": "web_human", "action": "query_run", "client_family": None, "created_at": "2026-12-20T01:00:00Z"},
            {"channel": "mcp_agent", "action": "list_families", "client_family": "claude", "created_at": "2026-12-20T02:00:00Z"},
        ]
        out = io.StringIO()
        with mock.patch.object(fl, "remote_rows", side_effect=[feedback, thumbs, usage]), contextlib.redirect_stdout(out):
            self.assertEqual(fl.main(), 0)
        lines = out.getvalue().splitlines()
        headings = [line for line in lines if line.startswith("== ")]
        self.assertEqual(headings, ["== Feedback ==", "== Thumbs ==", "== Query runs ==", "== MCP tool calls =="])
        self.assertEqual([lines.index(h) for h in headings], sorted(lines.index(h) for h in headings))
        self.assertIn("mcp_agent total: 1", lines)
        self.assertIn("query_run total: 1", lines)

    def test_main_reports_remote_errors(self) -> None:
        out = io.StringIO()
        with mock.patch.object(fl, "remote_rows", side_effect=RuntimeError("boom")), contextlib.redirect_stdout(out):
            self.assertEqual(fl.main(), 1)
        self.assertIn("feedback_list: could not read homology-db-feedback: boom", out.getvalue())


if __name__ == "__main__":
    unittest.main()
