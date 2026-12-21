# Work state

_Last updated 2026-12-21._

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
| Site | static export, 241 pages; modern styles; `/spaces/family/<id>/` browse pages; `/trust/`, `/privacy/`, `/feedback/` live; footer feedback, obfuscated contact, Trust/Privacy, attribution |
| Query | `/api/query`; torsion, group, Steenrod, characteristic class; AND only; query runs counted |
| Feedback | separate D1 `homology-db-feedback` (`FEEDBACK_DB`, `schema/feedback.sql`); `/api/feedback`, `/api/usage`; thumbs on all slots; `/feedback/` structured form; `/privacy/`; `scripts/feedback_list.py` |
| Tests | `npm test` (54), `python3 -m unittest` (52), smoke (19 pages, 6 banned words absent, raw math absent) |
| Write budget | 100,000 rows/day; the projective delta was 12,670 writes; `d1_delta.py` gates |
| Source budget | 500 lines per file, 15,000 total (ADR 0017); 10,759 across 83 files; `npm run budget` |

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
  the 500-line and 15,000-line budget enforced by `scripts/line_budget.py`.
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
- ADR 0016: record-level consistency checks are a pure-Python import and CI gate
  (`scripts/ring_checks.py`, `scripts/record_checks.py`; 23 named checks, 14,170
  passing instances over the 198 computed spaces; 14 derived projective spaces
  remain on the rule test). The Trust page presents them as consistency checks,
  not recomputation or review. Total line budget raised to 11,500 by ADR 0016,
  then to 15,000 by ADR 0017; corpus JSON, `out/` and the one dynamic space
  route stay outside the budget. The named
  checks and their scope/limits are documented in
  `docs/architecture/record-checks.md`; `CHECK_NAMES`, a unit test and the import
  gate keep that table in sync, and `AGENTS.md`/`CONTRIBUTING.md` state the
  update rule.

## Active map

No active map.

## Map history

### Map #76 — MCP server for the atlas (closed 2026-12-21)

Map [#76](https://github.com/DaveArcher18/homology-db/issues/76) was charted
2026-12-17 and closed 2026-12-21 with every child ticket #77–#87 resolved.
Destination: a decision-complete read-only spec plus a rough prototype proving
connections. Outcome: the spec is committed on branch `spec/mcp-server` at
`fc27de0` as `docs/architecture/mcp-server.md` (2,256 lines); it records the
13-tool contract, response grammar and worked examples, shared domain seam and
D1 projection, runtime/transport/rate limits and 256 KiB cap, analytics and
exact privacy copy, client compatibility/prototype evidence, verification plan,
and flagged implementation risks. Durable wiki knowledge is at
`docs/agents/wiki/` (initial commit `1e4d15b`; closure in
`mcp-spec-handoff.md`). Tickets #82 and #83 closed with owner acceptance of the
blind omp-harness evidence in place of real paid ChatGPT/Claude runs; scratch
Worker `homology-db-mcp-connection-prototype` was deleted (remote HTTP 404;
wrangler reports the Worker absent). Verification run by main:
`python3 scripts/line_budget.py` -> 10,759 lines across 83 files, largest
482/500; `python3 scripts/file_map.py --check` -> 100 files, all mapped;
`python3 scripts/smoke_build.py` -> 19 pages OK, 6 banned words absent, raw math
absent. Implementation beyond the prototype is handed off via the spec.

Recorded decisions from the map: research tickets #77–#79 and decision tickets
#80, #81, #84, #85 and #86 are resolved and indexed on the map: #81 records
stateless `/mcp` on `workers.dev`
with no Durable Object/session/OAuth or shared cache, a Rate Limiting binding
verified deployable on the account (approximate, eventually consistent),
Workers Logs plus aggregate `FEEDBACK_DB` analytics, and a 256 KiB
response cap retained with a 2-second soft target to validate; #84 records the
domain-shaped core plus aspect-specific typed reads (no four-tool parity),
stable-ID-first resolver policy, one D1/glossary response grammar with inline
status/coverage, explicit theory/variant and bounded degrees, paged queries and
structured output schemas; #85 records the storage-agnostic domain seam with
corpus/D1 adapters, shared condition-to-SQL querying and a derived D1
metadata/search projection; #86 records unified `usage_events` with
channel/action/client-family/timestamp, one row per MCP tool call, the
`feedback_list.py` split and the `/privacy/` update. The scratch connection
prototype (`https://homology-db-mcp-connection-prototype.homology-db.workers.dev/mcp`,
public, unauthenticated, one `read_homology` tool over production D1) was
deployed and later deleted; real paid ChatGPT/Claude runs were waived by the
owner in favor of the blind omp-harness evidence, and #82, #83 and #87 closed.
The map's settled scope, fog and out-of-scope line live on the issue.
Main and the three research branches are consolidated on `mcp-project`; their
local worktrees and superseded research branches are pruned. Map
[#61](https://github.com/DaveArcher18/homology-db/issues/61) — human feedback,
usage signal, and copy — closed 2026-12-17 with all tickets
#64–#72 resolved: Web Analytics token and beacon, `FEEDBACK_DB` D1 store and
Worker endpoints, query-run counter, thumbs on every agreed slot, `/feedback/`
form and `/privacy/` note, triage CLI, full copy pass, modern styles, footer
contact obfuscation and repeat-author-name removal (initial closure deploy
`1a52e8e6`). Final verification: 54 TS tests, 52 Python tests, build 241 pages, smoke 19
pages + 6 banned words absent + raw math absent, file map 100 files, line budget
10,759/15,000 (compaction pass recovered 255 lines; largest file 482/500),
canonical `verify_v01.py --remote` OK, `FEEDBACK_DB` test rows cleaned.
Record-level gate (ADR 0016): 23 named checks, 14,170 passing instances over the
198 computed spaces, 0 failures. Cloudflare Web Analytics dashboard page views
confirmed by maintainer. Live deploy `83683287-ed90-4f85-840e-e66f914c1c09` from
commit `3b68a9e`; CI run `50052231044` succeeded, including the record-checks
gate, compaction tests and build.

## Maps

Map [#76](https://github.com/DaveArcher18/homology-db/issues/76) — MCP server
for the atlas — is **closed** (2026-12-21). Tickets #77–#87: three
research tickets, two prototypes, four grilling decisions, two tasks, spec
handoff; all resolved. Map
[#61](https://github.com/DaveArcher18/homology-db/issues/61) — human
feedback, usage signal, and copy — is **closed** (2026-12-17). Map
[#49](https://github.com/DaveArcher18/homology-db/issues/49) — homotopy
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
