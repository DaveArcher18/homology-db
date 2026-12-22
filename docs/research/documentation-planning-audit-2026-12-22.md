# Documentation and planning sprawl audit

Date: 2026-12-22

Status: repository audit for Wayfinder ticket [#91](https://github.com/DaveArcher18/homology-db/issues/91) under map [#89](https://github.com/DaveArcher18/homology-db/issues/89). This note is an inventory and set of options; it changes no existing document.

Scope: root Markdown documentation, every Markdown and HTML file under `docs/`, and the research scripts and UI screenshots kept alongside them. Read on `mcp-project` at `1b84f92` in a throwaway worktree from `mcp-project` (branch `research/docs-collapse-audit`). Line counts are `wc -l`, sizes are bytes, and last-touch values are `git log -1` on that tree.

## Result

The repository has **704 lines of root documentation** and **15,474 Markdown lines (899,051 bytes) plus 1,243 HTML lines (217,359 bytes) under `docs/`** — 88 files, 23,988 lines and 2,227,563 bytes including the research Python helpers and the eight JPEG screenshots. The sprawl is not mainly duplicate content; it is:

1. **Stale indexes**: `docs/README.md` and the generated `docs/architecture/file-map.html` describe an earlier docs tree (five research notes, ADRs ending at 0009/0017, no wiki or MCP material). Root `README.md` still says `schema/v0.1.sql`, “13 unit tests”, and 198 computed spaces.
2. **Retained planning/design records that have no remaining callers**: `frontend-plan.md`, `ui-reconstruction.md`, `query-ui-mockups.html`, `query-ui-v2.html`, `data-audit-2026-11.md`, `homotopy-v1.1-schema-plan.md`, and the November reviews all describe decisions that have shipped or been superseded. None has an inbound reference in current code, tests, or workflows.
3. **Several homes for the MCP story**: the normative spec (`docs/architecture/mcp-server.md`, 2,262 lines), three research notes (`docs/research/mcp-*.md` and `math-db-mcp-servers.md`), eight closed-map wiki pages (`docs/agents/wiki/`), `WORKSTATE.md`, and `CHANGELOG.md`. These are different evidence types, not copies; the fix is clear status/linking, not merging them.
4. **Preservation obligations**: ADRs 0001–0018, the dated meeting notes, the research memos, the archived glossary, the wiki, and `docs/ui-reference/` are provenance or closed-map evidence. They should not be deleted.

## Inventory

“Inbound” means another tracked text file mentions the path, a unique basename, or (for ADRs) its number, found by repository-wide grep on `mcp-project`. Generic basenames (`README.md`, `index.md`) were checked by path only. A dash means no inbound reference was found.

### Root documentation

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `AGENTS.md` | 37 / 1,373 | Repo principles, start-here reading, record-check rule, agent links | 2026-12-17 `81ef582` | `WORKSTATE.md`, ADRs 0006/0011, `docs/agents/resume-protocol.md`, `docs/architecture/record-checks.md`, `docs/architecture/mcp-server.md`, `file-map.*`, skills |
| `GLOSSARY.md` | 248 / 10,330 | Canonical vocabulary | 2026-12-01 `5a739c8` | `AGENTS.md`, `CONTRIBUTING.md`, `docs/README.md`, `docs/agents/domain.md`, `docs/agents/resume-protocol.md`, `docs/architecture/copy-style.md`, `docs/architecture/mcp-server.md`, `file-map.*`, skills |
| `WORKSTATE.md` | 151 / 11,072 | Current state, decisions summary, closed maps, open work, next steps | 2026-12-21 `80d5197` | `AGENTS.md`, `CONTRIBUTING.md`, `docs/README.md`, `docs/agents/resume-protocol.md`, `docs/architecture/mcp-server.md`, `docs/agents/wiki/*`, `docs/research/*`, `file-map.*` |
| `README.md` | 92 / 3,797 | Public-facing product overview, how it works, run commands, provenance, layout | 2026-12-14 `3cfa725` | `docs/adr/0011`, `docs/architecture/data-audit-2026-11.md`, `docs/architecture/homotopy-v1.1-schema-plan.md`, `docs/architecture/mcp-server.md`, research notes, `file-map.*` |
| `CONTRIBUTING.md` | 54 / 1,982 | Contribution rules and required checks | 2026-12-21 `a7b7d86` | `WORKSTATE.md`, ADRs 0011/0017/0018, `docs/architecture/record-checks.md`, `file-map.*` |
| `CHANGELOG.md` | 106 / 9,408 | Release history v0.1 → v0.2-in-progress including MCP | 2026-12-21 `80d5197` | `docs/adr/0011`, `docs/architecture/mcp-server.md`, `docs/reviews/code-inventory-2026-11-26.md`, `file-map.*` |
| `SECURITY.md` | 16 / 856 | Security reporting policy | 2026-09-06 `a8a0ab4` | `file-map.*` only |

### `docs/` top level

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `docs/README.md` | 33 / 1,555 | Intended documentation map: decisions, evidence, working notes, historical | 2026-12-17 `2df815a` | No direct inbound link found |
| `docs/LICENSING.md` | 46 / 2,684 | Licence and third-party attribution policy | 2026-09-11 `940b5b7` | `README.md`, `CONTRIBUTING.md` |
| `docs/glossary-draft.md` | 458 / 24,890 | Draft glossary review from ticket #30: audit of old glossary, proposed terms, contested terms, renames | 2026-12-01 `5a739c8` | `docs/README.md`, `docs/archive/glossary-2026-11.md` |
| `docs/archive/glossary-2026-11.md` | 206 / 11,904 | Superseded 2026-09→2026-11 glossary, kept for provenance | 2026-12-01 `5a739c8` | `docs/glossary-draft.md` (and `docs/README.md` describes the archive) |

### `docs/adr/` — 18 files, 1,602 lines, 81,812 bytes

All are decision records; ADRs 0001–0005 are historical, 0006–0018 are live history. No ADR should be deleted or renumbered. Inbound references here are the main cross-references, excluding `docs/README.md`'s general ADR link.

| ADR | Lines / bytes | Date / commit | Inbound highlights |
| --- | --- | --- | --- |
| `0001-v0-0-1-model-boundary.md` | 53 / 3,104 | 2026-07-11 `a02da55` | — (history) |
| `0002-evidence-trits-for-homology-patterns.md` | 40 / 2,174 | 2026-07-11 `1575f87` | — (history) |
| `0003-project-current-from-admitted-claim-classes.md` | 31 / 1,625 | 2026-07-11 `fda475b` | — (history) |
| `0004-keep-stable-spectra-distinct.md` | 22 / 1,015 | 2026-08-06 `9d0ea20` | — (history) |
| `0005-external-engine-computation.md` | 85 / 5,834 | 2026-09-13 `f090db5` | `data-audit-2026-11.md` |
| `0006-static-next-with-d1-query-worker.md` | 96 / 5,694 | 2026-12-01 `5a739c8` | `WORKSTATE.md`, `frontend-plan.md`, `mcp-server.md`, `glossary-draft.md` |
| `0007-d1-is-the-canonical-store.md` | 51 / 2,317 | 2026-12-01 `5a739c8` | `WORKSTATE.md`, `computability-premises.md`, `frontend-plan.md`, `architecture-review-2026-11-26.md` |
| `0008-v0.1-relational-schema.md` | 226 / 11,273 | 2026-12-01 `5a739c8` | `WORKSTATE.md`, ADRs 0009/0010, `glossary-draft.md`, `2026-11-30-schema.html`, `computing-homology-and-steenrod.md` |
| `0009-steenrod-storage.md` | 189 / 9,178 | 2026-12-01 `5a739c8` | `CHANGELOG.md`, `WORKSTATE.md`, ADR 0008, `odd-primary-steenrod-audit.md`, `2026-11-30-schema.html`, `scripts/checks_v01.py`, `scripts/import_corpus.py` |
| `0010-derived-projective-spaces-and-periodic-coverage.md` | 130 / 5,982 | 2026-12-01 `5a739c8` | `CHANGELOG.md`, `WORKSTATE.md`, ADR 0011, `odd-primary-steenrod-audit.md` |
| `0011-culled-layout-line-budget-and-landing.md` | 102 / 4,782 | 2026-12-01 `5a739c8` | `CHANGELOG.md`, `WORKSTATE.md`, ADRs 0017/0018 |
| `0012-curated-theorem-registry.md` | 81 / 4,043 | 2026-12-14 `d9e786f` | `WORKSTATE.md` |
| `0013-feedback-store-api-and-widgets.md` | 162 / 7,286 | 2026-12-16 `f64b220` | ADRs 0014, `feedback.md`, `file-map.*` |
| `0014-click-to-check-disclosure.md` | 143 / 7,675 | 2026-12-16 `f64b220` | `CHANGELOG.md`, ADRs 0013/0015 |
| `0015-coverage-per-invariant-provenance-and-typesetting.md` | 107 / 5,404 | 2026-12-17 `4a6c49e` | `CHANGELOG.md` |
| `0016-record-checks-gate.md` | 54 / 2,994 | 2026-12-17 `81ef582` | `AGENTS.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `WORKSTATE.md`, ADRs 0017/0018, `record-checks.md`, `mcp-server.md`, `verification-homology-db.md` |
| `0017-raise-line-budget-to-15000.md` | 14 / 636 | 2026-12-17 `feec6c6` | `CONTRIBUTING.md`, `WORKSTATE.md`, ADR 0018, `mcp-server.md` |
| `0018-raise-line-budget-to-18000.md` | 16 / 796 | 2026-12-21 `a7b7d86` | `CONTRIBUTING.md`, `WORKSTATE.md`, `mcp-server.md` |

### `docs/architecture/` — 17 files, 7,276 lines, 390,229 bytes

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `architecture-explainer.html` | 225 / 13,522 | “How Homology DB works” explainer; still shows 198-space diagram and an old review scoreboard | 2026-12-01 `5a739c8` | `docs/README.md` |
| `computability-premises.md` | 122 / 5,858 | What computation the atlas assumes; grounds ADR 0009 | 2026-12-01 `5a739c8` | ADR 0009, `gpu-acceleration-2026-11.md` |
| `copy-style.md` | 142 / 8,298 | Accepted reader-facing copy and voice rules | 2026-12-17 `2df815a` | ADRs 0014/0015, `mcp-server.md`, `2026-12-16-gabriel.md` |
| `d1-write-budget.md` | 166 / 6,778 | D1 write-cost measurement and delta-only rule | 2026-12-14 `d9e786f` | `README.md`, `CONTRIBUTING.md`, `homotopy-v1.1-schema-plan.md`, `mcp-server.md`, `2026-11-30-architecture.html`, `scripts/d1_delta.py` |
| `data-audit-2026-11.md` | 1,182 / 68,200 | Audit of the old `dist/atlas.html` data representation; input to schema ADR | 2026-12-01 `5a739c8` | — |
| `feedback.md` | 105 / 5,367 | Feedback store, API, widgets, unified `usage_events` | 2026-12-21 `80d5197` | `mcp-server.md` |
| `file-map.html` | 56 / 31,151 | Generated file map HTML (CI-diff checked) | 2026-12-21 `7b061ce` | `.github/workflows/test.yml`, `docs/README.md`, ADR 0011, `mcp-server.md`, `scripts/file_map.py` |
| `file-map.json` | 701 / 22,622 | Hand-maintained file roles and generated area summaries | 2026-12-21 `56e2d80` | `file-map.html`, `scripts/file_map.py` |
| `frontend-plan.md` | 120 / 5,119 | Early Next.js/D1 frontend plan with open decisions and milestones | 2026-12-01 `5a739c8` | — |
| `homotopy-v1.1-schema-plan.md` | 733 / 38,749 | Planning memo for v0.2 homotopy schema/import; marked “plan, not applied” | 2026-12-06 `89bb9d9` | `verification-homology-db.md` |
| `mcp-server.md` | 2,262 / 105,906 | Normative MCP spec and implementation handoff; map #76 closure artifact | 2026-12-21 `80d5197` | `WORKSTATE.md`, `docs/agents/wiki/*`, `feedback.md`, `scripts/projection_validation.py` |
| `odd-primary-steenrod-audit.md` | 565 / 29,765 | Audit of odd-primary Steenrod content; correction note for producer | 2026-12-14 `3cfa725` | `WORKSTATE.md`, `2026-12-16-gabriel.md` |
| `query-ui-mockups.html` | 205 / 11,641 | Four query-form mockups | 2026-12-01 `5a739c8` | — |
| `query-ui-v2.html` | 117 / 5,018 | One-simple-form query UI mockup | 2026-12-01 `5a739c8` | — |
| `record-checks.md` | 92 / 7,810 | Authoritative list/scope of 23 record checks; enforced against `CHECK_NAMES` by tests | 2026-12-17 `81ef582` | `AGENTS.md`, `CONTRIBUTING.md`, `WORKSTATE.md`, `app/trust/page.tsx`, ADR 0016, `mcp-server.md`, `homology-db-checks/README.md`, `verification-homology-db.md`, `tests/test_record_checks.py` |
| `request-time-reads.md` | 353 / 18,378 | Measured request-time D1 page reads; open decision evidence | 2026-12-14 `3cfa725` | `WORKSTATE.md`, `mcp-server.md`, `mcp-worker-runtime.md` |
| `ui-reconstruction.md` | 130 / 6,047 | Record of porting the old atlas UI into Next; references `docs/ui-reference/` | 2026-12-01 `5a739c8` | `docs/ui-reference` path mentions it, no non-image doc links it |

### `docs/agents/` — 12 files, 471 lines, 42,777 bytes

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `domain.md` | 51 / 2,042 | How skills consume glossary and ADRs | 2026-12-01 `5a739c8` | `AGENTS.md`, skills |
| `issue-tracker.md` | 55 / 5,259 | GitHub issue, Wayfinder, and dependency conventions | 2026-12-01 `5a739c8` | `AGENTS.md`, skills |
| `resume-protocol.md` | 60 / 3,084 | Entry sequence, checkpoints, leases, completion protocol | 2026-12-01 `5a739c8` | `AGENTS.md` |
| `triage-labels.md` | 15 / 1,057 | Five Pocock triage labels | 2026-12-01 `5a739c8` | `AGENTS.md`, skills |
| `wiki/index.md` | 18 / 1,921 | Index of durable dated agent-wiki pages; conventions | 2026-12-21 `1b84f92` | `mcp-server.md` |
| `wiki/mcp-analytics-privacy.md` | 32 / 2,740 | MCP analytics schema, counting rules, privacy disclosure | 2026-12-21 `9966d06` | wiki pages, `mcp-server.md` |
| `wiki/mcp-map-decisions.md` | 52 / 9,019 | Map #76 settled scope, tool surface, resolver, response contract | 2026-12-21 `9966d06` | wiki pages, `mcp-server.md` |
| `wiki/mcp-omp-harness-blind-test.md` | 51 / 3,947 | Blind omp-harness mount recipe, results, limits | 2026-12-21 `9966d06` | wiki pages, `mcp-server.md` |
| `wiki/mcp-production-deployment.md` | 40 / 2,249 | 2026-12-21 production D1/feedback migration and Worker version | 2026-12-21 `80d5197` | `wiki/index.md` |
| `wiki/mcp-runtime-limits.md` | 35 / 4,458 | Stateless runtime, transport, 256 KiB cap, rate limits | 2026-12-21 `9966d06` | wiki pages, `mcp-server.md` |
| `wiki/mcp-shared-read-seam.md` | 29 / 2,463 | Domain seam, shared query logic, D1 projection | 2026-12-21 `9966d06` | wiki pages, `mcp-server.md` |
| `wiki/mcp-spec-handoff.md` | 33 / 4,538 | Map #76/#87 closure record, spec commit, flagged risks | 2026-12-21 `9966d06` | wiki pages |

### `docs/meetings/` — 11 files, 1,469 lines, 196,169 bytes

Dated meeting evidence; keep all. 2026-11-18 companions are linked from the agenda, not the README; 2026-12-16 has no inbound link.

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `README.md` | 18 / 658 | Meeting-note convention and partial meeting index | 2026-12-01 `5a739c8` | — |
| `2026-11-16-lmfdb-scope.md` | 38 / 3,547 | LMFDB scope and database-design takeaways | 2026-12-01 `5a739c8` | `meetings/README.md` |
| `2026-11-18-degree-coverage.md` | 112 / 4,363 | Degree representation vs coverage vs policy | 2026-12-01 `5a739c8` | `gabriel-agenda.md` |
| `2026-11-18-duplicate-ring-records.md` | 88 / 3,518 | Why the 2-torus has twelve records and seven rings | 2026-12-01 `5a739c8` | `gabriel-agenda.md` |
| `2026-11-18-gabriel-agenda.md` | 182 / 7,525 | Agenda and companion list for the 11-18 review | 2026-12-01 `5a739c8` | — |
| `2026-11-18-gabriel-notes.md` | 66 / 3,262 | Takeaway-only notes from 11-18 | 2026-12-01 `5a739c8` | — |
| `2026-11-18-language-sheet.md` | 99 / 4,522 | Draft vocabulary sheet shown at 11-18 | 2026-12-01 `5a739c8` | `gabriel-agenda.md` |
| `2026-11-30-architecture.html` | 328 / 134,615 | “What we built, and why” companion to 11-30 meeting | 2026-12-01 `5a739c8` | `2026-11-30-gabriel.md`, `2026-11-30-schema.html`, `meetings/README.md` |
| `2026-11-30-gabriel.md` | 154 / 8,473 | Schema review and next-steps takeaways | 2026-12-01 `5a739c8` | `odd-primary-steenrod-audit.md`, `meetings/README.md` |
| `2026-11-30-schema.html` | 312 / 21,412 | “The schema, one page” companion to 11-30 meeting | 2026-12-01 `5a739c8` | `2026-11-30-architecture.html`, `2026-11-30-gabriel.md`, `meetings/README.md` |
| `2026-12-16-gabriel.md` | 72 / 4,274 | Feedback, name, review/verification, copy-style takeaways | 2026-12-16 `cdfdad0` | — |

### `docs/research/` — 10 Markdown files plus 5 Python helpers, 6,585 lines, 410,614 bytes

Research notes are cited evidence for ADRs, meetings, and the MCP spec; none should be deleted just because a decision has landed.

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `cloudflare-d1-limits-v0.1.md` | 360 / 26,669 | 2026-11-17 primary-source D1 free-tier limits note | 2026-12-01 `5a739c8` | `2026-11-18-gabriel-notes.md` |
| `computing-homology-and-steenrod.md` | 898 / 47,760 | Reference note on homology/cohomology/Steenrod computation; feeds ADR 0009 | 2026-12-01 `5a739c8` | ADR 0009, `computability-premises.md`, `odd-primary-steenrod-audit.md`, `gpu-acceleration-2026-11.md` |
| `gabriel-cohomology-tables.md` | 977 / 54,033 | Inspection of upstream `cohomology-tables` output | 2026-12-01 `5a739c8` | ADR 0009, `odd-primary-steenrod-audit.md`, `2026-11-30-architecture.html`, `gpu-acceleration-2026-11.md` |
| `gpu-acceleration-2026-11.md` | 704 / 42,643 | Scoping note on GPU acceleration; decides nothing | 2026-12-01 `5a739c8` | — (references other notes) |
| `homology-db-checks/README.md` | 19 / 1,057 | Commands for the research record checks; points to authoritative `record-checks.md` | 2026-12-17 `81ef582` | `2026-12-16-gabriel.md` links the folder; `ring_checks.py` cites the port source |
| `homology-db-checks/*.py` (5 files: `forge.py`, `homotopy_checks.py`, `lens_check.py`, `ringcheck.py`, `run.py`) | 1,106 / 42,497 | Original pure-Python research check implementations, ported to `scripts/` | 2026-12-16 `cdfdad0` | `ring_checks.py` comment / `record-checks.md` provenance |
| `icerm-lmfdb-knowl-review.md` | 411 / 23,013 | 2026-07-12 product research on knowls, labels, trust, usability | 2026-07-12 `6c4e99c` | — |
| `math-db-mcp-servers.md` | 743 / 59,579 | Peer mathematical-database MCP server research (#79) | 2026-12-17 `9b40fe4` | `mcp-server.md`, `wiki/mcp-map-decisions.md` |
| `mcp-client-requirements.md` | 743 / 66,149 | ChatGPT/Claude remote MCP client requirements (#77) | 2026-12-17 `d3d68ed` | `mcp-server.md`, `wiki/mcp-map-decisions.md` |
| `mcp-worker-runtime.md` | 470 / 32,546 | MCP runtime and D1 read-budget research (#78) | 2026-12-17 `8df83c4` | `mcp-server.md`, `wiki/mcp-map-decisions.md`, `wiki/mcp-runtime-limits.md` |
| `verification-homology-db.md` | 154 / 14,668 | Original research memo on verifying data; banner points to implemented gate | 2026-12-17 `81ef582` | ADR 0016, `2026-12-16-gabriel.md` |

### `docs/reviews/` — 3 files, 378 lines, 18,895 bytes

| Path | Lines / bytes | Purpose | Last commit | Inbound |
| --- | --- | --- | --- | --- |
| `architecture-review-2026-11-26.md` | 164 / 7,139 | November code/architecture findings; includes resolved list | 2026-12-01 `5a739c8` | `architecture-explainer.html`, `2026-11-30-architecture.html` |
| `code-inventory-2026-11-26.md` | 136 / 8,026 | November code inventory and pruning record (607 files, old docs tree) | 2026-12-01 `5a739c8` | — |
| `reading-guide.md` | 78 / 3,730 | Reading order for the 3,362-line November codebase | 2026-12-01 `5a739c8` | — |

### `docs/ui-reference/` — 8 JPEG files, 1,046,034 bytes

Old atlas and new-site screenshots: `old-home.jpeg` (49,909), `old-spaces.jpeg` (92,555), `old-space-rp4.jpeg` (68,331), `old-glossary.jpeg` (247,810), `new-spaces.jpeg` (56,258), `new-space-rp4.jpeg` (88,895), `new-query.jpeg` (156,788), `trust-page.jpeg` (285,488). Seven were committed 2026-12-01 `5a739c8`; `trust-page.jpeg` on 2026-12-06 `1fb07e0`. They are referenced by `ui-reconstruction.md` and `docs/README.md`; keep.

## Duplication and overlap analysis

### MCP: spec vs research vs wiki vs WORKSTATE/CHANGELOG

- `docs/architecture/mcp-server.md` is **normative**: 13 tools, response grammar, runtime limits, analytics, verification plan, handoff and risks. It was committed on `spec/mcp-server` at `fc27de0` and is referenced from `WORKSTATE.md`, the wiki, `feedback.md`, and `scripts/projection_validation.py`.
- `docs/research/mcp-client-requirements.md`, `mcp-worker-runtime.md`, and `math-db-mcp-servers.md` are **primary evidence** for tickets #77–#79. The spec cites them; they contain the research detail, not the contract. Do not collapse them into the spec.
- `docs/agents/wiki/mcp-*.md` (eight files including index) is the **dated decision/closure record** for map #76, including deployment and harness evidence. The wiki convention explicitly requires dated claims and supersession notes rather than rewrites. The spec links the wiki index and the wiki records the spec commit; this is intentional cross-evidence, not duplication to merge.
- `WORKSTATE.md` and `CHANGELOG.md` are **derived summaries** of current state and release history. Their MCP paragraphs repeat the wiki/spec in short form. That is acceptable for orientation; the risk is drift. Any consolidation should keep those summaries short and link to the spec/wiki rather than copying details.
- `docs/architecture/feedback.md` overlaps ADR 0013 and `mcp-server.md` §6 on the unified analytics schema; it is the operational store guide and points to both. Keep, but avoid adding a third copy of the schema details.

### Planning and design records now superseded

- `frontend-plan.md` describes the initial 198-space Next.js/D1 build and still marks “what the build reads” as an open decision. ADRs 0006/0007 and the shipped site settled that. No inbound links; 120 lines.
- `ui-reconstruction.md` records the old-UI port and references `dist/atlas.html` and the screenshots. The port is implemented; it remains useful design provenance but is not a current plan. No document links to it. `dist/atlas.html` is still cited by the corpus as `catalogue_source` (manifest and 198 space records); do not delete `dist/atlas.html` on the strength of this old note.
- `query-ui-mockups.html` and `query-ui-v2.html` are two standalone mockup snapshots with no inbound references. They overlap each other (four form concepts vs one simple form) and the now-shipped query UI; both are historical design artifacts.
- `data-audit-2026-11.md` audits the 20 MB old `dist/atlas.html` and fed the schema decision; it has no inbound links today. High provenance value, low current readership.
- `homotopy-v1.1-schema-plan.md` explicitly says “plan, not applied” and describes schema/import steps since implemented by v0.2 (`schema/v0.2.sql`, ADR 0008/0012). Only `verification-homology-db.md` links to it.
- `reviews/*` are November snapshots of a smaller codebase. `reading-guide.md` is the most stale (references old file sizes and structure, no inbound links). `code-inventory-2026-11-26.md` lists directories that no longer exist; it is itself the record of that pruning. `architecture-review-2026-11-26.md` is cited by the architecture explainer and the 11-30 meeting page.

### Glossary and archive

- `GLOSSARY.md` (248 lines) is canonical.
- `docs/glossary-draft.md` (458 lines) is a draft review whose status header says “draft, not authority” and says the old glossary moves to `docs/archive/` on approval. That move happened, and the canonical glossary is much shorter than the draft; the draft still holds the full audit of the old glossary and contested-term decisions. It should be treated as historical provenance, not as a competing glossary.
- `docs/archive/glossary-2026-11.md` is explicitly marked superseded and points to both `GLOSSARY.md` and the draft. Keep as archive.

### Meetings vs canonical docs

- `2026-11-18` has five files around one meeting: agenda, notes, language sheet, degree-coverage, duplicate-ring-records. The agenda links three companions; the notes and language sheet overlap the glossary draft. These are dated primary evidence with different audiences; preserve them separately and make the README index complete.
- `2026-11-30-schema.html` and `2026-11-30-architecture.html` overlap ADRs 0008/0009, the architecture explainer, and the architecture review, but they are the meeting companions shown to Gabriel and record what was presented. Preserve.
- `2026-12-16-gabriel.md` is the source of the copy-style, verification, name, and announcement decisions; it links the two research inputs. Preserve.

### Stale indexes and claims

- `docs/README.md` says ADRs “0006–0009” (there are 18), “five notes that fed v0.1” in `research/` (there are ten Markdown files including the MCP notes and verification memo, plus the checks folder), omits `agents/wiki/`, `copy-style.md`, `feedback.md`, `record-checks.md`, `request-time-reads.md`, `odd-primary-steenrod-audit.md`, `mcp-server.md`, `homotopy-v1.1-schema-plan.md`, the query mockups and `reviews`' actual contents; `meetings/README.md` lists only the 11-16 and 11-30 meetings (missing all 11-18 files and 12-16). Its “Historical” paragraph describes `dist/atlas.html` as kept until descriptions and the old glossary page are reimplemented, whereas `WORKSTATE.md` says it is kept because the corpus records it as `catalogue_source`; the old glossary is already archived.
- `docs/architecture/file-map.json` area summaries (rendered into the CI-checked `file-map.html`) still say “Eleven decisions” for `docs/adr/` and “Five notes … plus the knowl review” for `docs/research/`; `file_map.py` only checks source-file coverage and regeneration diff, not whether these prose summaries are current.
- Root `README.md`: still shows `schema/v0.1.sql`, 13 unit tests, and 198 computed spaces in the provenance paragraph; the live atlas in the same file says 212 spaces and schema v0.2/MCP are in `WORKSTATE.md`. It is the public entry point and should be refreshed, not removed.
- `docs/architecture/architecture-explainer.html`: the diagram says 198 JSON + manifest and the review scoreboard contains November items; it is still linked from `docs/README.md` and should either be refreshed or explicitly marked as the November architecture explainer.

## Preservation constraints

Keep these for provenance, ADR history, or closed-map evidence:

- **All 18 ADRs**, including 0001–0005 history; ADR 0006–0018 are cited by code comments, tests, README/CONTRIBUTING, and later ADRs. Never renumber.
- **`docs/meetings/`** dated records and companion HTML: meeting evidence referenced by ADRs, `odd-primary-steenrod-audit.md`, and research memos.
- **`docs/research/`** notes and `homology-db-checks/` scripts/README: cited by ADRs, the MCP spec, the wiki, and scripts (`ring_checks.py` documents the port from `ringcheck.py`). `docs/research/verification-homology-db.md` is the original memo behind the implemented checks; `docs/research/homology-db-checks/README.md` is the research command record.
- **`docs/agents/wiki/`** pages: closed map #76 decisions, deployment evidence, blind-test recipe, and handoff record; `mcp-server.md` links the index.
- **`docs/architecture/mcp-server.md`** as the single normative MCP spec; do not rename or move it without updating `WORKSTATE.md`, wiki links, `feedback.md`, and the `scripts/projection_validation.py` comment.
- **`docs/architecture/record-checks.md`** stays at this exact path: `tests/test_record_checks.py` reads it and fails if its table and `CHECK_NAMES` drift; `app/trust/page.tsx` links to it on GitHub `main`; AGENTS/CONTRIBUTING/WORKSTATE require updating it with checks.
- **`docs/architecture/file-map.json` + `file-map.html`**: `scripts/file_map.py --check` and CI verify coverage and regenerated HTML diff; edits to the map must regenerate `file-map.html` with `python3 scripts/file_map.py --write`.
- **`docs/glossary-draft.md` and `docs/archive/glossary-2026-11.md`**: the audit trail for the vocabulary migration; archive them together or keep both.
- **`docs/ui-reference/`** screenshots and `dist/atlas.html`: referenced by the UI reconstruction record and corpus `catalogue_source`; do not delete as part of a docs collapse.
- **`WORKSTATE.md`, `AGENTS.md`, `GLOSSARY.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `README.md`, `SECURITY.md`**: root entry points; keep the paths and refresh stale claims in place.

## Candidate consolidation options

### Recommended option (low risk, preserves provenance)

1. **Keep canonical docs in place**: root seven, all ADRs, `mcp-server.md`, `record-checks.md`, `feedback.md`, `copy-style.md`, `d1-write-budget.md`, `computability-premises.md`, `request-time-reads.md`, `odd-primary-steenrod-audit.md`, `docs/agents/`, `docs/agents/wiki/`, research, meetings, wiki and UI reference.
2. **Archive superseded plans/designs** by moving them under `docs/archive/` with short “historical” headers, leaving provenance intact:
   - `frontend-plan.md` → `docs/archive/frontend-plan-2026-11.md`
   - `ui-reconstruction.md` → `docs/archive/ui-reconstruction-2026-11.md` (keep its relative links to screenshots or update them)
   - `query-ui-mockups.html`, `query-ui-v2.html` → `docs/archive/query-ui/` (or `docs/archive/query-ui-*.html`)
   - `data-audit-2026-11.md` → `docs/archive/data-audit-2026-11.md`
   - `homotopy-v1.1-schema-plan.md` → `docs/archive/homotopy-v1.1-schema-plan-2026-12.md`
   - `glossary-draft.md` → `docs/archive/glossary-draft-2026-11.md` (next to the existing archived glossary)
   - `reviews/reading-guide.md` → `docs/archive/reading-guide-2026-11.md`; keep the two dated reviews in `docs/reviews/` or move all three to `docs/archive/reviews-2026-11/` with historical headers.
   - Blast radius: no code/test paths; one reference in `verification-homology-db.md` to the homotopy plan (update it), `docs/README.md` links, and any external GitHub permalinks if they are considered durable. Zero inbound links for the rest. Update `file-map.json` area prose only if the directory summaries are refreshed.
3. **Fix navigation, not content**: rewrite `docs/README.md` as the current index (canonical vs evidence vs historical; correct counts; link `agents/wiki/`, meetings README, research notes, architecture additions); update `docs/meetings/README.md` to list every meeting file; update root `README.md` and `architecture-explainer.html` stale facts; refresh `file-map.json` area summaries and regenerate `file-map.html` (separate change from this audit).
4. **Add status banners instead of merging**: mark `glossary-draft.md`, archived plans, old reviews, and the technology explainer as historical/archived; add a one-line “normative vs evidence vs closure” note to `mcp-server.md`/`docs/agents/wiki/index.md` only if needed. Do not merge research notes, meeting notes, or wiki into the spec.

### Medium option (more aggressive cleanup, still provenance-safe)

- Move all superseded planning/design/review artifacts to a single `docs/archive/` and update every link; keep ADRs, research, meetings, wiki, and all canonical docs in place.
- Consolidate the glossary provenance: keep `docs/archive/glossary-2026-11.md` and move `glossary-draft.md` beside it under a single archive note that explains the sequence (old glossary → draft audit → current `GLOSSARY.md`); do not merge their text into one file unless the historical boundary is preserved.
- Remove duplicate MCP summaries from `WORKSTATE.md`/`CHANGELOG.md` only by shortening them to pointers to `mcp-server.md`/wiki; keep `WORKSTATE.md` as the state ledger because AGENTS/resume-protocol depend on it. Blast radius: prose-only, but high attention cost; no test path changes.

### Aggressive option (delete candidates — not recommended under map #89)

Only these have zero inbound references and describe retired working artifacts:

| Candidate | Rationale | Blast radius | Risk |
| --- | --- | --- | --- |
| `docs/reviews/reading-guide.md` | Reading order for a 3,362-line codebase that no longer exists; no inbound links | None | Loses a small onboarding snapshot; archive instead |
| `docs/architecture/query-ui-mockups.html`, `query-ui-v2.html` | Standalone UI mockups superseded by the shipped query UI; no inbound links | None | Loses visual design history; archive instead |
| `docs/architecture/frontend-plan.md`, `ui-reconstruction.md` | Plans/records from before v0.1 landed; no inbound doc links except screenshot mentions | `ui-reconstruction` links to UI screenshots; moving requires path fix | Loses design rationale; archive instead |
| `docs/architecture/data-audit-2026-11.md` | Old `dist/atlas.html` audit, no inbound links | None | Direct provenance input to ADR 0008; archive, do not delete |
| `docs/architecture/homotopy-v1.1-schema-plan.md` | “Plan, not applied” superseded by v0.2; one inbound link (`verification-homology-db.md`) | Update one link | Historical planning evidence; archive |

No deletion is recommended for ADRs, research notes, meeting notes, wiki pages, UI screenshots, `dist/atlas.html`, `record-checks.md`, `mcp-server.md`, `file-map.*`, `glossary-draft.md`, archived glossary, or any root entry point. If the owner explicitly waives design/planning provenance, the zero-inbound stale files above are the only defensible deletions; otherwise archive them.

### Option comparison

| Option | What moves | Provenance | Effort | Blast radius |
| --- | --- | --- | --- | --- |
| Recommended | Archive six/seven stale plans/design records; fix indexes and stale facts | Preserved | Low–medium | Docs links only; no code/tests; `verification` link + `file-map` prose |
| Medium | Same plus glossary consolidation and shortened MCP summaries | Preserved | Medium | Docs links plus `WORKSTATE`/`CHANGELOG` prose; avoid touching tested `record-checks.md` path |
| Aggressive | Delete zero-inbound stale docs | At risk | Low | No technical breakage, but violates “without losing provenance” unless explicitly approved |

## Next-step handoff for the grilling ticket

The clean split to put to the owner:

- **One normative doc per decision surface**: ADRs for decisions, `mcp-server.md` for the MCP contract, `record-checks.md` for the check table, `docs/architecture/copy-style.md` for copy, `GLOSSARY.md` for vocabulary, `WORKSTATE.md` for current state.
- **Evidence stays evidence**: research, meetings, wiki, reviews, research scripts, screenshots, `dist/atlas.html`.
- **Archive, do not delete, superseded plans**: frontend plan, UI reconstruction, query mockups, data audit, homotopy schema plan, glossary draft, reading guide.
- **Refresh the two indexes that are wrong today**: `docs/README.md`, `docs/meetings/README.md`, plus the generated `file-map.html` prose and root `README.md` facts; the file-map generator already provides the reproducible regeneration check once `file-map.json` areas are edited.

## Primary sources read

- `AGENTS.md`, `GLOSSARY.md`, `WORKSTATE.md`, `README.md`, `CONTRIBUTING.md`, `CHANGELOG.md`, `SECURITY.md` at `mcp-project` `1b84f92`.
- All files listed above under `docs/`; `git log -1 --format='%cs %h %s' -- <path>` and `wc -l/-c` on `mcp-project`.
- `docs/agents/resume-protocol.md`, `docs/agents/issue-tracker.md`, `docs/agents/wiki/index.md`.
- GitHub issues [#91](https://github.com/DaveArcher18/homology-db/issues/91) and [#89](https://github.com/DaveArcher18/homology-db/issues/89), read 2026-12-22.
- Inbound-reference checks: repository-wide `grep` over tracked Markdown, HTML, Python, TypeScript, JSON, YAML; `scripts/file_map.py` and `.github/workflows/test.yml` for enforced doc paths.
