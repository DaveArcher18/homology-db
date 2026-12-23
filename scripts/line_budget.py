#!/usr/bin/env python3
"""The per-file line budget: no hand-written source file over 500 lines.

    python3 scripts/line_budget.py          # fail on a file over 500 lines
    python3 scripts/line_budget.py --list   # the largest files and the total

There is no total line cap; the total is printed for information only. ADR 0020
repealed the total budget, while the per-file limit and the scope from ADR 0011
remain in force.

The budget covers code that ships: `app/`, `lib/`, `worker/`, `scripts/`,
`tests/` and `schema/`. It does not cover the corpus JSON, the static export, the
docs, the generated file map, or the removed spikes. A file that is mostly data
belongs in `corpus/`, not here; a file that is mostly mechanics should be split.
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCOPE = ("app", "lib", "worker", "scripts", "tests", "schema")
EXTENSIONS = (".ts", ".tsx", ".py", ".sql", ".css")
SKIP_PARTS = ("__pycache__", "node_modules", ".next", "out")

FILE_LIMIT = 500


def source_files() -> list[Path]:
    files = []
    for directory in SCOPE:
        for path in sorted((ROOT / directory).rglob("*")):
            if not path.is_file() or path.suffix not in EXTENSIONS:
                continue
            if any(part in SKIP_PARTS for part in path.parts):
                continue
            files.append(path)
    return files


def count(path: Path) -> int:
    return len(path.read_text(encoding="utf-8").splitlines())


def main() -> int:
    parser = argparse.ArgumentParser(description="Check the per-file hand-written line budget.")
    parser.add_argument("--list", action="store_true", help="show the largest files and the total (no total cap)")
    args = parser.parse_args()

    sizes = [(count(path), path.relative_to(ROOT)) for path in source_files()]
    total = sum(size for size, _ in sizes)

    if args.list:
        for size, path in sorted(sizes, reverse=True)[:15]:
            print(f"{size:5}  {path}")
        print(f"{total:5}  total, {len(sizes)} files")

    over = [(size, path) for size, path in sizes if size > FILE_LIMIT]
    for size, path in sorted(over, reverse=True):
        print(f"over budget: {path} has {size} lines (limit {FILE_LIMIT})", file=sys.stderr)

    if over:
        return 1
    print(f"line budget: {total} lines across {len(sizes)} files (no total cap); largest {max(sizes)[0] if sizes else 0} of {FILE_LIMIT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
