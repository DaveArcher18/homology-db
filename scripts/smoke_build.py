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
    "index.html": ["Homology Atlas", "212 spaces", "Examples"],
    "spaces/index.html": ["Search spaces", "Hyperbolic 3-manifolds"],
    "spaces/real-projective-space-2/index.html": [
        "Cohomology ring", "Cup products", "Ring generators", "Z/2",
    ],
    "spaces/real-projective-space-4/index.html": [
        "Cup products", "Basis classes", "x2³", "No human review yet",
        "Provenance &amp; checks",
    ],
    "spaces/complex-projective-space-2/index.html": [
        "Homotopy groups", "π₁ = 1", "known by theorem",
        "Provenance &amp; checks", "Status by degree",
    ],
    "theorems/index.html": [
        "Theorems the atlas cites", "Hurewicz theorem",
        "not independently checked", "Derived projective spaces",
    ],
    "spaces/real-projective-space-7/index.html": [
        "Derived", "Cup products", "Real projective spaces",
    ],
    "spaces/real-projective-space-infinity/index.html": [
        "Derived", "period 2", "Cup products",
    ],
    "query/index.html": [
        "Find spaces", "Torsion", "Group", "Steenrod", "Characteristic class", "Run query",
    ],
    "trust/index.html": [
        "Why can we trust the results?", "No human review yet",
        "How to check us", "periodic",
    ],
    "about/index.html": ["has moved", "Trust"],
}

# Clutter that moved into the disclosure must not still be on the default page.
ABSENT = {
    "spaces/complex-projective-space-2/index.html": [
        "Gabriel Ong’s homotopy record for this space",
        'class="small provenance-line"',
        "Sources, models &amp; provenance",
        "catalogue derived:projective",
        "derived by scripts/export_steenrod",
    ],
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
        for needle in ABSENT.get(relative, []):
            if needle in text:
                failures.append(f"{relative}: still contains removed {needle!r}")
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print(f"smoke: {len(CHECKS)} pages OK")
    return 0


if __name__ == "__main__":
    sys.exit(main())
