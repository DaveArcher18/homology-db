# Work state

_Last updated 2026-12-17._

## What this is

A read-only atlas of 212 spaces: homology, cohomology, cup-product rings,
Steenrod operations and characteristic classes, computed by
`cohomology-tables` (CC0-1.0) and published as a static site with a D1-backed
query form. Fourteen spaces are derived projective spaces, marked as derived on
the page and in the corpus.

Live: <https://homology-db.homology-db.workers.dev>

## Current state

| | |
| --- | --- |
| Schema | v0.2, 24 tables and 3 views (`schema/v0.2.sql`); v0.1 tables verbatim; ADR 0008, 0009, 0010 |
| Corpus | 212 spaces, 1,484 theory records, 15.9 MB; 14 derived; 198 homotopy records |
| D1 | 212 spaces, 2,544 computations, 9,088 Steenrod actions, 1,754 characteristic classes, 3,074 homotopy degrees, 52 π₁ groups, 8 curated theorems, 0 dangling; hash `500171ca…` |
| Site | static export, 222 pages; `/trust/`, `/privacy/`, `/feedback/` live; footer feedback/contact/Trust/Privacy/attribution |
| Query | `/api/query`; torsion, group, Steenrod, characteristic class; AND only; query runs counted |
| Feedback | separate D1 `homology-db-feedback` (`FEEDBACK_DB`, `schema/feedback.sql`); `/api/feedback`, `/api/usage`; thumbs on all slots; `/feedback/` structured form; `/privacy/`; `scripts/feedback_list.py` |
| Tests | `npm test` (50), `python3 -m unittest` (46), smoke (13 pages) |
| Write budget | 100,000 rows/day; the projective delta was 12,670 writes; `d1_delta.py` gates |
| Source budget | 500 lines per file, 10,000 total; 9,860 across 79 files; `npm run budget` |

## Layout

`app/` pages · `lib/` corpus reader, formatters, product square · `worker/` query
API · `schema/` DDL · `corpus/cohomology-tables-v1/` import source ·
`scripts/` projection, derivation, importer, checks, delta guard, line budget ·
`tests/` · `docs/`. ADR 0011 ratifies this layout; the frontend spikes are
deleted.

## Decisions

- ADR 0006: static Next.js on Workers with one query Worker.
- ADR 0007: D1 is the canonical store; `corpus/` is the import source.
- ADR 0008: the v0.1 relational schema.
- ADR 0009: Steenrod storage — class rows, derived ledger, one row per image.
- ADR 0010: derived projective spaces and periodic coverage — a marked rule,
  validated against the six computed projective records; a stored window plus a
  period claim, not periodic-aware queries.
- The trust page states where every value comes from, what is derived, what
  coverage licenses, how to check the build, and that no human review exists.
  Space pages carry one generated provenance line; nothing claims review.
- ADR 0011: the culled layout and the landing — a fresh `v0.1` branch from
  `main` with the final tree as one commit and one PR; the spikes deleted;
  `dist/atlas.html` kept because the corpus records it as `catalogue_source`;
  the 500-line and 10,000-line budget enforced by `scripts/line_budget.py`.
- A space page has one coefficient picker; the ring, product square, Steenrod
  and characteristic classes all follow it. Steenrod and characteristic classes
  do not appear over theories where they are not defined.
- The cup-product square is over the homogeneous basis, unit included, capped at
  twelve classes; headers carry the degree; the sparse list is the fallback.
- Families are browse metadata, not data. Math is rendered as unicode at build
  time, not KaTeX.
- D1 receives deltas only; `scripts/d1_delta.py` estimates writes and refuses to
  exceed the daily cap.

## Active map

[#61 wayfinder: human feedback, usage signal, and copy](https://github.com/DaveArcher18/homology-db/issues/61).
Destination: Cloudflare Web Analytics plus a query-run counter, section-level
thumbs and a structured feedback form with page context, and one consistent
human copy pass — live, verified, ready for the maintainer's ALGTOP-L email.
Execution is carried in the map. Closed 2026-12-17: #64 (Web Analytics site
token `ffacc4aa…`; maintainer dashboard), #65 (`homology-db-feedback` D1 and
`FEEDBACK_DB` binding, deploy `7f69664d`), #69 (`scripts/feedback_list.py`),
#70 (`/privacy/` live, footer-only). #62 closed with ADR 0013, #63 closed with
`docs/architecture/copy-style.md` and the 2026-12-16 collaborator meeting, #73/#74
closed with ADR 0014, #75 closed with ADR 0015 (coverage up front, per-invariant
provenance panels, not-computed homotopy rows hidden, blackboard serif math).
Also closed: #66 feedback/usage Worker endpoints; #67 analytics beacon and
query-run counter; #68 thumb controls and `/feedback/` structured form (deploy
`971eea78`, live thumbs/form verified into `FEEDBACK_DB`). In flight: #71 copy
apply; then #72 final end-to-end verification and map closure. Line budget
recovered to 9,860/10,000 by compacting `app/globals.css` (393 -> 136 lines),
`invariant-provenance.tsx`, `conditions.ts` and `homotopy.ts`.

## Maps

Map [#49](https://github.com/DaveArcher18/homology-db/issues/49) — homotopy
groups in the v0.2 schema — is **closed** (2026-12-14). All eleven tickets
#50–#60 resolved: the additive schema, one importer, the `/2` corpus, ledgered
D1 deltas, homotopy-first space pages, the `h` query condition, the transcribed
π₁ layer, and the curated theorem registry under ADR 0012. The v0.1 pages and
queries did not change. The review contract and Lean remain fog with the
`cohomology-tables` maintainer.

## Open work

| issue | what |
| --- | --- |
| — | the name — IHTDB (Invariants of Homotopy Types Database) proposed; a Latin alternative (Tabula Animae / Tabula Animarium) floated pending a Latin scholar; current wordmark stays until decided |
| — | review path — 2026-12-16: Lean is years away; near-term is record-level checks, property-based and mutation testing. The `cohomology-tables` maintainer's memo and check scripts are in `docs/research/verification-homology-db.md` and `docs/research/homology-db-checks/`; decide which become import gates / a map |
| — | definitions — link definitions to Mathlib where available and Wikipedia, as a reference not a textbook |
| — | π₁ display policy — from the meeting: say non-zero from H₁, otherwise silent; the known-values/completeness display is now in #75 |
| — | report the corrected odd-primary `P` finding to the `cohomology-tables` maintainer (`docs/architecture/odd-primary-steenrod-audit.md` §6) |
| — | periodic-aware search and a maximum stored degree (roughly 100) — deferred together |
| — | request-time D1 page reads — measured, not decided: median 186 rows read per page, ~27k pages/day at the read cap; `docs/architecture/request-time-reads.md` |
| #28 | filter set — unblocked and unscheduled; the four shipped conditions are the provisional set |

Closed with ADR 0010 and 0011: #25 (layout and landing) and #35 (periodic
subjects), and map #17 itself; the tree landed as PR #40 (squash `5a739c8`).
Map #49 closes with ADR 0012 over #50–#60.

Cleanup, 2026-12-01: #12 and #13 (old family reviews), #27 (practitioner
research — dropped, not needed now), #29 (JS budget — no framework change
planned) and #36 (Z/Q rings — self-resolving, note in ADR 0008) are closed;
#28 is unblocked but unscheduled. PRs #15 and #7 are closed as superseded — both
patched files that no longer exist. The four spike worktrees and every
superseded local and remote branch are removed; `spike/session-1` remains as
history. CI now also runs on push to `main`.

## Next

1. Finish #71 copy apply (in progress in worktree `homology-db-t71`), merge,
   update file map/tests, deploy.
2. Run #72 end-to-end verification, clean test rows from `FEEDBACK_DB`, update
   map/WORKSTATE/CHANGELOG, and close map #61.
3. ALGTOP-L announcement target mid-January; David writes it. Bring back the
   name decision, the corrected odd-primary numbers, coverage beyond 16 and the
   review/verification direction.
4. #28 stays unscheduled.
