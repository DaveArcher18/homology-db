"""Tests for scripts/feedback_list.py formatting and counting."""
from __future__ import annotations

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "scripts"))
import feedback_list as fl


class FeedbackListTests(unittest.TestCase):
    def test_empty_states(self) -> None:
        self.assertEqual(fl.format_feedback([]), ["No feedback recorded."])
        self.assertEqual(fl.format_thumbs([]), ["No thumb votes recorded."])
        self.assertEqual(fl.format_usage([]), ["No query runs recorded."])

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
        rows = [{"event": "query_run", "created_at": "2026-12-15T01:00:00Z"}, {"event": "query_run", "created_at": "2026-12-15T09:00:00Z"}, {"event": "query_run", "created_at": "2026-12-16T12:00:00Z"}]
        self.assertEqual(fl.format_usage(rows), ["query_run total: 3", "  2026-12-16: 1", "  2026-12-15: 2"])


if __name__ == "__main__":
    unittest.main()
