# Change framework home and enforcement

Status: accepted. 2026-12-22.

## Context

The MCP work showed that strong deterministic gates were not enough: a
connection page with top-nav placement was added late without an explicit UI
decision, and planning/docs had grown well beyond the active material. The
team wants a living checklist that makes classification, outcomes, metrics,
performance, failure modes, rollback and UI implications explicit without
duplicating the repository's existing tests, record checks and provenance
rules.

## Decision

- The single canonical living checklist is
  [`docs/architecture/change-framework.md`](../architecture/change-framework.md).
  `AGENTS.md`, `CONTRIBUTING.md`, `docs/README.md`, `docs/agents/resume-protocol.md`,
  `WORKSTATE.md` and the PR template link to it without copying it.
- Every change picks a Quick, Standard or High-risk tier. Every PR states
  `Change tier`, `Story`, `Functionality`, `UI implications`, `Docs delta` and
  `Evidence`; Standard/High-risk add outcome, scope, data/provenance,
  performance/cost, metric/target, verification, failure modes and learning
  fields; High-risk adds rollback/monitoring and owner sign-off. A small CI
  check validates field presence and shape only; review judges content.
- Navigation/top-row changes and new pages always need owner approval before
  implementation. API output that feeds a page counts as UI implications.
- Documentation is deletion-first: keep only active contracts/plans, live or
  cited ADRs, cited evidence, required provenance and root entry points; delete
  stale plans and duplicates with git history as the archive. Every change
  records its `Docs delta`, and a hygiene audit runs at map close and before a
  production release.
- The framework is living. It has one revision log, no numbered copies; changes
  to it follow its own tiers. This ADR records adoption rationale; the living
  document records current rules.

## Consequences

- A PR whose change brief is missing required fields fails CI before review.
- Process overhead grows only with risk; Quick changes remain short.
- Traceability improves without creating another archive or duplicating rule
  sources. Old process guidance is corrected by revising the single document,
  not by adding parallel checklists.
