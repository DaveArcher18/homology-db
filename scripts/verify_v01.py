#!/usr/bin/env python3
"""Say whether a loaded v0.1 database is the corpus this checkout holds.

    python3 scripts/verify_v01.py                     # local sqlite file
    python3 scripts/verify_v01.py --remote            # also the deployed D1

The check is one comparison: `meta.corpus_sha256` against the hash of `corpus/`
recomputed now. Everything else it prints is context, because a hash match with
zero spaces would be suspicious rather than reassuring.

`--remote` reads the deployed D1 with one `SELECT` (never a write) and compares
its `meta` rows against the local ones. It skips with a clear message when
wrangler is missing, unauthenticated, or the deployed schema has no `meta` table
yet: the delta lands separately, so "not applied yet" is a state, not a failure
of this corpus.

Exit status is non-zero on any mismatch, so it can gate a build.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from import_corpus import CORPUS, DEFAULT_DB, SCHEMA_VERSION, corpus_sha256

DATABASE_NAME = "homology-db"
REMOTE_QUERY = "SELECT key, value FROM meta"


def local_meta(database: Path) -> dict[str, str]:
    if not database.exists():
        raise FileNotFoundError(f"{database} does not exist")
    with closing(sqlite3.connect(database)) as connection:
        columns = {
            row[1]
            for row in connection.execute("PRAGMA table_info(meta)")
        }
        if not columns:
            raise LookupError(f"{database} has no meta table (pre-meta build?)")
        return {
            key: value
            for key, value in connection.execute("SELECT key, value FROM meta")
        }


def local_counts(database: Path) -> dict[str, int]:
    with closing(sqlite3.connect(database)) as connection:
        return {
            table: connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in ("spaces", "theories", "rings", "steenrod_actions")
        }


def remote_meta() -> dict[str, str] | None:
    """Read `meta` from D1, or return None with the reason printed."""
    command = [
        "npx", "wrangler", "d1", "execute", DATABASE_NAME,
        "--remote", "--yes", "--json", "--command", REMOTE_QUERY,
    ]
    try:
        completed = subprocess.run(
            command, capture_output=True, text=True, timeout=120
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        print(f"remote: skipped, could not run wrangler ({error})")
        return None

    def explained(output: str) -> str:
        """The one line of wrangler output worth repeating."""
        try:
            payload = json.loads(output)
        except ValueError:
            payload = None
        if isinstance(payload, dict) and "error" in payload:
            error = payload["error"]
            notes = " ".join(note.get("text", "") for note in error.get("notes", []))
            return f"{error.get('text', 'error')} {notes}".strip()
        lines = [line for line in output.splitlines() if line.strip()
                 and not line.startswith("npm warn")]
        return lines[-1] if lines else "no output"

    if completed.returncode != 0:
        reason = explained(completed.stdout) if completed.stdout.strip() else \
            explained(completed.stderr)
        if "no such table: meta" in reason:
            print("remote: skipped, the deployed database has no meta table yet "
                  "(the meta delta has not been applied); nothing to compare")
        else:
            print(f"remote: skipped, wrangler exited {completed.returncode}: {reason}")
        return None
    try:
        rows = json.loads(completed.stdout)[0]["results"]
    except (ValueError, KeyError, IndexError, TypeError):
        print("remote: skipped, could not read wrangler's JSON output")
        return None
    if not rows:
        print("remote: skipped, the deployed database has no meta rows "
              "(the meta delta has not been applied yet)")
        return None
    return {row["key"]: row["value"] for row in rows}


def compare(
    label: str, meta: dict[str, str], corpus_hash: str, counts: dict[str, int] | None
) -> bool:
    """One meta table against the corpus on disk. True when it agrees."""
    agrees = True
    recorded = meta.get("corpus_sha256")
    if recorded == corpus_hash:
        print(f"{label}: corpus_sha256 matches {corpus_hash}")
    else:
        print(f"{label}: corpus_sha256 MISMATCH")
        print(f"  corpus/ now: {corpus_hash}")
        print(f"  recorded:    {recorded or '(absent)'}")
        agrees = False

    if meta.get("schema_version") != SCHEMA_VERSION:
        print(f"{label}: schema_version is {meta.get('schema_version')!r}, "
              f"expected {SCHEMA_VERSION!r}")
        agrees = False

    recorded_spaces = meta.get("spaces")
    actual_spaces = None if counts is None else counts["spaces"]
    if actual_spaces is None:
        print(f"{label}: spaces (recorded) = {recorded_spaces}")
        return agrees
    if recorded_spaces is not None and str(actual_spaces) != str(recorded_spaces):
        print(f"{label}: spaces MISMATCH, recorded {recorded_spaces}, "
              f"rows {actual_spaces}")
        agrees = False
    else:
        print(f"{label}: spaces = {actual_spaces}")
    detail = ", ".join(f"{table} {value}" for table, value in counts.items())
    print(f"{label}: rows {detail}")
    print(f"{label}: loaded_at = {meta.get('loaded_at', '(absent)')}")
    return agrees


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=DEFAULT_DB)
    parser.add_argument("--corpus", type=Path, default=CORPUS)
    parser.add_argument("--remote", action="store_true",
                        help="also read the deployed D1 and compare its meta rows")
    arguments = parser.parse_args()

    corpus_hash = corpus_sha256(arguments.corpus)
    print(f"corpus: {arguments.corpus}")
    print(f"corpus: corpus_sha256 = {corpus_hash}")

    if not arguments.db.exists():
        print(f"local: FAIL, {arguments.db} does not exist "
              f"(run python3 scripts/import_corpus.py)")
        return 1
    try:
        meta = local_meta(arguments.db)
        counts = local_counts(arguments.db)
    except (LookupError, sqlite3.Error) as error:
        print(f"local: FAIL, {error}")
        return 1

    agrees = compare("local", meta, corpus_hash, counts)

    if arguments.remote:
        remote = remote_meta()
        if remote is not None:
            agrees = compare("remote", remote, corpus_hash, None) and agrees
            if remote.get("corpus_sha256") != corpus_hash:
                print("remote: the deployed database is not this corpus; "
                      "apply the delta before trusting it")

    print("verify: OK" if agrees else "verify: FAILED")
    return 0 if agrees else 1


if __name__ == "__main__":
    sys.exit(main())
