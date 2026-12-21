# MCP runtime, transport, and abuse limits

Owner decisions and verification for how the MCP endpoint runs, recorded in [#81](https://github.com/DaveArcher18/homology-db/issues/81) on 2026-12-21. Context and tool surface are in [MCP map decisions and handoff state](mcp-map-decisions.md).

## Runtime and transport (resolved 2026-12-21)

From [#81](https://github.com/DaveArcher18/homology-db/issues/81):

- Host `https://homology-db.homology-db.workers.dev/mcp` on the existing Worker with stateless `createMcpHandler` and MCP SDK v2, default `legacy: "stateless"`, serving both the modern and legacy stateless lanes. No Durable Object, no protocol session state, no OAuth; reuse the existing `DB` and `FEEDBACK_DB` bindings.
- Keep `workers.dev`; no shared result cache in v0.1, no KV, no custom domain, and do not enable Workers Cache (it caches only GET/HEAD and would make static asset requests billable). Revisit only if measured traffic requires it. This corrected the earlier #78 suggestion of Cache API result caching, because functional Cache API operations are documented for custom domains/Pages Functions, not `workers.dev`.
- Observability: enable Workers Logs and log only tool, status, duration, and D1 `meta.rows_read`; never arguments, prompts, outputs, or IPs. Aggregate MCP analytics live in `FEEDBACK_DB` (see [MCP analytics and privacy](mcp-analytics-privacy.md)).
- Context measurements from `docs/research/mcp-worker-runtime.md` cited on [#81] (2026-12-20/21): 1,302 D1 rows read for the representative structured query and up to 3,437 for a full page against a 5M rows/day free read budget.

## Response guards and risks (2026-12-21)

- Owner chose the **256 KiB** maximum response size for now (not the previously proposed ~100,000-character cap). Every truncated response must carry explicit truncation/paging metadata.
- The **2-second** soft response-time target is accepted as a target to validate.
- Risk on record: Claude hosted surfaces document about 150,000 characters per tool result, so 256 KiB can exceed that limit; validation is part of [#83](https://github.com/DaveArcher18/homology-db/issues/83).
- Runtime envelope notes from the 2026-12-20 evidence comment on [#81]: Workers Free has 10 ms CPU per invocation, Workers HTTP has no hard wall-clock timeout, D1 SQL is capped at 30 seconds, and the measured 10.2 ms SQL duration is wall-time evidence rather than proof of exceeding 10 ms Worker CPU.

## Rate limiting: decision and verification

**Decision (2026-12-21, [#81](https://github.com/DaveArcher18/homology-db/issues/81)):** verify Rate Limiting binding availability in the owner account/scratch deployment before relying on it. If available, use weighted aggregate and per-IP keys with `429` + `Retry-After` and log rejects; if unavailable, launch without a hard limiter until measured abuse appears. No Durable Object limiter. Free-plan availability was unverified at decision time.

**Verification (2026-12-21, follow-up comment on [#81](https://github.com/DaveArcher18/homology-db/issues/81), recorded in `WORKSTATE.md` at commit `20bab9e`):** the Cloudflare account subscription API showed a Free Plan zone subscription. A temporary scratch Worker deployment added a `ratelimits` binding (`LIMITER`, limit 2 per 60 s) under the same scratch Worker name. Deployment succeeded, Wrangler reported the Rate Limit binding, and handler calls returned JSON without runtime errors. Three immediate calls with the same key all returned `success: true`. Because the binding is approximate, eventually consistent, and per-location, this confirms availability/configuration on the account, **not** strict enforcement. The scratch Worker was then restored to the connection prototype (version `4308d27f-9919-456b-a34d-88f162312e43`) and `/mcp` re-probed successfully; no Durable Object or new Worker resource remains.

**Closure (2026-12-21):** the scratch Worker `homology-db-mcp-connection-prototype` was deleted after map [#76](https://github.com/DaveArcher18/homology-db/issues/76) closed (remote HTTP 404; wrangler reports the Worker absent); see [MCP spec and handoff state](mcp-spec-handoff.md).

## Related

- [MCP spec and handoff state](mcp-spec-handoff.md)
- [MCP map decisions and handoff state](mcp-map-decisions.md)
- [MCP shared read seam and D1 projection](mcp-shared-read-seam.md)
- [MCP analytics and privacy](mcp-analytics-privacy.md)
- [MCP omp-harness blind test](mcp-omp-harness-blind-test.md)
