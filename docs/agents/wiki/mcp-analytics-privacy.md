# MCP analytics and privacy

Owner decisions for agent-versus-human analytics in `FEEDBACK_DB`, recorded in [#86](https://github.com/DaveArcher18/homology-db/issues/86) on 2026-12-21 and checkpointed in `WORKSTATE.md` at commit `e834638` (2026-12-21). Related runtime logging rules are in [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md); the map context is in [MCP map decisions and handoff state](mcp-map-decisions.md).

## Schema and client family (2026-12-21)

From [#86](https://github.com/DaveArcher18/homology-db/issues/86):

- Rebuild `usage_events` as one unified table with columns `(id, channel, action, client_family, created_at)` where `channel IN ('mcp_agent','web_human')`. Migrate existing `usage_events` (`query_run`) rows to `channel='web_human'`, `action='query_run'`, `client_family=NULL`. Do not add a second parallel events schema.
- Store only the low-cardinality enum `claude`, `chatgpt`, `other`, `unknown` (or NULL for `web_human`), derived best-effort from self-reported client metadata. Never retain raw client names, IDs, IPs, query arguments, prompts, outputs, or persistent identifiers.

## Counting rules (2026-12-21)

- Record one MCP analytics row per `tools/call` that reaches tool dispatch, including tool-level errors; not for `initialize`, `tools/list`, rate-limit 429s, or log-only events.
- Web query runs continue to be recorded once through `/api/usage`; an MCP `query_spaces` call is not double-counted as a web query run.
- Human page views stay in Cloudflare Web Analytics and are not copied into `FEEDBACK_DB`.

## Reporting and disclosure (2026-12-21)

- `scripts/feedback_list.py` reports `== MCP tool calls ==` split by client family, tool, and day, separately from `== Query runs ==` for `web_human`.
- `/privacy/` is to state that the MCP endpoint records aggregate call counts only — channel, tool name, coarse self-reported client family, and timestamp — with no query arguments, prompts, outputs, IP addresses, or persistent identifiers, and that human page views remain with Cloudflare Web Analytics. Exact prose belongs in the handoff spec.

## Superseded

- Before this 2026-12-21 decision, `usage_events` held web query runs only and Cloudflare Web Analytics held human page views; the 2026-12-17 map [#76](https://github.com/DaveArcher18/homology-db/issues/76) settled the aggregate-events direction without fixing the schema. That earlier state is superseded by the unified-table decision above.

## Related

- [MCP spec and handoff state](mcp-spec-handoff.md)
- [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md)
- [MCP shared read seam and D1 projection](mcp-shared-read-seam.md)
- [MCP map decisions and handoff state](mcp-map-decisions.md)
