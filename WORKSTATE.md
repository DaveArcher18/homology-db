# Work state

_Last updated 2026-12-01._

## What this is

A read-only atlas of 212 spaces: homology, cohomology, cup-product rings,
Steenrod operations and characteristic classes, computed by Gabriel Ong's
`cohomology-tables` (CC0-1.0) and published as a static site with a D1-backed
query form. Fourteen spaces are derived projective spaces, marked as derived on
the page and in the corpus.

Live: <https://homology-db.homology-db.workers.dev>

## Current state

| | |
| --- | --- |
| Schema | v0.1, 15 tables and 3 views (`schema/v0.1.sql`); ADR 0008, 0009, 0010 |
| Corpus | 212 spaces, 1,484 theory records, 13 MB; 14 derived |
| D1 | 212 spaces, 2,544 computations, 9,088 Steenrod actions, 1,754 characteristic classes, 0 dangling; hash `4a4f3b33…` |
| Site | static export, 219 pages; `/trust/` live |
| Query | `/api/query`; torsion, group, Steenrod, characteristic class; AND only |
| Tests | `npm test` (35), `python3 -m unittest` (32), smoke (8 pages) |
| Write budget | 100,000 rows/day; the projective delta was 12,670 writes; `d1_delta.py` gates |
| Source budget | 500 lines per file, 10,000 total; 7,140 across 53 files; `npm run budget` |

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

[#41 wayfinder: the trust layer of the v0.1 atlas](https://github.com/DaveArcher18/homology-db/issues/41).
Destination: a live `/trust` page that explains origin, derivation, coverage and
how to check the site, and never claims a human review that has not happened.
Six decision tickets (#42–#47) and the delivery ticket (#38). The review contract
is fog pending Gabriel's Lean findings.

## Open work

| issue | what |
| --- | --- |
| — | homotopy-v1.1 upstream branch (Gabriel, 2026-12-06): 204 additive π₂–π₁₆ records, 198 matching spaces; plan at `docs/architecture/homotopy-v1.1-schema-plan.md`; eight questions for Gabriel |
| — | review contract — what "reviewed" means, whether Lean certificates count, who signs — fog in #41, awaiting Gabriel |
| — | report the corrected odd-primary `P` finding to Gabriel |
| — | periodic-aware search and a maximum stored degree (roughly 100) — deferred together |
| — | request-time D1 page reads — measured, not decided: median 186 rows read per page, ~27k pages/day at the read cap; `docs/architecture/request-time-reads.md` |
| #28 | filter set — unblocked and unscheduled; the four shipped conditions are the provisional set |

Closed with ADR 0010 and 0011: #25 (layout and landing) and #35 (periodic
subjects), and map #17 itself. The tree landed as PR #40 (squash `5a739c8`).

Cleanup, 2026-12-01: #12 and #13 (old family reviews), #27 (practitioner
research — dropped, not needed now), #29 (JS budget — no framework change
planned) and #36 (Z/Q rings — self-resolving, note in ADR 0008) are closed;
#28 is unblocked but unscheduled. PRs #15 and #7 are closed as superseded — both
patched files that no longer exist. The four spike worktrees and every
superseded local and remote branch are removed; `spike/session-1` remains as
history. CI now also runs on push to `main`.

## Next

1. Work through map #41: #42–#45 are closed; next are "Decide what 'check us'
   means for a reader without a checkout" (#46) and "Decide how the page
   states that no human review is recorded" (#47), in one round.
2. Decide whether the homotopy-v1.1 schema plan becomes the next map — it needs
   Gabriel's answers first, especially coverage beyond 16 and what π₁ is.
3. #28 stays unscheduled.
