#!/usr/bin/env python3
"""Write the derived projective spaces into the corpus.

    python3 scripts/derive_projective.py --write
    python3 scripts/derive_projective.py --check

The rule lives in `projective_rule.py` and is validated against the six computed
projective records by `tests/test_projective.py`. This script only writes files:
RP^6..10, CP^4..10, RP^inf and CP^inf, the RP^1/CP^1 aliases on the spheres, and
the manifest counts. The existing computed records are never rewritten.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import projective_rule as rule

ROOT = Path(__file__).resolve().parents[1]
CORPUS = ROOT / "corpus" / "cohomology-tables-v1"
SPACES = CORPUS / "spaces"
MANIFEST = CORPUS / "manifest.json"

NEW_SPACES = [
    ("rp", n, True) for n in range(6, 11)
] + [
    ("cp", n, True) for n in range(4, 11)
] + [
    ("rp", None, False),
    ("cp", None, False),
]

ALIASES = {
    "sphere-1.json": "RP^1",
    "sphere-2.json": "CP^1",
}


def target_path(family: str, n: int | None, finite: bool) -> Path:
    base = "real-projective-space" if family == "rp" else "complex-projective-space"
    return SPACES / (f"{base}-{n}.json" if finite else f"{base}-infinity.json")


def write_space(family: str, n: int | None, finite: bool) -> Path:
    path = target_path(family, n, finite)
    document = rule.build_space(family, n, finite=finite)
    path.write_text(
        json.dumps(document, sort_keys=True, indent=1) + "\n", encoding="utf-8"
    )
    return path


def write_aliases() -> list[Path]:
    written = []
    for name, alias in ALIASES.items():
        path = SPACES / name
        document = json.loads(path.read_text(encoding="utf-8"))
        aliases = document.setdefault("aliases", [])
        if alias not in aliases:
            aliases.append(alias)
            aliases.sort()
            path.write_text(
                json.dumps(document, sort_keys=True, indent=1) + "\n",
                encoding="utf-8",
            )
            written.append(path)
    return written


def write_manifest() -> dict:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    documents = [
        json.loads(path.read_text(encoding="utf-8"))
        for path in sorted(SPACES.glob("*.json"))
    ]
    manifest["counts"]["spaces"] = len(documents)
    manifest["counts"]["theories"] = sum(len(d["theories"]) for d in documents)
    manifest["counts"]["derived"] = sum(
        1
        for d in documents
        if str(d.get("catalogue_source", "")).startswith("derived:")
    )
    for family in manifest["families"]:
        family["count"] = sum(
            1 for d in documents if d.get("family") == family["id"]
        )
    MANIFEST.write_text(
        json.dumps(manifest, sort_keys=True, indent=1) + "\n", encoding="utf-8"
    )
    return manifest


def check() -> int:
    failures = []
    for family, n, finite in NEW_SPACES:
        path = target_path(family, n, finite)
        if not path.exists():
            failures.append(f"{path.name}: missing")
            continue
        actual = json.loads(path.read_text(encoding="utf-8"))
        expected = rule.build_space(family, n, finite=finite)
        if actual != expected:
            failures.append(f"{path.name}: differs from the rule")
    for name, alias in ALIASES.items():
        path = SPACES / name
        if not path.exists():
            failures.append(f"{name}: missing")
            continue
        aliases = json.loads(path.read_text(encoding="utf-8")).get("aliases", [])
        if alias not in aliases:
            failures.append(f"{name}: alias {alias} missing")

    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    documents = [
        json.loads(path.read_text(encoding="utf-8"))
        for path in sorted(SPACES.glob("*.json"))
    ]
    if manifest["counts"]["spaces"] != len(documents):
        failures.append("manifest: space count is stale")
    if manifest["counts"]["theories"] != sum(len(d["theories"]) for d in documents):
        failures.append("manifest: theory count is stale")
    for family in manifest["families"]:
        count = sum(1 for d in documents if d.get("family") == family["id"])
        if family["count"] != count:
            failures.append(f"manifest: {family['id']} count is stale")

    if failures:
        print("\n".join(failures))
        return 1
    print(f"projective corpus: {len(NEW_SPACES)} derived spaces match the rule")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true")
    parser.add_argument("--check", action="store_true")
    arguments = parser.parse_args()
    if arguments.write == arguments.check:
        parser.error("pass exactly one of --write or --check")

    if arguments.check:
        return check()

    for family, n, finite in NEW_SPACES:
        write_space(family, n, finite)
    write_aliases()
    manifest = write_manifest()
    print(
        f"wrote {len(NEW_SPACES)} spaces; "
        f"{manifest['counts']['spaces']} spaces, "
        f"{manifest['counts']['theories']} theory records, "
        f"{manifest['counts']['derived']} derived"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
