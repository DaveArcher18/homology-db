#!/usr/bin/env python3
"""The file map: what every source file is for, and a check that it stays true.

    python3 scripts/file_map.py --check    # CI: every scoped file is mapped
    python3 scripts/file_map.py --write    # regenerate the HTML

The map itself is `docs/architecture/file-map.json`, written by hand because a
one-line responsibility is a judgement. The check is mechanical: a new source file
without an entry fails, and an entry for a deleted file fails.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MAP = ROOT / "docs" / "architecture" / "file-map.json"
OUTPUT = ROOT / "docs" / "architecture" / "file-map.html"

SCOPE_PREFIXES = (
    "app/", "lib/", "worker/", "scripts/", "tests/", "schema/", ".github/workflows/",
)

GROUP_ORDER = (
    ("app/", "Pages and components"),
    ("lib/", "Build-time and shared code"),
    ("worker/", "The one runtime service"),
    ("schema/", "The contract"),
    ("scripts/", "Data path"),
    ("tests/", "Tests"),
    (".github/", "CI"),
    ("", "Root"),
)


def scoped_files() -> list[str]:
    tracked = subprocess.run(
        ["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True
    ).stdout.split()
    return sorted(
        path
        for path in tracked
        if path.startswith(SCOPE_PREFIXES) or "/" not in path
    )


def load_map() -> dict:
    return json.loads(MAP.read_text(encoding="utf-8"))


def check() -> int:
    mapped = {entry["path"] for entry in load_map()["files"]}
    present = set(scoped_files())
    missing = sorted(present - mapped)
    extra = sorted(mapped - present)
    if missing:
        print("Unmapped source files — add a one-line entry to "
              "docs/architecture/file-map.json:", file=sys.stderr)
        for path in missing:
            print(f"  + {path}", file=sys.stderr)
    if extra:
        print("Mapped files that are not tracked — delete the entry:", file=sys.stderr)
        for path in extra:
            print(f"  - {path}", file=sys.stderr)
    if missing or extra:
        return 1
    print(f"file map: {len(present)} files, all mapped")
    return 0


def lines(path: Path) -> str:
    try:
        with path.open("rb") as handle:
            return f"{sum(1 for _ in handle)}"
    except OSError:
        return "—"


def group_of(path: str) -> str:
    for prefix, _label in GROUP_ORDER:
        if prefix and path.startswith(prefix):
            return prefix
    return ""


def write() -> int:
    data = load_map()
    files = sorted(data["files"], key=lambda entry: entry["path"])
    groups: dict[str, list[dict]] = {}
    for entry in files:
        groups.setdefault(group_of(entry["path"]), []).append(entry)

    rows = []
    for prefix, label in GROUP_ORDER:
        entries = groups.get(prefix)
        if not entries:
            continue
        rows.append(f'<h2>{label}</h2>')
        rows.append('<table><tr><th>File</th><th class="n">Lines</th>'
                    '<th>Kind</th><th>Responsibility</th></tr>')
        for entry in entries:
            path = entry["path"]
            rows.append(
                f'<tr><td class="path">{path}</td>'
                f'<td class="n">{lines(ROOT / path)}</td>'
                f'<td><span class="pill {entry["role"]}">{entry["role"]}</span></td>'
                f'<td>{entry["summary"]}</td></tr>'
            )
        rows.append("</table>")

    areas = "".join(
        f'<div class="area"><span class="path">{area["path"]}</span>'
        f'<span>{area["summary"]}</span></div>'
        for area in data["areas"]
    )

    total_files = len(files)
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>File map · Homology DB</title>
<style>
  :root {{ --page:#f4f7fa; --surface:#fff; --muted-surface:#edf2f6; --text:#1b2733;
    --muted:#576574; --border:#d5dfe8; --accent:#285b84; --soft:#e4eff7;
    --serif: Charter, "Iowan Old Style", Palatino, Georgia, serif;
    --sans: Inter, ui-sans-serif, -apple-system, "Segoe UI", sans-serif;
    --mono: "SFMono-Regular", Consolas, Menlo, monospace; }}
  * {{ box-sizing: border-box; }}
  body {{ margin:0 auto; max-width:70rem; padding:3rem 1.5rem 6rem; background:var(--page);
    color:var(--text); font:16px/1.55 var(--sans); }}
  h1 {{ font-family:var(--serif); font-size:2.2rem; margin:0 0 .3rem; }}
  h2 {{ font-family:var(--serif); font-size:1.2rem; margin:2.4rem 0 .3rem;
    border-bottom:1px solid var(--border); padding-bottom:.3rem; }}
  .kicker {{ font-size:.7rem; letter-spacing:.14em; text-transform:uppercase;
    color:var(--accent); font-weight:600; margin:0 0 .5rem; }}
  .lede {{ color:#333; max-width:62ch; margin:0 0 1.5rem; }}
  table {{ width:100%; border-collapse:collapse; font-size:.86rem; margin:.5rem 0 1rem; }}
  th {{ text-align:left; font-size:.68rem; letter-spacing:.06em; text-transform:uppercase;
    color:var(--muted); border-bottom:1px solid var(--border); padding:.35rem .5rem; }}
  td {{ border-bottom:1px solid var(--border); padding:.35rem .5rem; vertical-align:top; }}
  td.n {{ text-align:right; font-variant-numeric:tabular-nums; color:var(--muted); }}
  td.path, .path {{ font-family:var(--mono); font-size:.8rem; }}
  .pill {{ display:inline-block; border-radius:999px; padding:0 .45rem; font-size:.65rem;
    letter-spacing:.04em; text-transform:uppercase; border:1px solid var(--border);
    color:var(--muted); white-space:nowrap; }}
  .pill.server {{ border-color:#285b84; color:#285b84; }}
  .pill.client {{ border-color:#7a1f1f; color:#7a1f1f; }}
  .pill.python {{ border-color:#247044; color:#247044; }}
  .pill.schema {{ border-color:#8a5a0a; color:#8a5a0a; }}
  .area {{ display:grid; grid-template-columns:16rem 1fr; gap:1rem; padding:.4rem 0;
    border-bottom:1px solid var(--border); font-size:.86rem; }}
  footer {{ margin-top:3rem; border-top:1px solid var(--border); padding-top:1rem;
    font-size:.8rem; color:var(--muted); }}
  @media (max-width:700px) {{ .area {{ grid-template-columns:1fr; gap:.1rem; }} }}
  @media print {{ body {{ background:#fff; padding:0; }} tr {{ break-inside:avoid; }} }}
</style>
</head>
<body>
<p class="kicker">Architecture · generated</p>
<h1>File map</h1>
<p class="lede">{total_files} source, schema, script, test and configuration files.
Every one carries a one-line responsibility. The map is checked in CI: a new file
without an entry fails the build.</p>
{''.join(rows)}
<h2>Not code, but in the repository</h2>
{areas}
<footer>Generated from <span class="path">docs/architecture/file-map.json</span> by
<span class="path">npm run filemap</span>. Checked by
<span class="path">npm run filemap:check</span>.</footer>
</body>
</html>
"""
    OUTPUT.write_text(html, encoding="utf-8")
    print(f"wrote {OUTPUT.relative_to(ROOT)} ({total_files} files)")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify coverage (default)")
    parser.add_argument("--write", action="store_true", help="regenerate the HTML")
    arguments = parser.parse_args()
    if arguments.write:
        return write()
    return check()


if __name__ == "__main__":
    sys.exit(main())
