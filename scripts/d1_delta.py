#!/usr/bin/env python3
"""Plan and apply a D1 delta inside the free daily write budget.

    python3 scripts/d1_delta.py --from old.sqlite --to new.sqlite --plan
    python3 scripts/d1_delta.py --from old.sqlite --to new.sqlite --apply

A row written costs one write plus one per secondary index, so a delta is not
"number of rows". The plan groups statements in dependency order, packs them
under a per-batch cap, and refuses to exceed the daily cap recorded in the
ledger. Applying runs each batch through Wrangler and appends to the ledger, so
a failed batch is visible rather than silently retried.
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_SQL_DIR = ROOT / ".wrangler" / "d1-delta"
DEFAULT_LEDGER = ROOT / ".wrangler" / "d1-delta-ledger.json"
DAILY_CAP = 90_000
BATCH_CAP = 30_000

# Secondary indexes per table, from docs/architecture/d1-write-budget.md.
SECONDARY_INDEXES = {
    "spaces": 0,
    "theories": 0,
    "groups": 2,
    "group_torsion": 0,
    "rings": 0,
    "cohomology_generators": 1,
    "coverage": 1,
    "citations": 0,
    "computations": 1,
    "space_citations": 0,
    "steenrod_modules": 0,
    "steenrod_actions": 2,
    "characteristic_classes": 0,
    "computation_provenance": 0,
    "theorems": 0,
    "homotopy_groups": 0,
    "homotopy_records": 0,
    "homotopy_components": 0,
    "homotopy_degrees": 2,
    "homotopy_degree_sources": 0,
    "homotopy_claims": 1,
    "homotopy_pi1": 1,
    "homotopy_models": 0,
    "meta": 0,
}

# Inserts must follow foreign keys; deletes run in reverse.
TABLE_ORDER = [
    "theories",
    "spaces",
    "groups",
    "group_torsion",
    "rings",
    "cohomology_generators",
    "coverage",
    "citations",
    "computations",
    "space_citations",
    "steenrod_modules",
    "steenrod_actions",
    "characteristic_classes",
    "computation_provenance",
    "theorems",
    "homotopy_groups",
    "homotopy_records",
    "homotopy_components",
    "homotopy_degrees",
    "homotopy_degree_sources",
    "homotopy_claims",
    "homotopy_pi1",
    "homotopy_models",
    "meta",
]


def quote(value: object) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, bool):
        return "1" if value else "0"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, bytes):
        return "X'" + value.hex() + "'"
    return "'" + str(value).replace("'", "''") + "'"


def table_columns(connection: sqlite3.Connection, table: str) -> list[str]:
    return [
        row[1]
        for row in connection.execute(f'PRAGMA table_info("{table}")')
    ]


def primary_key(connection: sqlite3.Connection, table: str) -> list[str]:
    columns = [
        (row[5], row[1])
        for row in connection.execute(f'PRAGMA table_info("{table}")')
        if row[5]
    ]
    return [name for _position, name in sorted(columns)]


def read_rows(
    connection: sqlite3.Connection, table: str, columns: list[str]
) -> list[tuple]:
    select = ", ".join(f'"{column}"' for column in columns)
    return list(connection.execute(f'SELECT {select} FROM "{table}"'))


def diff_table(
    old: sqlite3.Connection,
    new: sqlite3.Connection,
    table: str,
) -> tuple[int, int, int, list[str], list[str]]:
    columns = table_columns(new, table)
    key = primary_key(new, table)
    if not key:
        key = columns
    positions = [columns.index(column) for column in key]

    old_rows = {
        tuple(row[position] for position in positions): row
        for row in read_rows(old, table, columns)
    }
    new_rows = {
        tuple(row[position] for position in positions): row
        for row in read_rows(new, table, columns)
    }

    inserts = [row for key_value, row in new_rows.items() if key_value not in old_rows]
    deletes = [row for key_value, row in old_rows.items() if key_value not in new_rows]
    updates = [
        (old_rows[key_value], new_rows[key_value])
        for key_value in old_rows.keys() & new_rows.keys()
        if old_rows[key_value] != new_rows[key_value]
    ]

    quoted_columns = ", ".join(f'"{column}"' for column in columns)
    statements = []
    deletions = []
    for row in inserts:
        values = ", ".join(quote(value) for value in row)
        statements.append(
            f'INSERT INTO "{table}" ({quoted_columns}) VALUES ({values});'
        )
    for previous, current in updates:
        assignments = ", ".join(
            f'"{column}" = {quote(value)}'
            for column, value in zip(columns, current)
            if column not in key
        )
        where = " AND ".join(
            f'"{column}" = {quote(current[columns.index(column)])}'
            for column in key
        )
        if assignments:
            statements.append(
                f'UPDATE "{table}" SET {assignments} WHERE {where};'
            )
    for row in deletes:
        where = " AND ".join(
            f'"{column}" = {quote(row[columns.index(column)])}'
            for column in key
        )
        deletions.append(f'DELETE FROM "{table}" WHERE {where};')

    return len(inserts), len(updates), len(deletes), statements, deletions


def plan(
    old_path: Path, new_path: Path
) -> tuple[list[tuple[int, str]], dict[str, dict[str, int]], int]:
    """Statements with their write cost, counts by table, and the total estimate."""
    old = sqlite3.connect(old_path)
    new = sqlite3.connect(new_path)
    try:
        statements: list[tuple[int, str]] = []
        deletions: list[tuple[int, str]] = []
        counts: dict[str, dict[str, int]] = {}
        total = 0
        for table in TABLE_ORDER:
            inserts, updates, deletes, table_statements, deleted = diff_table(
                old, new, table
            )
            if not (inserts or updates or deletes):
                continue
            cost = 1 + SECONDARY_INDEXES.get(table, 0)
            counts[table] = {
                "inserts": inserts,
                "updates": updates,
                "deletes": deletes,
                "writes": (len(table_statements) + len(deleted)) * cost,
            }
            total += (len(table_statements) + len(deleted)) * cost
            statements.extend((cost, statement) for statement in table_statements)
            # Deletes run after every insert and update, in reverse table order,
            # so a row is never removed while a foreign key still names it.
            deletions = [(cost, statement) for statement in deleted] + deletions
        statements.extend(deletions)
        return statements, counts, total
    finally:
        old.close()
        new.close()


def batches(
    statements: list[tuple[int, str]], batch_cap: int
) -> list[list[tuple[int, str]]]:
    batches: list[list[tuple[int, str]]] = []
    current: list[tuple[int, str]] = []
    cost = 0
    for item in statements:
        if current and cost + item[0] > batch_cap:
            batches.append(current)
            current, cost = [], 0
        current.append(item)
        cost += item[0]
    if current:
        batches.append(current)
    return batches


def today() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def read_ledger(path: Path) -> dict:
    if not path.exists():
        return {"days": {}}
    return json.loads(path.read_text(encoding="utf-8"))


def record_ledger(path: Path, estimate: int, files: list[Path]) -> None:
    ledger = read_ledger(path)
    day = ledger["days"].setdefault(today(), {"writes": 0, "batches": []})
    day["writes"] += estimate
    day["batches"].extend(str(file) for file in files)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(ledger, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from", dest="old", type=Path, required=True)
    parser.add_argument("--to", dest="new", type=Path, required=True)
    parser.add_argument("--database", default="homology-db")
    parser.add_argument("--daily-cap", type=int, default=DAILY_CAP)
    parser.add_argument("--batch-cap", type=int, default=BATCH_CAP)
    parser.add_argument("--sql-dir", type=Path, default=DEFAULT_SQL_DIR)
    parser.add_argument("--ledger", type=Path, default=DEFAULT_LEDGER)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--plan", action="store_true")
    group.add_argument("--apply", action="store_true")
    arguments = parser.parse_args()

    statements, counts, estimate = plan(arguments.old, arguments.new)
    if not statements:
        print("delta: nothing to do")
        return 0

    ledger = read_ledger(arguments.ledger)
    already = ledger["days"].get(today(), {}).get("writes", 0)
    if already + estimate > arguments.daily_cap:
        print(
            f"refusing: {already} writes already applied today + {estimate} "
            f"planned exceeds the {arguments.daily_cap} cap",
            file=sys.stderr,
        )
        return 1

    print(f"delta estimate: {estimate} writes")
    for table in TABLE_ORDER:
        if table in counts:
            row = counts[table]
            print(
                f"  {table:28} +{row['inserts']:5} ~{row['updates']:3} "
                f"-{row['deletes']:3}  {row['writes']:6} writes"
            )

    batches_ = batches(statements, arguments.batch_cap)
    run_dir = arguments.sql_dir / datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    run_dir.mkdir(parents=True, exist_ok=True)
    files = []
    for index, batch in enumerate(batches_, start=1):
        path = run_dir / f"batch-{index:02d}.sql"
        path.write_text("\n".join(statement for _cost, statement in batch) + "\n",
                        encoding="utf-8")
        files.append(path)
    print(f"  {len(files)} batch(es) under {arguments.batch_cap} writes each in {run_dir}")

    if arguments.plan:
        print("plan only; nothing applied")
        return 0

    for path in files:
        result = subprocess.run(
            [
                "npx", "--yes", "wrangler@latest",
                "d1", "execute", arguments.database,
                "--remote", "--yes", f"--file={path}",
            ],
            cwd=ROOT,
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            print(result.stdout[-2000:], file=sys.stderr)
            print(result.stderr[-2000:], file=sys.stderr)
            print(f"failed at {path}; the ledger has not recorded it", file=sys.stderr)
            return 1
        record_ledger(arguments.ledger, sum(cost for cost, _ in batch), [path])
        print(f"applied {path.name}")

    print(f"applied {estimate} writes; ledger {arguments.ledger}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
