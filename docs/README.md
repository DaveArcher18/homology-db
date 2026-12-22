# Documentation

Decisions first, then the evidence behind them. The current state of the project
is in [WORKSTATE.md](../WORKSTATE.md); the vocabulary is [GLOSSARY.md](../GLOSSARY.md).

## Decisions

- [Change framework](architecture/change-framework.md) — canonical checklist for every change; ADR 0019 records its adoption.
- [ADRs](adr/) — 0006 framework and hosting, 0007 canonical store, 0008 the schema,
  0009 Steenrod storage, 0019 change framework. 0001–0005 are history.
- [architecture/](architecture/) — computability premises, the D1 write budget, the
  data audit, the frontend plan, the UI reconstruction record, the
  [architecture explainer](architecture/architecture-explainer.html), and the
  generated [file map](architecture/file-map.html).

## Evidence

- [research/](research/) — five notes that fed v0.1: computing homology and Steenrod
  operations, the `cohomology-tables` record format, D1 limits, GPU acceleration, and knowls.
- [meetings/](meetings/) — dated notes from the collaborator meetings.
- [ui-reference/](ui-reference/) — screenshots of the old atlas and the new pages.

## Working notes

- [agents/](agents/) — issue tracking, triage labels, domain docs, resume protocol.
- [reviews/](reviews/) — the code inventory and pruning record.
- [glossary-draft.md](glossary-draft.md) — the audit that produced the glossary.
- [archive/](archive/) — the superseded glossary, kept for provenance.

## Historical

`dist/atlas.html` (at the repository root) is the frozen rendering of the previous
pipeline. It is kept until the last two things it alone preserves — the generated
per-space descriptions and the old glossary page — are reimplemented.
