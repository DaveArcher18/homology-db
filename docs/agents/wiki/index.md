# Agent wiki index

Shared project wiki for durable, dated knowledge. Pages are a historical record: every claim is dated and cites the issue, commit, branch, or artifact it came from rather than copying the source.

## MCP map

- [MCP map decisions and handoff state](mcp-map-decisions.md) — Map #76's settled tool-surface, resolver, and response-contract decisions, the prototypes behind them, and the 2026-12-21 closure note.
- [MCP spec and handoff state](mcp-spec-handoff.md) — Closure record for map #76 and #87: spec branch/commit/path, verification checks, and flagged implementation risks and gaps.
- [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md) — Stateless `/mcp` runtime on the existing Worker, no cache or Durable Object, the 256 KiB owner decision, the 2-second target, and the approximate rate-limit verification.
- [MCP shared read seam and D1 projection](mcp-shared-read-seam.md) — Storage-agnostic domain read module with corpus and D1 adapters, shared condition-to-SQL querying, and the derived D1 metadata/search projection.
- [MCP analytics and privacy](mcp-analytics-privacy.md) — Unified `usage_events` schema, client-family enum, MCP-versus-web counting rules, the `feedback_list.py` split, and the `/privacy/` disclosure.
- [MCP omp-harness blind test](mcp-omp-harness-blind-test.md) — Recipe, observed results, and limits of the 2026-12-21 blind MCP mount against the scratch connection prototype.
- [MCP production deployment](mcp-production-deployment.md) — 2026-12-21 production D1 projection/feedback migration, Worker version, omp-harness path, remote rows_read measurements and WAF User-Agent finding.

## Conventions

- Cite sources (issue links, repo commits, branch artifacts) with dates; do not paste issue bodies or transcripts into pages.
- When something changes, add a new dated claim and mark the old one superseded instead of rewriting history.
