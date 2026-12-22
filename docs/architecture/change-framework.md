# Change framework

Status: living · Revision 1 · 2026-12-22 · Owner: Dave

This is the single canonical checklist for a change. It sits on top of the
repository's existing gates; it does not replace tests, record checks,
provenance rules or review. If this document and another file disagree, this
document wins for change process; ADRs remain authoritative for architecture
decisions, Wayfinder maps for multi-session work, and `GLOSSARY.md` for terms.

## Choose the tier

Use the smallest tier that fits; if unsure, use the higher tier.

| Tier | Use when | Required |
| --- | --- | --- |
| **Quick** | Typos, docs-only wording, or a trivial change with no behavior change | Short brief and the relevant existing checks |
| **Standard** | Behavior, feature, copy, UI, refactor, or non-data infrastructure | Full brief, relevant checks, UI brief when UI implications apply |
| **High-risk** | Schema, D1/data, mathematical provenance, security or privacy, production deploy/rollback, a new user story, or multi-session uncertainty | Full brief plus an ADR and/or Wayfinder map when either applies, owner sign-off before production merge/deploy, and rollback/monitoring notes |

Navigation/top-row changes or new pages always need explicit owner approval
before implementation, regardless of tier. Every change declares `UI
implications`; `No` must state why, and API output that feeds a page counts as
`Yes`. If `Yes`, write a short UI brief before implementation covering the user
outcome, routes/pages, navigation placement, copy, states, responsive/themes,
accessibility, browser verification and screenshots.

## Write the change brief

Put these fields in the issue or PR body. `.github/PULL_REQUEST_TEMPLATE.md`
has the same fields, and CI checks their presence and shape. Values are prose,
not a substitute for review. Use `N/A` with a reason where a field does not
apply.

All tiers:

```text
Change tier: Quick | Standard | High-risk
Story: New user story | Existing story: <link> | Maintenance: <link or reason>
Functionality: New functionality | Adjustment | Bug fix | Refactor | Documentation | Data/provenance | Infrastructure/ops
UI implications: Yes — <brief/link> | No — <why> | N/A — <why>
Docs delta: <docs added/changed/deleted, or None>
Evidence: <commands/results, screenshots, or what could not run>
```

Standard and High-risk also fill:

```text
Outcome and acceptance: <user outcome and observable acceptance criteria>
Scope and non-goals: <what changes and what does not>
Data and provenance impact: <None, or sources, coefficients, degrees, conventions and missing-data status>
Performance/cost: <latency, rows read/written, response size, bundle/build or source-budget limits>
Metric/target: <metric or verifiable target, baseline, measurement method and review window; or why none applies>
Verification plan: <deterministic, integration/contract, scenario/agent-harness and production layers that apply>
Failure modes: <expected failures, fallback and graceful degradation>
Learning/experiment note: <hypothesis and what result would mean ship, iterate or kill; or N/A>
```

High-risk also fills:

```text
Rollback and monitoring: <how to observe and undo; owner and trigger>
Owner sign-off: <name/date, or Pending until the merge/deploy gate>
```

Do not invent adoption metrics. Use a metric with a baseline and review window
for uncertain or user-facing work; for deterministic changes, use contract or
operational targets or state why existing checks cover it. Use the experiment
log only when the outcome is genuinely uncertain, not for routine docs or
refactors.

## Verification ladder

Standard and High-risk changes name the applicable layers and record actual
results:

1. **Deterministic checks** — unit/type/schema tests, build, smoke and record
   checks.
2. **Integration and contract checks** — local D1, API/Worker flows, corpus–D1
   parity, import gates.
3. **Scenario and agent-harness checks** — scripted examples, omp MCP mount and
   tool calls where the change is agent-facing.
4. **Production probes and monitoring** — post-deploy calls, `rows_read`,
   latency, errors and analytics; a rollback trigger and observation window.

Do not require LLM evals for deterministic docs or site changes. Production-
affecting changes require a post-deploy probe and an observation/rollback note.

## Definition of Done

A change is done when every applicable line is true and non-applicable lines
say why:

- Acceptance criteria are met.
- Checks and evidence are recorded.
- The metric/target is measured, or `N/A` with a reason.
- UI is verified in a browser with screenshots when UI implications apply.
- Docs are updated, and the `Docs delta` is recorded.
- Production/data changes have rollback and observability noted.
- Learning/experiment notes are recorded when a hypothesis was tested.
- Owner sign-off is recorded before production merge/deploy or D1 changes.
- Superseded docs are deleted in the same change (see Documentation hygiene).

## Process fit

- **ADR** records a durable why/architecture decision.
- **Wayfinder map** routes multi-session or uncertain work into decision
  tickets; a change can point to its map/ticket.
- **Change brief** governs one change, normally in the PR.
- **`GLOSSARY.md`** fixes domain terms.
- `WORKSTATE.md` is the checkpoint, not a second checklist.

No sprints, story points or standups are required. Existing repo gates and
coherent small commits remain the default.

## Documentation hygiene

A document survives only if it is one of:

1. a current contract, runbook, instruction or entry point used by code, tests
   or users;
2. an active Wayfinder plan, spec or open decision;
3. an ADR that governs current production/schema/data behavior or is cited by
   a surviving active doc, code or test;
4. evidence (research, meeting, wiki, check script) cited by a surviving active
   doc, code or test; or
5. required provenance (for example `dist/atlas.html` as the corpus
   `catalogue_source`).

Everything else is deleted outright. Do not create `docs/archive/`; git
history is the recovery path. Keep one canonical doc per topic, keep docs
short, and link them from `docs/README.md` or active code/tests. A change that
replaces a plan or design deletes the superseded document in the same change
and records it in `Docs delta`. Run a documentation hygiene audit when a
Wayfinder map closes and before a production release.

## Maintaining this framework

This framework is living and is corrected over time. Its changes follow the
framework: typos/wording are Quick; rule clarifications are Standard; changing
mandatory gates, tiers or Definition of Done is High-risk with owner approval.
Record one file, never numbered copies; git history is the archive. Append a
row here for every substantive revision.

| Revision | Date | Change | Owner | Reason |
| --- | --- | --- | --- | --- |
| 1 | 2026-12-22 | Initial adoption | Dave | Map #89 decisions #93/#94; make change scope, UI, metrics, evidence and docs hygiene explicit |
