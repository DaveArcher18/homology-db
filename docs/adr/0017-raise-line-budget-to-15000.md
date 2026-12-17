# Raise the total line budget to 15,000

Status: accepted. 2026-12-17. Supersedes the 11,500-line total in ADR 0016; the
per-file 500-line limit and the scope in ADR 0011 are unchanged.

## Decision

The total hand-written source budget rises from 11,500 to **15,000 lines**.
Current usage is 10,759 lines across 83 files, leaving room for the active MCP
project work (map #76) without changing the per-file limit.

The record-check gate and documentation rule in ADR 0016 remain in force; the
budget still counts only `app/`, `lib/`, `worker/`, `scripts/`, `tests/`,
`schema/` and `.github/` source files, not corpus JSON, exported pages or docs.
