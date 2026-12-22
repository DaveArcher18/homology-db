# Work state

_Last updated 2026-12-22._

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
| Schema | v0.2, 24 tables and 3 views (`schema/v0.2.sql`); v0.1 tables verbatim; `schema/projection.sql` derived MCP projection applied remotely 2026-12-21; ADR 0008, 0009, 0010 |
| Corpus | 212 spaces, 1,484 theory records, 15.9 MB; 14 derived; 198 homotopy records |
| D1 | production canonical data and projection at `mcp-projection/1`: 212 spaces, 2,544 computations, 9,088 Steenrod actions, 1,754 characteristic classes, 3,074 homotopy degrees, 52 π₁ groups, 8 curated theorems, 0 dangling; hash `500171ca…`; projection 212 metadata / 272 aliases / 1,069 tags / 19 families / 6,853 derivations / 5,997 slots / 8 theorem metadata / 193 applications / 198 homotopy evidence / 23 trust checks; 31 incomplete rings recorded |
| Site | static export, 241 pages; `/spaces/family/<id>/` browse pages; `/trust/`, `/privacy/`, `/feedback/`; `/privacy/` MCP disclosure deployed 2026-12-21 |
| Query | `/api/query`; torsion, group, homology, Steenrod, characteristic class, homotopy; AND only; query runs counted through shared `lib/query.ts` |
| Feedback | separate D1 `homology-db-feedback` (`FEEDBACK_DB`, `schema/feedback.sql`); unified `usage_events` migrated 2026-12-21; `/api/feedback`, `/api/usage`; thumbs on all slots; `/feedback/` structured form; `/privacy/`; `scripts/feedback_list.py` splits query runs and MCP calls |
| MCP | `worker/mcp.ts`, `worker/mcp-tools.ts`, `worker/mcp-schemas.ts`, 13 typed read tools on stateless `/mcp`; domain seam with corpus/D1 adapters; deployed 2026-12-21 as version `30d6f911-5b2c-4b66-889e-e7d9c143f0ef`; verified via direct calls and omp harness |
| Tests | `npm test` (100), `python3 -m unittest` (82), smoke (19 pages, 6 banned words absent, raw math absent) |
| Write budget | 100,000 rows/day; the projective delta was 12,670 writes; MCP projection delta applied 2026-12-21 at 18,319 writes (plus D1-reported 3,114 DDL rows); `d1_delta.py` gates |
| Source budget | 500 lines per file, 18,000 total (ADR 0018); 16,902 across 114 files; `npm run budget` |

## Layout

`app/` pages · `lib/` corpus reader, formatters, product square · `worker/` query
API · `schema/` DDL · `corpus/cohomology-tables-v1/` import source ·
`scripts/` projection, derivation, importer, checks, delta guard, line budget ·
`tests/` · `docs/`. ADR 0011 ratifies this layout; the frontend spikes are
deleted.

## Decisions

- ADR 0019: adopt the living [change framework](docs/architecture/change-framework.md)
  as the single canonical checklist; PR brief fields are checked in CI.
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
  the 500-line and 18,000-line budget enforced by `scripts/line_budget.py`.
- A space page has one coefficient picker; the ring, product square, Steenrod
  and characteristic classes all follow it. Steenrod and characteristic classes
  do not appear over theories where they are not defined.
- The cup-product square is over the homogeneous basis, unit included, capped at
  twelve classes; headers carry the degree; the sparse list is the fallback.
- Browse groups are navigation metadata, not data. Each browse-group card opens
  its own family page (`/spaces/family/<id>/`) with a back link and family space
  list; a space page breadcrumb links both All spaces and its family page. Math is
  rendered as unicode at build time, not KaTeX.
- Space pages show the corpus summary and a visible **Construction and model**
  citation (model / model-and-homology / attaching-map roles; upstream model
  catalogue fallback for the four `derived_from_upstream` spaces with no
  citations). Summaries and inline mathematics are typeset as Unicode; smoke
  rejects raw TeX/ASCII math tokens across all rendered pages.
- Footer contact is shown obfuscated (`davidmb2018 at gmail dot com`) and the
  mailto is assembled client-side; the repeated author name is removed from
  reader-facing copy and attribution per request (historical meeting notes,
  research notes and corpus citation metadata retain provenance).
- D1 receives deltas only; `scripts/d1_delta.py` estimates writes and refuses to
  exceed the daily cap.
- MCP server (2026-12-21): stateless `/mcp` on the existing Worker with no Durable Object/KV/cache; 13 typed read tools over a shared domain seam with corpus and D1 adapters; derived D1 projection; unified `usage_events` analytics; `/privacy/` disclosure; owner accepted omp-harness evidence in place of paid connector runs.
- ADR 0016: record-level consistency checks are a pure-Python import and CI gate
  (`scripts/ring_checks.py`, `scripts/record_checks.py`; 23 named checks, 14,170
  passing instances over the 198 computed spaces; 14 derived projective spaces
  remain on the rule test). The Trust page presents them as consistency checks,
  not recomputation or review. Total line budget raised to 11,500 by ADR 0016,
  then to 15,000 by ADR 0017 and 18,000 by ADR 0018; corpus JSON, `out/` and the one dynamic space
  route stay outside the budget. The named
  checks and their scope/limits are documented in
  `docs/architecture/record-checks.md`; `CHECK_NAMES`, a unit test and the import
  gate keep that table in sync, and `AGENTS.md`/`CONTRIBUTING.md` state the
  update rule.

## Active map

Map [#89](https://github.com/DaveArcher18/homology-db/issues/89) — change
framework, MCP release, and docs collapse — is active. Decision tickets #93,
#94 and #95 are resolved. Current execution: #98 adopt and wire the change
framework on `work/change-framework`; next #99 collapse documentation, then
#96 apply the framework to the MCP release.

Map #76 closed 2026-12-21 with tickets #77–#87 resolved; the scratch connector
Worker was deleted. The decision-complete spec is
`docs/architecture/mcp-server.md`; the implementation is on
`impl/mcp-server` (from `spec/mcp-server`), with slices 1–6 committed. On
2026-12-21 the remote projection DDL and 18,319-write delta were applied,
`homology-db-feedback` migrated to unified `usage_events`, and the Worker
deployed as version `30d6f911-5b2c-4b66-889e-e7d9c143f0ef` at
`https://homology-db.homology-db.workers.dev/mcp`.

## Maps

Map [#76](https://github.com/DaveArcher18/homology-db/issues/76) — MCP server
for the atlas — is **closed** (2026-12-21). Tickets #77–#87: three research
tickets, two prototypes, four grilling decisions, two tasks; all resolved. The
spec `docs/architecture/mcp-server.md` records the settled contract: stateless
`/mcp` on `workers.dev` with no DO/session/OAuth/cache; 13 typed read tools
over a shared domain seam with corpus/D1 adapters; derived D1 projection;
unified `usage_events` analytics; `/privacy/` disclosure; 256 KiB response cap
retained with a 2-second soft target; omp-harness evidence accepted by the
owner in place of paid ChatGPT/Claude runs. Map
[#61](https://github.com/DaveArcher18/homology-db/issues/61) — human
feedback, usage signal, and copy — is **closed** (2026-12-17). Map
[#49](https://github.com/DaveArcher18/homology-db/issues/49) — homotopy
groups in the v0.2 schema — is **closed** (2026-12-14): all eleven tickets
#50–#60 resolved; the review contract and Lean remain fog with the
`cohomology-tables` maintainer.

## Open work

| issue | what |
| --- | --- |
| — | MCP follow-ups — production `/mcp` is live; measure real ChatGPT/Claude connectors when accounts are available, review remote `rows_read` over time, and open/merge the `impl/mcp-server` PR |
| — | the name — IHTDB (Invariants of Homotopy Types Database) proposed; a Latin alternative (Tabula Animae / Tabula Animarium) floated pending a Latin scholar; current wordmark stays until decided |
| — | review path — 2026-12-16: Lean is years away; near-term is record-level checks, property-based and mutation testing. Record-level checks are now the import/CI gate (ADR 0016, 23 named checks, 14,170 instances); next from the memo: per-record verdicts on pages/schema, property-based/mutation tests, and literature invariants for the 53 matched spaces |
| — | definitions — link definitions to Mathlib where available and Wikipedia, as a reference not a textbook |
| — | construction notes — space pages show the corpus summary and model citation; 22 summaries are family-level, 4 spaces (`n7-xs1`–`n10-xs1`) lack a summary/citation and use the upstream catalogue fallback; curated per-space mathematical construction notes (e.g. the exact spherical quotient for `cube_space`) are still to be supplied and cited |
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
history. CI now also runs on push to `main`. Cleanup, 2026-12-17: the remaining
ticket worktrees and branches (`map-sprint`, `ticket-66`, `ticket-68`,
`ticket-69`, `ticket-71`) were removed after confirming they were clean and
patch-equivalent or behind `main`.

## Next

1. ALGTOP-L announcement target mid-January; David writes it. Bring back the
   name decision, the corrected odd-primary numbers, coverage beyond 16 and the
   review/verification direction.
2. #28 stays unscheduled.
