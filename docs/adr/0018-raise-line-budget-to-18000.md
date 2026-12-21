# Raise the total line budget to 18,000

Status: accepted. 2026-12-21. Supersedes the 15,000-line total in ADR 0017; the
per-file 500-line limit and the scope in ADR 0011 are unchanged.

## Decision

The total hand-written source budget rises from 15,000 to **18,000 lines**.
Usage was 14,894 lines across 104 files after the first three MCP
implementation slices (shared query extraction, derived projection and import
gates, shared domain module and adapters), leaving only 106 lines for the MCP
runtime and tools, analytics migration and reporting, and verification plan.

The record-check gate and documentation rule in ADR 0016 remain in force; the
budget still counts only `app/`, `lib/`, `worker/`, `scripts/`, `tests/` and
`schema/` source files, not corpus JSON, exported pages or docs.
