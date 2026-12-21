# Changelog

## v0.1 — 2026-11-30

- **Schema v0.1**: 15 tables and 3 views. A space is a homotopy type; groups are
  rank plus torsion; the chosen cohomology classes are rows; Steenrod operations
  are one row per computed image, with zero images stored.
- **Corpus**: 198 spaces projected from `cohomology-tables` (CC0-1.0), 1,386
  theory records, matched by facet hash or a reviewed name table.
- **Steenrod storage** (ADR 0009): a derived slot ledger, checked at import
  against the producer's own; three verification views.
- **Atlas site**: static Next.js export on Workers assets, rendered from the
  corpus, so browsing costs no database reads.
- **Query Worker**: one structured endpoint over D1, ten filters, same-group
  semantics.
- **Trust**: `meta.corpus_sha256`, `verify_v01.py`, and `/api/health` let anyone
  check that the database and the corpus are the same build.

## v0.1.1 — 2026-12-01

- **Space page**: one coefficient picker governs groups, ring, cup products,
  Steenrod operations and characteristic classes. The cup-product table is now a
  basis × basis square, unit included, with the sparse list above twelve
  classes. Steenrod and characteristic classes do not appear over theories where
  they are not defined.
- **Characteristic-class query**: a fourth condition block for Wu and
  Stiefel–Whitney classes, zero or non-zero, over `F_2`. Absence stays unknown,
  never zero. The empty result now reads “Nothing recorded satisfies every
  condition.”
- **Corpus**: 212 spaces and 1,484 theory records. Fourteen derived projective
  spaces — RP⁶…RP¹⁰, CP⁴…CP¹⁰, RP^∞ and CP^∞ — marked as derived, validated
  against the six computed projective records, and covered by ADR 0010. RP¹/CP¹
  are aliases on the spheres.
- **Periodic coverage**: RP^∞ and CP^∞ store a window (0–10, 0–20) and a
  `periodic` claim with period 2. Queries remain windowed; periodic-aware search
  is deferred.
- **D1**: a 12,670-write delta, applied in one batch. `scripts/d1_delta.py`
  estimates writes, caps the day, and records what was applied.
- **Tests**: 35 TypeScript, 32 Python, including the projective rule against the
  six computed records; the smoke test checks eight pages.

## v0.1.2 — 2026-12-06

- **Trust page** at `/trust/`: what the atlas is, then "Why can we trust the
  results?" — provenance, the difference between computed and derived, what a
  coverage claim licenses, what is absent, how to check the build, and the fact
  that no human review is recorded. `/about/` redirects; the nav says Trust.
- **Per-space provenance line**: computed, derived or catalogue-derived, with the
  engine or rule, the coverage, and the review status, generated from the corpus.
- **Per-computation provenance** (ADR 0011 follow-up): every theory and Steenrod
  record carries engine, algorithm id, model source, citation, date and version
  where recorded; the importer reads it instead of inferring `FpKernel`. A
  408-write D1 delta; corpus hash `4a4f3b33…`.

## v0.2 (in progress) — 2026-12-14

- **Schema**: `schema/v0.2.sql` (24 tables, 3 views); every v0.1 table verbatim, plus
  the homotopy tables and the theorem registry. The v0.1 core is frozen by a test.
- **Corpus**: 212 spaces, 198 homotopy records projected from `homotopy-v1.1`
  (pin `5c0da405…`), 2,985 degrees with their statuses; model facets dropped,
  facet hash kept.
- **Import**: one importer, `scripts/import_corpus.py`, with a second pass for
  carried-value sources; 553 source rows resolved.
- **D1**: additive DDL, then 10,688 writes; no v0.1 row changed; hash
  `28d46ca4…`; `verify_v01.py --remote` OK.
- **Follow-ups** (recorded below): the homotopy section and fifth query kind
  (#56), the transcribed π₁ groups (#58), and the curated theorems page (#59).

- **Homotopy page**: homotopy is the first invariant — π₁, theorem claims, and a
  per-component table of degree, status and group. “Not computed” and “not
  finitely generated” are never zero; statuses link to `/theorems/`.
- **Theorems page withdrawn**: the first version mirrored the producer's
  per-route prose (34 entries for 172 routes, with "Carry-over" as a theorem).
  A curated registry is #59.

- **π₁ layer**: 95 spaces carry a transcribed π₁ — 52 canonical groups, including
  the 54 `nfg` free products — each with a citation and marked `known_by_theorem`.
  Everything else stays gate-only, never zero.
- **Query**: the `h` condition now takes rank and torsion orders for degrees ≥ 2,
  mirroring the homology picker, and a named-group dropdown for π₁.

- **Space-page clarity**: the trust line and the cohomology provenance line are
  separate; coverage is scoped to homology/cohomology under “Invariants”.
  Homotopy degrees are subscripted (π₉); carried values name their source
  (Sphere S⁵) and the theorem expands with its statement and citation.

- **Curated theorems**: one hand-authored registry replaces the withdrawn page's
  34 prose-hashed entries. Eight entries in order — Hurewicz, covering maps with
  the contractible-cover corollary, product, fibration sequence, Duan–Liang,
  Hilton–Milnor, Bass, and the projective rule. Route-name and carry-over
  citation mapping lives in `theorems.json`; claims name their theorem, and
  theorem-backed statuses link to `/theorems/`. Only the projective rule is
  checked here; the rest are labelled as cited, not independently checked.
- **Space-page copy**: a theorem “covers” a range even where rows are missing;
  rows appear only where the record stores a value. Source names render as
  mathematics (S⁵), and π₁ says whether it comes from the gate or a transcription.

- **Click-to-check space pages**: values first, with one closed native **Provenance & checks** disclosure under the title holding the no-review line, origin and coverage, homotopy claims/statuses, Steenrod provenance, sources and raw record/check commands. The top trust line, homotopy status column, Steenrod provenance line, Sources section and raw footer move inside it; `space:sources` thumb slot retires (ADR 0014).

- **Coverage, provenance and typesetting rework**: space pages now show a visible coverage line under each of Homotopy, Homology, Cohomology and Steenrod operations; the homotopy table shows only known groups and names computed vs theorem-backed degrees in its coverage line; each invariant has its own closed **Provenance** disclosure with a trace chain, homotopy computation/algorithm link included; the page-level disclosure is gone and “No human review yet” is one small line under the title. Groups, rings, classes, steenrod images, query labels and theorems render as serif blackboard math (ℤ, ℚ, 𝔽ₚ, superscripts/subscripts) instead of ASCII monospace (ADR 0015).

- **Space context and construction citations**: each space page now shows the corpus summary and a visible **Construction and model** citation (model source or upstream catalogue fallback), with Unicode-typeset inline mathematics in summaries, citations, theorem statements and homotopy notes; smoke guards against raw TeX/ASCII math leaks across every rendered page.
- **Browse-group pages**: each browse group opens a dedicated static page (`/spaces/family/<id>/`) with a back link, family label and count, and its spaces list; space pages link **All spaces** and their family in the breadcrumb. Search stays on the Spaces index.
- **Feedback, analytics and copy**: separate `homology-db-feedback` D1 store and `FEEDBACK_DB` binding; `/api/feedback` (thumb upsert/delete and structured feedback with validation and honeypot) and `/api/usage` (`query_run`) endpoints; cookieless Cloudflare Web Analytics beacon; binary **Helpful / Not helpful** ghost thumbs on space-section, spaces-index, query, theorem, home and Trust slots with localStorage vote memory; `/feedback/` structured form with pre-filled page/space/section/corpus context; `/privacy/` note; `scripts/feedback_list.py` read-only triage CLI. Copy style applied across every reader-facing surface (query terminology, coverage/trust headings, math typesetting fixes, banned claims removed, global smoke check). Modern stylesheet pass; footer shows `davidmb2018 at gmail dot com` without a plain scrapeable address and attributes `cohomology-tables` without a repeated author name.
- **Record-level consistency gate**: ported the ring/homology/Steenrod, p = 5 lens linking-form and homotopy record checks to pure Python in `scripts/ring_checks.py` and `scripts/record_checks.py`, run on every import and in CI (ADR 0016). The runner has 23 named checks and 14,170 passing instances over the 198 computed spaces, with a small failure-path test; the Trust page describes the checks as consistency evidence, not recomputation or review.
- **MCP server**: stateless read-only `/mcp` on the existing Worker with 13 typed tools, structured schemas, statuses, coverage and provenance; shared domain seam over corpus and D1; derived D1 metadata/search projection; weighted rate limiting and safe aggregate analytics; unified `usage_events` with split feedback reporting; `/privacy/` MCP disclosure. Applied the projection and feedback migration and deployed 2026-12-21 as Worker version `30d6f911-5b2c-4b66-889e-e7d9c143f0ef`; direct production calls and the omp-harness path passed, with synthetic analytics rows cleaned.
