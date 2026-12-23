# Work state

_Last updated 2026-12-23._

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
| Site | static export, current `/spaces/`, family pages, `/trust/`, `/privacy/`, `/feedback/`; `/privacy/` MCP disclosure; home links `/query/`; query examples before editor cards; footer-linked prompt-first `/connect/` page live; branded 404 inside site layout; compact mobile header; search results precede browse groups; natural group ordering with filtering; section-specific thumb labels; metadata, icons, sitemap and social preview; explicit missing-homotopy state; expandable theorem lists; feedback purpose/context disclosure; Bockstein β label fixed; header Request a space opens `/feedback/?intent=request`. Latest production deploy 2026-12-23 as Worker version `a845bae2-2d6f-4d41-a669-a9b448fe1b2d` |
| Query | `/api/query`; shared condition-to-SQL (`lib/query.ts`); query runs counted through `/api/usage` |
| Feedback | `homology-db-feedback` (`FEEDBACK_DB`), unified `usage_events`; `/api/feedback`, `/api/usage`, `scripts/feedback_list.py` split reports |
| MCP | stateless `/mcp` (13 typed tools with titles, shared domain seam, rate limits, aggregate analytics), included in the latest production Worker; footer-linked `/connect/` page with expanded one-prompt local-agent install; `display_name` added to space references and tool instructions; contract in [docs/architecture/mcp-server.md](docs/architecture/mcp-server.md) |
| Verification | `.agents/skills/verify-homology-atlas/` — launch/doctor/stop helper and feature map for home, connect, query, spaces, rendered math |
| Tests | `npm test` (105), Python `unittest` (95), smoke (22 pages, 5 assets/sitemap), record checks (23 checks / 14,170 instances) |
| Budgets | 500 lines/file (ADR 0011, total cap repealed by ADR 0020; currently 17,884 across 127 files); D1 write cap 100,000 rows/day, projection delta applied at 18,319 writes plus 3,114 DDL rows 2026-12-21 |
| Change process | [change framework](docs/architecture/change-framework.md) (ADR 0019) governs changes; UI/navigation requires owner approval before implementation |

## Active map

No active map. [Map #89](https://github.com/DaveArcher18/homology-db/issues/89)
was closed 2026-12-22 with all tickets resolved: change framework adopted
(#101), docs collapse executed (#102), MCP UI/tool-title gaps closed (#103), and
PR #88 merged to `main` as `e49264e`. Follow-up PR #107 merged as `5d863ba`;
PR #118 merged as `1487cdd`; PRs #119 (`c2e6f9b`) and #120 (`9683481`)
completed the product-audit fixes for #111–#117. PR #121 (`c1c51cc`) fixed the
Bockstein `β` escaping and made rendered-math checks part of the verification
skill; PR #122 (`337e14d`) points the header Request a space link at the
feedback form with `intent=request`; PR #124 (`f67105e`) tightened importer
`torsion_order` parsing; PR #125 (`aad5641`) adds plain-Unicode `display_name`
to MCP space references. Production is verified at `/`, `/query/`, `/connect/`,
`/privacy/`, `/api/health`, `/mcp`, branded 404, metadata/assets,
missing-homotopy state, theorem disclosures, feedback context, request-intent
link, Bockstein panel, full rendered-math sweep, and 390 px mobile layout.

## Decisions

- ADR 0019: [change framework](docs/architecture/change-framework.md), PR brief
  CI check, and deletion-first documentation hygiene.
- ADR 0006 static Next.js on Workers with one query Worker; ADR 0007 D1 is the
  canonical store; ADR 0008 schema; ADR 0009 Steenrod storage; ADR 0010 derived
  projective coverage; ADR 0011 layout and per-file budget scope; ADR 0012
  curated theorems; ADR 0013 feedback store; ADR 0014 click-to-check
  disclosure; ADR 0015 per-invariant provenance/typesetting; ADR 0016
  record-checks gate; ADR 0020 repeal of the total line budget.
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
| — | MCP real-account verification — manual ChatGPT and Claude connectors worked against production (recorded on #82); production `/mcp` also passed direct calls and omp harness; watch `rows_read` over time |
| #104 | Anthropic Connectors Directory submission — paid Claude plan, listing copy/icon, Claude tool test and portal submission needed; public endpoint/tools/docs/privacy ready |
| #105 | OpenAI ChatGPT/Codex plugin directory submission — verified org/owner, domain challenge token, plugin ZIP, review cases and walkthrough needed; endpoint/tools/docs/privacy ready |
| — | the name — IHTDB proposed; current wordmark stays until decided |
| — | review path — record-level checks are the import/CI gate; property-based/mutation tests and literature invariants remain follow-up work |
| — | definitions — link definitions to Mathlib/Wikipedia where available |
| — | construction notes — 22 summaries are family-level; four spaces use upstream fallback; curated per-space construction notes still to supply/cite |
| — | report the corrected odd-primary `P` finding to `cohomology-tables` ([audit](docs/architecture/odd-primary-steenrod-audit.md) §6) |
| — | periodic-aware search and a maximum stored degree — deferred together |
| — | request-time D1 page reads — measured, not decided ([note](docs/architecture/request-time-reads.md)) |
| — | spectral sequence and Adams data — active research on branch `research/bockstein-ext-rs`; plan in [docs/future-plans.md](docs/future-plans.md); no D1 writes |

## Next

1. Prepare and submit marketplace listings when accounts/verification are
   available: #104 Anthropic Connectors Directory, #105 OpenAI plugin directory.
2. ALGTOP-L announcement target mid-January; bring the name decision, corrected
   odd-primary numbers, coverage beyond 16 and review direction.
3. Bockstein and `ext-rs` spikes plus corpus inventory on
   `research/bockstein-ext-rs`; decide storage and query shape only after the
   spike evidence is reviewed.
