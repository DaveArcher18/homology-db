#!/usr/bin/env python3
"""Check that the static build actually contains the pages and values we expect.

Run after `npm run build`. It reads `out/` only, so it needs no database, no
network and no credentials. A page that renders but loses its content would
otherwise ship unnoticed.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "out"

CHECKS = {
    "index.html": [
        "Homology Atlas", "212 spaces", "browse groups", "Examples",
        "static.cloudflareinsights.com/beacon.min.js",
        "ffacc4aa490a4384b82b56e03a20cb63",
        "Send feedback", "davidmb2018 at gmail dot com", "Privacy", "cohomology-tables",
        'href="/feedback/?intent=request"',
        "CC0-1.0", "code MIT", 'href="/connect/"', 'href="/query/"', "Query by invariants",
        'rel="canonical"', 'property="og:title"', 'name="twitter:card"', 'rel="icon"',
        "apple-touch-icon", "og-image.png",
    ],
    "feedback/index.html": [
        "Send feedback", "Correct a value or provenance", "Request a space or feature",
        "Offer to review or contribute", "General question", "Message",
        "Name (optional)", "Email (optional, for a reply)",
        "Submissions are stored separately from the canonical atlas",
        "what the atlas records", "Leave an email only if you want a reply",
    ],
    "spaces/index.html": ["Search spaces", "Hyperbolic 3-manifolds", "Browse groups"],
    "spaces/family/surface/index.html": ["Surfaces", "All spaces", "13 spaces"],
    "spaces/family/prism_polyhedral_3manifold/index.html": ["Prism and polyhedral 3-manifolds", "All spaces", "cube space", "11 spaces"],
    "spaces/connected-sum-l31-sum-l31/index.html": ["All spaces", "/spaces/family/connected_sum_3manifold/"],
    "spaces/polyhedral-cube-space/index.html": ["spherical 3-manifold", "spherical_3manifolds.txt: cube_space"],
    "spaces/real-projective-space-2/index.html": [
        "Cohomology ring", "Cup products", "Ring generators", "ℤ/2",
    ],
    "spaces/real-projective-space-4/index.html": [
        "Cup products", "Basis classes", "x<sub>2</sub>", "No human review yet", "Construction and model:",
        "Coverage:", "Provenance", 'href="/api/health"',
    ],
    "spaces/complex-projective-space-2/index.html": [
        "Homotopy groups", "π₁ = 1", "known by theorem",
        "Coverage:", "computed for π₂–π₈", "Provenance", "Status by degree",
    ],
    "theorems/index.html": [
        "Theorems the atlas cites", "Hurewicz theorem",
        "not independently checked", "Derived projective spaces",
        "theorem-spaces", "and 104 more", "and 48 more", 'id="covering-maps"',
    ],
    "spaces/complex-projective-space-9/index.html": [
        "Homotopy groups", "homotopy groups not recorded for this space",
        "No homotopy record is stored in this corpus; this is not a zero value",
        'href="/trust/#coverage"',
    ],
    "spaces/real-projective-space-7/index.html": [
        "projective-rule/1", "Cup products", "Real projective spaces",
        "Coverage:", "Provenance",
    ],
    "spaces/real-projective-space-infinity/index.html": [
        "projective-rule/1", "period 2", "Cup products", "Coverage:",
    ],
    "spaces/brieskorn-sphere-2-3-7/index.html": ["Σ(2,3,7)"], "spaces/point/index.html": ["Point"],
    "query/index.html": [
        "Find spaces", "Structured query", "Coefficient theory", "Torsion", "Group", "Steenrod",
        "Characteristic class", "Run query",
    ],
    "trust/index.html": ["Where the values come from", "What coverage means",
        "How to check the data", "No human review yet", "Record consistency checks", "periodic", "v0.2.sql"],
    "about/index.html": ["has moved", "Trust"],
    "404.html": [
        "Page not found", "Homology Atlas", 'href="/"', 'href="/spaces/"',
        'href="/query/"', 'href="/trust/"',
    ],
    "privacy/index.html": [
        "What the atlas records", "Web Analytics", "Feedback and thumbs",
        "MCP server", "aggregate call counts", "self-reported client family",
    ],
    "connect/index.html": [
        "Connect an agent to the atlas", "No account, API key or signup",
        "https://homology-db.homology-db.workers.dev/mcp", "No authentication",
        "Install in one prompt", "Copy prompt", "Copy endpoint",
        "resolve_subject", "read_groups", "search_spaces", "Try a question",
    ],
}

ASSETS = ("favicon.ico", "icon.svg", "apple-touch-icon.png", "og-image.png", "sitemap.xml")
SITEMAP_URLS = (
    "https://homology-db.homology-db.workers.dev/",
    "https://homology-db.homology-db.workers.dev/spaces/",
    "https://homology-db.homology-db.workers.dev/spaces/family/surface/",
    "https://homology-db.homology-db.workers.dev/spaces/torus-2/",
    "https://homology-db.homology-db.workers.dev/theorems/",
    "https://homology-db.homology-db.workers.dev/connect/",
    "https://homology-db.homology-db.workers.dev/privacy/",
)
# Clutter that moved into the disclosure must not still be on the default page.
ABSENT = {
    "index.html": [
        "Unknown, missing and not-computed states are never treated as zero.",
        "Data from Gabriel",
    ],
    "query/index.html": ["Structured search", "next dev"],
    "feedback/index.html": ["Corpus hash:", "Page: /feedback/"],
    "spaces/complex-projective-space-2/index.html": [
        "homotopy groups not recorded for this space",
        "Gabriel Ong’s homotopy record for this space",
        'class="small provenance-line"',
        "Sources, models &amp; provenance",
        "catalogue derived:projective",
        ">not computed</td>",
        "Provenance &amp; checks",
        'class="small muted invariants-note"',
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
    banned = ("verified", "reviewed", "trusted", "guaranteed", "error-free", "withheld")
    raw_math = re.compile(r"\\|[{}]|\$|\^|\bpi_\d|\bb_\d|\bZ/\d|\bF\d\b|\b(?:mathbb|mathrm)\b")
    forbidden = ("davidmb2018@gmail.com",)
    for page in sorted(OUT.rglob("*.html")):
        text = page.read_text(encoding="utf-8")
        if 'href="/api/health/"' in text:
            failures.append(f"{page.relative_to(OUT)}: links to page-style /api/health/")
        for word in banned:
            if re.search(rf"\b{re.escape(word)}\b", text, re.I):
                failures.append(f"{page.relative_to(OUT)}: contains banned {word!r}")
        for needle in forbidden:
            if needle in text:
                failures.append(f"{page.relative_to(OUT)}: contains {needle!r}")
        visible = re.sub(r"<[^>]+>", " ", re.sub(r"<(?:script|style|code|pre)\b.*?</(?:script|style|code|pre)>", " ", text, flags=re.S))
        if raw_math.search(visible):
            failures.append(f"{page.relative_to(OUT)}: raw math token {raw_math.search(visible).group(0)!r}")
    for relative in ASSETS:
        asset = OUT / relative
        if not asset.is_file() or asset.stat().st_size == 0:
            failures.append(f"asset missing or empty: {relative}")
    sitemap = OUT / "sitemap.xml"
    if sitemap.is_file():
        text = sitemap.read_text(encoding="utf-8")
        for url in SITEMAP_URLS:
            if f"<loc>{url}</loc>" not in text:
                failures.append(f"sitemap.xml: missing {url}")
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print(f"smoke: {len(CHECKS)} pages OK, {len(ASSETS)} assets/sitemap OK, {len(banned)} banned words absent, raw math absent")
    return 0


if __name__ == "__main__":
    sys.exit(main())
