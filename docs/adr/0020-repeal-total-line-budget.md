# Repeal the total line budget

Status: accepted. 2026-12-23. Repeals the total hand-written line cap set by
ADR 0011 and raised by ADR 0016 and ADR 0018.

## Decision

The total hand-written source line budget is repealed. No total line cap is
enforced by `scripts/line_budget.py`, in CI, or by `npm run budget`.

The per-file limit of **500 lines** and the scope from ADR 0011 remain unchanged:
`app/`, `lib/`, `worker/`, `scripts/`, `tests/` and `schema/`, counting `.ts`,
`.tsx`, `.py`, `.sql` and `.css`. The record-level checks gate and documentation
rule in ADR 0016 remain in force.

`scripts/line_budget.py` still prints the total line count across scoped files as
information, alongside the largest files with `--list`, but the total no longer
fails the check.

## Why

The total cap measured the size of the shared source tree rather than the quality
of any file, and it repeatedly blocked work that kept every file well under 500
lines: ADR 0016 raised it from 10,000 to 11,500 and ADR 0018 raised it to 18,000
within days of reaching its ceiling. A cap that requires a new ADR for each
legitimate slice adds process without protecting the property the 500-line rule
actually protects: readable, reviewable files.

## Consequences

- ADR 0018 is deleted; its sole decision was the raise to 18,000, which is
  superseded by this ADR.
- The total-budget portions of ADR 0011 and ADR 0016 are superseded by this
  ADR; their other decisions (layout, scope, per-file limit, record checks) stand.
- `CONTRIBUTING.md` no longer states a total line limit and cites this ADR.
- Raising the per-file limit still requires a new ADR, as ADR 0011 said.
