#!/usr/bin/env python3
"""Check that the static build actually contains the pages and values we expect.

Run after `npm run build`. It reads `out/` only, so it needs no database, no
network and no credentials. A page that renders but loses its content would
otherwise ship unnoticed.
"""

from __future__ import annotations

import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "out"

CHECKS = {
    "index.html": ["Homology Atlas", "198 spaces", "Examples"],
    "spaces/index.html": ["Search spaces", "Hyperbolic 3-manifolds"],
    "spaces/real-projective-space-2/index.html": [
        "Cohomology ring", "Z/2", "Sq<sup>1</sup>", "fpkernel",
    ],
    "spaces/real-projective-space-4/index.html": [
        "Bockstein only", "x2³", "Cup-product table",
    ],
    "query/index.html": ["Find spaces", "Torsion", "Group", "Steenrod", "Run query"],
    "about/index.html": ["Where the numbers come from"],
}


def main() -> int:
    failures: list[str] = []
    for relative, needles in CHECKS.items():
        page = OUT / relative
        if not page.exists():
            failures.append(f"{relative}: missing")
            continue
        text = page.read_text(encoding="utf-8")
        for needle in needles:
            if needle not in text:
                failures.append(f"{relative}: does not contain {needle!r}")
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print(f"smoke: {len(CHECKS)} pages OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
