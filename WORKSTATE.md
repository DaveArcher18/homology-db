# Work state

_Last updated 2026-12-22._

## What this is

A read-only atlas of 212 spaces: homology, cohomology, cup-product rings,
Steenrod operations, characteristic classes and homotopy data over seven
coefficient theories, published as a static site with a D1-backed query form
and a public read-only MCP endpoint. Fourteen spaces are derived projective
spaces, marked derived on the page and in the corpus.

Live: <https://homology-db.homology-db.workers.dev> · MCP:
<https://homology-db.homology-db.workers.dev/mcp>

## Current state

| | |
| --- | --- |
| Schema | v0.2 canonical (`schema/v0.2.sql`) plus derived MCP projection (`schema/projection.sql`), both applied remotely; ADRs 0008, 0009, 0010, 0012 |
| Corpus | 212 spaces, 1,484 theory records, 198 homotopy records; 14 derived; hash `500171ca…` |
| D1 | production at `mcp-projection/1`; 31 incomplete rings; 19 families, 272 aliases, 1,069 tags, 6,853 derivations, 5,997 Steenrod slots, 8 theorem metadata, 193 applications, 198 homotopy evidence, 23 trust checks |
| Site | static export, current `/spaces/`, family pages, `/trust/`, `/privacy/`, `/feedback/`; `/privacy/` MCP disclosure live |
| Query | `/api/query`; shared condition-to-SQL (`lib/query.ts`); query runs counted through `/api/usage` |
| Feedback | `homology-db-feedback` (`FEEDBACK_DB`), unified `usage_events`; `/api/feedback`, `/api/usage`, `scripts/feedback_list.py` split reports |
| MCP | stateless `/mcp` (13 typed tools, shared domain seam, rate limits, aggregate analytics), deployed 2026-12-21 as Worker version `30d6f911-5b2c-4b66-889e-e7d9c143f0ef`; contract in [docs/architecture/mcp-server.md](docs/architecture/mcp-server.md) |
| Tests | `npm test` (100), Python `unittest` (82), smoke (19 pages), record checks (23 checks / 14,170 instances) |
| Budgets | 500 lines/file, 18,000 total (ADR 0018; currently ~17,142 across 116 source files); D1 write cap 100,000 rows/day, projection delta applied at 18,319 writes plus 3,114 DDL rows 2026-12-21 |
| Change process | [change framework](docs/architecture/change-framework.md) (ADR 0019) governs changes; UI/navigation requires owner approval before implementation |

## Active map

[Map #89 — change framework, MCP release, and docs collapse](https://github.com/DaveArcher18/homology-db/issues/89)
is active. Decisions #93, #94 and #95 are resolved. #98 is implemented in
[PR #101](https://github.com/DaveArcher18/homology-db/pull/101) (living change
framework, PR brief CI check); #99 is implemented in
[PR #102](https://github.com/DaveArcher18/homology-db/pull/102) (stacked on
#101: 38 stale files deleted, MCP contract condensed to 450 lines, docs link
and CI checks green). Next is #96 applying the framework to the MCP release
review, then #97/#100 to merge and verify `main`.

## Decisions

- ADR 0019: [change framework](docs/architecture/change-framework.md), PR brief
  CI check, and deletion-first documentation hygiene.
- ADR 0006 static Next.js on Workers with one query Worker; ADR 0007 D1 is the
  canonical store; ADR 0008 schema; ADR 0009 Steenrod storage; ADR 0010 derived
  projective coverage; ADR 0011 layout and budget scope; ADR 0012 curated
  theorems; ADR 0013 feedback store; ADR 0014 click-to-check disclosure; ADR
  0015 per-invariant provenance/typesetting; ADR 0016 record-checks gate; ADR
  0018 18,000-line budget.
- MCP contract and decisions live in
  [docs/architecture/mcp-server.md](docs/architecture/mcp-server.md) and
  [docs/agents/wiki/](docs/agents/wiki/index.md); do not duplicate them here.
- Space pages use one coefficient picker; cup-product squares cap at twelve
  classes with sparse fallback; math renders as Unicode at build time; browse
  groups are navigation metadata. Construction/model citations remain visible;
  contact is obfuscated. D1 receives deltas only (`scripts/d1_delta.py`).
- Closed maps #76 (MCP), #61 (feedback/usage) and #49 (homotopy) remain in the
  issue tracker; the scratch connector Worker and temporary preview branch are
  not production dependencies.

## Open work

| issue | what |
| --- | --- |
| — | MCP real-account verification — production `/mcp` passed direct calls and omp harness; real ChatGPT/Claude connector runs remain when accounts are available; watch `rows_read` over time |
| — | the name — IHTDB proposed; current wordmark stays until decided |
| — | review path — record-level checks are the import/CI gate; property-based/mutation tests and literature invariants remain follow-up work |
| — | definitions — link definitions to Mathlib/Wikipedia where available |
| — | construction notes — 22 summaries are family-level; four spaces use upstream fallback; curated per-space construction notes still to supply/cite |
| — | report the corrected odd-primary `P` finding to `cohomology-tables` ([audit](docs/architecture/odd-primary-steenrod-audit.md) §6) |
| — | periodic-aware search and a maximum stored degree — deferred together |
| — | request-time D1 page reads — measured, not decided ([note](docs/architecture/request-time-reads.md)) |
| #28 | structured filter set — unblocked, unscheduled |

## Next

1. Finish #99 documentation collapse and review PRs #101 and #88.
2. Apply #96 to the MCP release using the living checklist, then #97/#100.
3. ALGTOP-L announcement target mid-January; bring the name decision, corrected
   odd-primary numbers, coverage beyond 16 and review direction.
4. #28 stays unscheduled.
