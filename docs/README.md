# Documentation

Current contracts, decisions and cited evidence. The repository state is in
[WORKSTATE.md](../WORKSTATE.md); the vocabulary is [GLOSSARY.md](../GLOSSARY.md);
every change uses the [change framework](architecture/change-framework.md).
Superseded plans and uncited notes are deleted; git history is the archive.

## Current architecture and contracts

 - [change-framework.md](architecture/change-framework.md) — canonical change
   tiers, brief, UI gate, verification ladder and docs hygiene; adoption rationale
   in [ADR 0019](adr/0019-change-framework.md).
- [future-plans.md](future-plans.md) — living research plan for Adams spectral
  sequence data, Bockstein and Ext spikes, and the exploratory Lean/Tau Ceti
  path.
- [product-stories.md](architecture/product-stories.md) — current reader and
  agent outcomes, entry points and observable results; space-page detail stays
  in ADR 0014.
- [mcp-server.md](architecture/mcp-server.md) — hosted `/mcp` contract, tools,
  response/coverage rules, limits, analytics and deployment boundaries.
- [record-checks.md](architecture/record-checks.md) — record consistency checks
  and the `CHECK_NAMES` table; code and tests enforce it.
- [feedback.md](architecture/feedback.md) — feedback and unified `usage_events`
  store, API and reporting.
- [d1-write-budget.md](architecture/d1-write-budget.md) — D1 write limits and
  delta guard.
- [copy-style.md](architecture/copy-style.md) — reader-facing copy rules.
- [computability-premises.md](architecture/computability-premises.md) — the
  computability boundary the data model assumes.
- [request-time-reads.md](architecture/request-time-reads.md) — open analysis of
  D1 page-read cost.
- [odd-primary-steenrod-audit.md](architecture/odd-primary-steenrod-audit.md) —
  active odd-primary `P` correction and conformance audit.
- [file-map.html](architecture/file-map.html) — generated source map
  ([JSON](architecture/file-map.json)); checked in CI.

## Decisions

[ADRs](adr/) record system-wide decisions that still govern the live system:

- `0006` static Next.js/D1 Worker, `0007` D1 canonical store, `0008` schema,
  `0009` Steenrod storage, `0010` derived projective coverage, `0011` layout and
  per-file budget scope, `0012` curated theorems, `0013` feedback store, `0014`
  click-to-check disclosure, `0015` per-invariant provenance and typesetting,
  `0016` record-checks gate, `0019` change framework, `0020` repeal of the
  total line budget.

## Evidence cited by current docs

- **MCP:** [`mcp-client-requirements.md`](research/mcp-client-requirements.md),
  [`mcp-worker-runtime.md`](research/mcp-worker-runtime.md),
  [`math-db-mcp-servers.md`](research/math-db-mcp-servers.md), and the dated wiki
  pages in [`agents/wiki/`](agents/wiki/index.md).
- **Data and mathematics:**
  [`computing-homology-and-steenrod.md`](research/computing-homology-and-steenrod.md),
  [`gabriel-cohomology-tables.md`](research/gabriel-cohomology-tables.md),
  [`spectral-sequence-inventory.md`](research/spectral-sequence-inventory.md),
  [`ext-rs-verification-and-proof-process.md`](research/ext-rs-verification-and-proof-process.md),
  [`verification-homology-db.md`](research/verification-homology-db.md), and the
  ported check scripts in
  [`research/homology-db-checks/`](research/homology-db-checks/README.md).
- **Meeting:** [`2026-11-30-gabriel.md`](meetings/2026-11-30-gabriel.md) (cited
  by the odd-primary audit).

## Agent operating docs

- [issue-tracker.md](agents/issue-tracker.md) — GitHub/Wayfinder conventions.
- [triage-labels.md](agents/triage-labels.md) — triage roles.
- [domain.md](agents/domain.md) — domain-doc structure.
 - [resume-protocol.md](agents/resume-protocol.md) — start/checkpoint protocol.
 - [wiki/index.md](agents/wiki/index.md) — persistent agent memory.
 - [verify-homology-atlas](../.agents/skills/verify-homology-atlas/SKILL.md) — static browser verification harness and feature map for site UI and copy changes.

## Provenance held outside this folder

`dist/atlas.html` at the repository root is the frozen previous-pipeline
rendering recorded by the corpus as `catalogue_source`; it is retained for
provenance.
