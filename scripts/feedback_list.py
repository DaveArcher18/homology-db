#!/usr/bin/env python3
"""Read the remote feedback store and print submissions, thumb counts and usage totals."""
from __future__ import annotations

import json
import subprocess
from collections import Counter

DATABASE = "homology-db-feedback"
QUERIES = (
    "SELECT intent, message, name, email, page, space_id, slot, context, corpus_sha256, created_at FROM feedback ORDER BY created_at DESC, id DESC",
    "SELECT page, slot, context, vote FROM thumbs",
    "SELECT channel, action, client_family, created_at FROM usage_events ORDER BY created_at DESC, id DESC",
)


def remote_rows(sql):
    command = ["npx", "wrangler", "d1", "execute", DATABASE, "--remote", "--yes", "--json", "--command", sql]
    done = subprocess.run(command, capture_output=True, text=True, timeout=120)
    if done.returncode != 0:
        raise RuntimeError((done.stderr or done.stdout).strip() or "wrangler failed")
    return json.loads(done.stdout)[0]["results"]


def format_feedback(rows):
    if not rows:
        return ["No feedback recorded."]
    lines = []
    for row in rows:
        where = ", ".join(f"{k}={row.get(k)}" for k in ("page", "space_id", "slot", "context", "corpus_sha256") if row.get(k))
        contact = ", ".join(f"{k}={row[k]}" for k in ("name", "email") if row.get(k))
        lines.append(f"{row['created_at']} | {row['intent']} | {where}\n  {row['message']}" + (f"\n  {contact}" if contact else ""))
    return lines


def format_thumbs(rows):
    if not rows:
        return ["No thumb votes recorded."]
    counts = {}
    for row in rows:
        key = (row["page"], row["slot"], row.get("context") or "")
        counts.setdefault(key, {"up": 0, "down": 0})[row["vote"]] += 1
    return [f"{p} / {s}" + (f" ({c})" if c else "") + f": up {v['up']}, down {v['down']}" for (p, s, c), v in sorted(counts.items())]


def format_usage(rows):
    runs = [row for row in rows if row["channel"] == "web_human" and row["action"] == "query_run"]
    if not runs:
        return ["No query runs recorded."]
    days = Counter(row["created_at"][:10] for row in runs)
    return [f"query_run total: {len(runs)}"] + [f"  {day}: {n}" for day, n in sorted(days.items(), reverse=True)]


def format_mcp(rows):
    calls = [row for row in rows if row["channel"] == "mcp_agent"]
    if not calls:
        return ["No MCP tool calls recorded."]
    families = Counter(row["client_family"] for row in calls)
    tools = Counter(row["action"] for row in calls)
    days = Counter(row["created_at"][:10] for row in calls)
    return [
        f"mcp_agent total: {len(calls)}",
        "  client families:",
        *(f"    {family}: {families[family]}" for family in ("claude", "chatgpt", "other", "unknown")),
        "  tools:",
        *(f"    {tool}: {n}" for tool, n in sorted(tools.items())),
        "  days:",
        *(f"    {day}: {n}" for day, n in sorted(days.items(), reverse=True)),
    ]


def main():
    try:
        feedback, thumbs, usage = map(remote_rows, QUERIES)
    except (OSError, subprocess.TimeoutExpired, RuntimeError, ValueError, KeyError, IndexError, TypeError) as error:
        print(f"feedback_list: could not read {DATABASE}: {error}")
        return 1
    print("\n".join(["== Feedback ==", *format_feedback(feedback), "== Thumbs ==", *format_thumbs(thumbs), "== Query runs ==", *format_usage(usage), "== MCP tool calls ==", *format_mcp(usage)]))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
