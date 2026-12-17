# MCP runtime and D1 read budget for the existing Worker

Date: 2026-12-17

Status: primary-source research note; not a runtime decision, schema change or
implementation. Findings for Wayfinder issue #78 under map #76.

Question: given the existing Cloudflare Worker (`worker/index.ts`) and D1
canonical store, what is the lightest runtime shape for a remote MCP endpoint?
Compare a plain JSON-RPC/MCP handler with Agents SDK and Durable Object
approaches (state, sessions, protocol handling, free-tier limits, cost), cover
caching and rate limiting for a public unauthenticated read-only endpoint within
Workers Free, and price D1 rows-read for the MCP read patterns: space lookups,
text search and structured queries.

## Result

Use a **stateless MCP handler in the existing Worker**, as a new `/mcp` route in
the same `fetch()` entry point:

- `createMcpHandler` from the Agents SDK (`agents/mcp/server`) with an MCP SDK
  v2 `McpServer` factory from `@modelcontextprotocol/server`, plus `zod`.
- No new storage or session binding (no Durable Object, KV namespace, R2 bucket
  or OAuth server). Existing `DB` and `FEEDBACK_DB` bindings carry all data; the
  only binding addition is a `ratelimits` entry for abuse control.
- It creates a fresh MCP server per request and has no protocol session, which
  matches MCP protocol revision 2026-07-28 and still serves ordinary legacy
  Streamable HTTP clients through its default stateless compatibility lane.
- `McpAgent` / Durable Object sessions are deprecated, feature-frozen, and add
  cost and state without serving any v0.1 tool.
- Add one `ratelimits` binding for abuse control and enable Workers Logs
  (`observability`) for operations. Both are configuration changes, not new
  storage resources.
- Do **not** enable the new Workers Cache (`cache.enabled`) to cache MCP calls:
  it caches only `GET`/`HEAD`, while MCP is `POST`, and enabling it makes
  normally-free static asset requests billable. Use the programmatic Cache API
  with synthetic `GET` keys for tool-result caching instead.
- Keep MCP tools scoped by space, theory and aspect. The measured worst atlas
  page reads 3,437 D1 rows and its SQL alone took 10.2 ms; at Workers Free's
  5,000,000 rows/day and 10 ms CPU/invocation limits, default tools that return
  every block for the largest space are the first thing to break. Cache hot
  results and bound each response.

The rest of this note supports that recommendation and records what is measured,
what is inferred, and what remains unverified.

## 1. Current shape in the repository

The repository already runs one Worker with static assets and two D1 bindings
(`DB` canonical, `FEEDBACK_DB` feedback); `wrangler.jsonc` has no rate-limit,
cache, observability or Durable Object configuration, and compatibility date
`2026-11-25`. Source: `wrangler.jsonc`.

`grep`-level facts from the tree:

- `worker/index.ts` is the only Worker entry. It handles `/api/health`,
  `/api/query` (structured conditions, ANDed, max limit 200) and delegates
  `/api/feedback` and `/api/usage` to `worker/feedback.ts`. `/api/query` sets
  `Cache-Control: public, max-age=60`. Source: `worker/index.ts:170-214`.
- Static pages are built ahead of time and served from `./out` by Workers Static
  Assets. Source: `wrangler.jsonc:6-8`, `package.json:6-11`.
- `schema/v0.2.sql` has 24 tables and 3 views over 212 spaces: 13,706 `groups`
  rows, 491 `group_torsion`, 16,992 `cohomology_generators`, 9,088
  `steenrod_actions`, 1,754 `characteristic_classes`, 5,512 `coverage`, 3,074
  `homotopy_degrees`, 8 `theorems`, 2,544 `computations` and 626
  `space_citations`. Counts are from a local load of `corpus/` with
  `scripts/import_corpus.py` (corpus hash `500171ca…`), matching `WORKSTATE.md`.
- Every space-scoped table has a leading `space_id` primary-key prefix, and the
  existing read note measured request-time page reads from these prefixes.
  Source: `schema/v0.2.sql:82-110, 170-207, 252-312`, `docs/architecture/request-time-reads.md`.
- Parity gap for text search: D1 `spaces` has only `id`, `name`, `kind`
  (`schema/v0.2.sql:60-66`). `corpus/` currently carries 272 aliases (205 spaces
  with at least one), 19 families, 208 summaries and 1,069 tags. A live-store
  alias/family/summary search therefore needs new columns/tables or a derived
  search index on D1; the current schema cannot answer it. The site's search is
  browser-side over name, id and aliases for all 212 spaces
  (`app/spaces/spaces-index.tsx:17-25`), so name/id search is already parity,
  while alias and family search are not.
- `FEEDBACK_DB` has `feedback`, `thumbs` and `usage_events`, where
  `usage_events.event` is restricted to `query_run` and stores only event name
  and timestamp (`schema/feedback.sql:4-36`). MCP analytics events need a new
  table or schema change on the same database; `/privacy/` currently describes
  only Web Analytics, feedback/thumbs and `query_run` events
  (`app/privacy/page.tsx:18-49`).

## 2. Runtime options

The MCP standard's current revision, 2026-07-28, makes Streamable HTTP a
per-request POST protocol: every JSON-RPC request or notification is a new HTTP
POST to one endpoint, and the response is JSON or a request-scoped SSE stream.
This revision **removed the GET stream and protocol-level sessions**. Servers
must validate the `Origin` header; authorization is optional in the spec, though
the transport security section recommends authentication for all connections.
Sources: [MCP 2026-07-28 transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports),
[Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http),
[Authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization).

| Option | State and sessions | Protocol handling | Free-tier / cost shape | Fit here |
| --- | --- | --- | --- | --- |
| Hand-written JSON-RPC in `worker/index.ts` | None | You implement version negotiation, `Mcp-Method`/`Mcp-Name` validation, `Accept` and JSON/SSE response rules, `Origin` checks and legacy fallback | No extra dependency, binding or DO; smallest bundle; highest maintenance and interoperability risk | Works only if deliberately minimal; easy to drift from the spec |
| **`createMcpHandler` stateless** (`agents/mcp/server` + MCP SDK v2) | Fresh `McpServer` per request; no MCP session, no DO, no WebSocket | Handles Streamable HTTP, 2026-07-28 stateless requests and default `legacy: "stateless"` compatibility; validates browser `Origin` and Host; exposes tool schema helpers; default route `/mcp` | Runs on Workers Free as an ordinary Worker invocation: 100,000 requests/day and 10 ms CPU/invocation; no DO request or duration charge; adds npm dependencies to the Worker bundle | **Recommended**. Ordinary read-only tools need no session state |
| `McpAgent` / stateful DO | One Durable Object per session with durable SQLite/state; legacy sessions, pushed requests, standalone streams, replay | SDK v1 server protocol; `McpAgent` is deprecated and feature-frozen (no removal version announced) | Adds DO binding and migrations. Workers Free DO limits: 100,000 requests/day, 13,000 GB-s/day duration, SQLite backend only, 5 GB account storage; each DO session adds request/duration billing and state | Not for v0.1. Needed only for legacy sessionful features the read-only atlas does not expose |

Sources:

- `createMcpHandler` API, stateless lifecycle, Origin/Host validation, legacy
  lane limits, dependency list and default `/mcp` route:
  [MCP Server handler API](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/).
- Stateless model and migration from `McpAgent`, including the isolated
  `agents/mcp/server` bundle entry and deprecated status:
  [Agents SDK v0.20.0 changelog](https://developers.cloudflare.com/changelog/post/2026-07-27-agents-sdk-v0.20.0-mcp-sdk-v2/),
  [Migrate to MCP SDK v2](https://developers.cloudflare.com/agents/model-context-protocol/guides/migrate-to-mcp-sdk-v2/),
  [Transport](https://developers.cloudflare.com/agents/model-context-protocol/protocol/transport/).
- No-auth remote MCP setup and stateless handler entry:
  [Build a Remote MCP server](https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/).
- Agent SDK dependency versions are peer-coupled: the docs example installs
  `agents`, `@modelcontextprotocol/server` and `zod`, and the migration guide
  says to pin the exact MCP version required by the installed Agents release.
  [Handler API](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/),
  [Migrate to MCP SDK v2](https://developers.cloudflare.com/agents/model-context-protocol/guides/migrate-to-mcp-sdk-v2/).
- Durable Object Free limits and compute/storage billing:
  [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/),
  [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/).

### Client compatibility

Both target hosts accept an unauthenticated public remote MCP endpoint:

- ChatGPT custom MCP plugins support SSE and streaming HTTP, with
  authentication options including **No authentication** (and mixed OAuth/no
  auth). ChatGPT's developer-mode page and Responses API guide list the same
  transports; `readOnlyHint` is respected for read-only tools.
  Sources:
  [Add custom MCP server](https://platform.openai.com/docs/developer-mode),
  [MCP servers](https://platform.openai.com/docs/guides/tools-connectors-mcp).
- Claude custom connectors support remote MCP and a **No sign-in** method. They
  connect from Anthropic's cloud, so the endpoint must be publicly reachable on
  HTTPS port 443; Free users can add one custom connector.
  Source:
  [Get started with custom connectors using remote MCP](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp).

A real ChatGPT and Claude connection test belongs to the prototype ticket. The
handler's default `legacy: "stateless"` lane is important because current
clients may still use the older `initialize` handshake; the lane supports
ordinary tools, prompts and resources but not legacy sessions, pushed
server-to-client requests, GET streams or replay. No v0.1 tool needs those.
Sources: [Handler API](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/),
[Migrate to MCP SDK v2](https://developers.cloudflare.com/agents/model-context-protocol/guides/migrate-to-mcp-sdk-v2/).

## 3. Limits that bind within Workers Free

| Limit | Workers Free value | Relevance to MCP | Source |
| --- | --- | --- | --- |
| Worker requests | 100,000/day | Every MCP HTTP POST is a Worker invocation; static asset requests are free and unlimited unless Workers Caching is enabled | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) |
| Worker CPU | 10 ms/invocation | D1 operations, including query execution and result serialisation, run within Workers CPU/memory limits; heavy all-theory space responses can exceed the CPU ceiling | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [D1 limits FAQ](https://developers.cloudflare.com/d1/platform/limits/) |
| D1 rows read | 5,000,000/day | The main scaling budget for uncached tool calls; resets 00:00 UTC; exhausting it returns errors, not empty results | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) |
| D1 rows written | 100,000/day | Zero for canonical reads; shared with any MCP analytics rows in `FEEDBACK_DB` and other feedback writes | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) |
| D1 queries per Worker invocation | 50; a `db.batch()` counts as one | Batch a tool's independent reads; keep each tool to a small number of statements | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| D1 result / row / SQL limits | 50 MB result, 2 MB row, 100 columns, 100 bound parameters, 30 s SQL | Not close for single-space responses; cap returned rows and JSON payloads anyway | [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| D1 storage / databases | 5 GB total, 10 databases, 500 MB per database | Current corpus is about 12 MB, so not a constraint | [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) |
| Subrequests / simultaneous connections | 50/request, 6 simultaneous | Cache API calls share the subrequest quota; D1 concurrency is fine for one tool call | [Workers limits](https://developers.cloudflare.com/workers/platform/limits/) |

`rows_read` means rows **scanned**, not rows returned; row size and column count
do not change the charge. An index lets D1 jump to matching rows. Source:
[D1 pricing definitions](https://developers.cloudflare.com/d1/platform/pricing/).
At the 100,000-request/day Free cap, the average D1 budget is 50 scanned rows per
invocation if every invocation queries D1, so anything above ~50 rows per
uncached call trades against the request cap; caching repeated tool calls is
what keeps both budgets comfortable.

## 4. D1 read cost by MCP read pattern

Prior measurements in `docs/architecture/request-time-reads.md` were taken
against live D1 on 2026-12-03. Local table counts and query plans below were
measured on a local SQLite copy of the same corpus on 2026-12-17. Local
numbers are **inferred** D1 costs, not D1 `meta.rows_read` readings; the one
direct calibration point is the measured `/api/query` call, where D1 read 1,302
rows for a local scan model of 212 `spaces` rows + 979 HZ/cohomology `groups`
rows = 1,191 rows (about 9% D1 overhead).

### 4.1 Space lookups and single-space reads

- A primary-key point lookup, `SELECT ... FROM spaces WHERE id = ?`, is
  `SEARCH spaces USING INDEX ... (id=?)` and reads one row; the prior note
  measured 1 row for a one-row exact group lookup without torsion and 3 for one
  with two torsion rows. Source: `docs/architecture/request-time-reads.md:102-117`.
- Scoped blocks use leading `space_id` primary-key prefixes. For all 212
  spaces, group rows total 13,706 (median 56, p90 84, max 294 per space);
  `group_values` adds the 491 torsion rows in the correlated subquery (median
  58, max 294 total rows per space before per-statement overhead). A
  groups-only `read_homology` call is therefore around the same order as its
  returned rows (tens, not thousands), plus roughly one row of index overhead
  per range statement. Source: local SQLite counts; pattern confirmed by
  `docs/architecture/request-time-reads.md:195-220`.
- Worst-case single-space full payload is `random_2_complex:25`: 3,332
  `cohomology_generators` rows, 42 groups, 4 Steenrod actions, 7 rings; the
  prior note measured 3,437 rows read for a full page and **10.2 ms of SQL
  alone** (7.9 ms for the generator query), before JSON parsing and response
  rendering. Source: `docs/architecture/request-time-reads.md:203-225, 318-325`.
- Measured live D1 page costs: full page across all seven theories median
  **185.5** rows read (min 79, max 3,437, all 212 pages = 55,222 rows); one
  selected theory median **46** (max 511). Source:
  `docs/architecture/request-time-reads.md:231-250, 269-281`.
- At 5,000,000 rows/day: ~26,954 median full pages/day, ~1,455 worst-case full
  pages/day, ~108,696 single-theory median pages/day, or ~90.5 full-atlas
  passes/day. Source: arithmetic from the measured table in
  `docs/architecture/request-time-reads.md:269-281` (assumption: one call reads
  exactly that page-shaped payload).

Implication: make `read_homology` (and sibling tools) accept a theory/aspect
selection and default to compact groups/coverage rather than dumping all ring
generators for every theory. Caching hot space/theory responses removes the
repeated cost; a cached call reads zero D1 rows.

### 4.2 Text search

- Site parity today is a client-side substring match over 212 `SpaceSummary`
  records by `name`, `id` or `aliases` (`app/spaces/spaces-index.tsx:17-25`).
  D1 has no aliases column; only name/id are in `spaces`.
- A `WHERE name LIKE '%term%'` query on `spaces` has plan `SCAN spaces` and
  reads all **212** rows, regardless of how many match. At 5,000,000 rows/day
  that is ~23,584 uncached searches/day (inference from the local plan and D1
  pricing definition; leading-wildcard `LIKE` cannot use a normal index, per
  D1's index guide). Source:
  [Use indexes: leading wildcard](https://developers.cloudflare.com/d1/best-practices/use-indexes/).
- Adding aliases/families/summaries to D1 would add roughly 272 alias rows
  (plus 19 families and 212 summaries) for a full scan, still hundreds of rows,
  not thousands. A prefix or equality search on an indexed alias table would
  read close to matching rows only.
- D1 supports SQLite FTS5 (including trigram tokenizer; `unicode61` for whole
  tokens). FTS5 would help if search expands beyond names/aliases into prose or
  ring labels, but FTS indexes add rows written on load/update, virtual tables
  interact with D1 export, and exact FTS5 `rows_read` behaviour is not
  separately documented; measure before adopting it. For 212 spaces, a
  212-row scan plus cache is cheaper than an FTS5 subsystem unless search scope
  grows. Sources:
  [D1 SQL statements supported extensions](https://developers.cloudflare.com/d1/sql-api/sql-statements/),
  [Use indexes: FTS5 and short terms](https://developers.cloudflare.com/d1/best-practices/use-indexes/),
  [Changelog: export D1 databases with virtual tables](https://developers.cloudflare.com/changelog/post/2026-11-12-d1-export-virtual-tables/).
  The changelog says virtual-table exports require the `sqlite3_cli_only`
  compatibility mode and cannot be imported back; D1's older import/export
  page still carries a "not supported for virtual tables" limitation, so treat
  the current export state as an open verification item if FTS5 is adopted.
- Avoid implementing text search by `LIKE` scanning `rings` or other large
  tables: 1,484 ring rows hold 2.6 MB of `algebra` JSON (largest row 34,116
  bytes), so scanning them costs rows and, more importantly, Worker CPU for
  parsing. Source: local SQLite counts; row size limit context in
  `docs/architecture/request-time-reads.md:262-265`.

### 4.3 Structured queries

The existing `/api/query` SQL scans all 212 `spaces` rows and probes each
space's indexed slice once per condition, then uses temporary B-trees for
`DISTINCT` and `ORDER BY s.name, s.id`; `LIMIT` is applied after that ordering,
so it does not cap scanned rows. Source: `worker/index.ts:152-168` and local
`EXPLAIN QUERY PLAN` output.

Measured live D1 for one condition (`torsion,Z,cohomology,,2`, returning 98
spaces): **1,302 rows read**. Source:
`docs/architecture/request-time-reads.md:282-288`.

Local SQLite scan models for one condition each (inferred D1 estimates; add
roughly the observed D1 overhead):

| Condition | Result spaces | Index rows scanned model | Approx. rows read | 5M/day calls |
| --- | ---: | ---: | ---: | ---: |
| `torsion` HZ cohomology order 2 | 98 | 212 spaces + 979 groups | 1,191 local; **1,302 measured D1** | 3,840 (measured) |
| `group` Z cohomology degree 2 rank 1 torsion 2 | 4 | 212 + 208 groups | ~420 | ~11,900 |
| `steenrod` HF_2 Sq^2 nonzero | 24 | 212 + 235 actions | ~447 | ~11,200 |
| `characteristic` HF_2 w_2 nonzero | 22 | 212 + 188 classes | ~400 | ~12,500 |
| `homotopy` degree 2 zero | 112 | 212 + 3,074 homotopy degrees | ~3,286 | ~1,520 |

Why the homotopy query is the outlier: its lookup uses the
`homotopy_degrees(space_id, component_index, degree)` primary key with
`space_id = s.id AND degree = ?`; `component_index` sits between the two
columns, so the plan is `SEARCH ... (space_id=?)` and scans every homotopy
degree row for each space (3,074 total) before filtering on `degree`. A
covering index on `homotopy_degrees(space_id, degree)` would reduce that
condition to its matching degree rows, at the cost of index rows written on
imports. Source: `schema/v0.2.sql:425-435`, local `EXPLAIN QUERY PLAN`; index
cost rule in [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/).

Multiple conditions are separate `EXISTS` probes. SQLite may short-circuit some
probes when an earlier condition already fails, but the conservative cost is
additive in the table slices above. Cache by the canonical ordered condition
list and limit so repeated example queries do not hit D1. The existing
`/api/query` already replies with `Cache-Control: public, max-age=60`
(`worker/index.ts:203-206`); MCP caching needs an explicit application-level
lookup because MCP requests are POST (below).

## 5. Caching and rate limiting inside Workers Free

### Caching

MCP Streamable HTTP sends each request as a `POST`. The new Workers Cache
feature caches only `GET` and `HEAD`; `POST`, `PUT`, `PATCH` and `DELETE` always
invoke the Worker. Its documentation explicitly recommends hashing a POST body
into a synthetic URL and making an internal GET subrequest for non-idempotent
requests. Enabling Workers Cache also changes billing: once enabled, every
request to the Worker, including static asset requests and cache hits, is
billed at the standard request rate; cache hits do not consume CPU time.
Sources:
[Workers Cache](https://developers.cloudflare.com/workers/cache/),
[Workers Cache limitations](https://developers.cloudflare.com/workers/cache/limitations/),
[Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/).

That makes Workers Cache the wrong global switch for this site: it would turn
the currently free static atlas requests into billable requests and would still
not cache MCP POSTs.

The separate programmatic Cache API (`caches.default`, or `caches.open(name)`)
can cache results under a synthetic `GET` key constructed in the Worker:

- `cache.put()` requires a `GET` request key; a matched response is returned
  without origin traffic. No Cloudflare binding is needed.
- Cache contents are per data center and do not replicate globally; `cache.put`
  is not compatible with tiered caching and the Cache API does not collapse
  concurrent misses. Cache API calls count against the Workers cache/subrequest
  limit (50 calls/request on Free) and the 512 MB per-object limit.
- Use a canonical key of tool name + normalised arguments + a corpus/version
  marker (or a short TTL). Because the Cache API key is just the URL you
  choose, include `500171ca…`/`meta.corpus_sha256` or purge on reload; otherwise
  a changed corpus can be served stale after a D1-only import. TTL 60 s matches
  the existing `/api/query` policy.
- Cache only successful, deterministic read results. Never cache an error
  response or turn a D1 quota error into an empty result. Sources:
  [Cache API](https://developers.cloudflare.com/workers/runtime-apis/cache/),
  [Workers limits: Cache API limits](https://developers.cloudflare.com/workers/platform/limits/),
  [D1 pricing FAQ](https://developers.cloudflare.com/d1/platform/pricing/),
  `worker/index.ts:203-206`.

One open point: the Cache API docs say Workers on custom domains and Pages
Functions have functional cache operations and that previews do nothing; the
live site is on `*.workers.dev`, and the docs mention `.workers.dev` rules for
query-string cache keys but do not spell out a `workers.dev` availability
exception. Verify a Cache API put/match on the actual `workers.dev` deployment
in the prototype; if unavailable, Worker-local caching is not durable across
isolates and a KV namespace would be the fallback.

### Rate limiting

- **Worker Rate Limiting binding** is the zone-independent option for a
  `workers.dev` deployment. Configure a `ratelimits` entry in `wrangler.jsonc`
  with `name`, `namespace_id`, and `simple: { limit, period }`; `period` is
  only `10` or `60` seconds. In code, `env.LIMITER.limit({ key, delta })` is
  approximate, per Cloudflare location, eventually consistent, and supports a
  weighted `delta` (useful to charge search/query tools more than point reads).
  It is not visible in the dashboard; log 429s or emit an analytics event.
  Source:
  [Workers Rate Limiting](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
- With no authentication there is no stable user key. A per-IP key is the only
  request-derived key available, but the docs warn that IP keys share quotas
  behind proxies and mobile networks; a constant global key (for example one
  key for all `/mcp` work, possibly combined with an IP key) caps a location's
  aggregate spend. Two bindings with distinct `namespace_id`s can implement
  separate aggregate and per-IP caps. Keys are transient counters, not stored
  in `FEEDBACK_DB`.
- WAF rate limiting rules are zone-scoped; the Free plan includes one rule,
  counts by IP, and has a 10-second counting period. A `workers.dev` hostname
  has no zone rule surface, so the Worker binding is the practical Free option.
  Source:
  [Rate limiting rules availability](https://developers.cloudflare.com/waf/rate-limiting-rules/).
- A strict cross-location limiter needs a Durable Object counter; that is the
  documented recommendation for strict limits. It adds a DO binding and cost,
  so do not take it for v0.1 unless measured abuse requires it. Source:
  [Rate Limiting: Strict limits](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/).
- Official docs do not state whether the Rate Limiting binding is available on
  Workers Free or how it is billed; Cloudflare community answers say it is
  free/available on Free and has no separate charge, but that is not a
  first-party page. Verify on the target account during the prototype
  (see Unknowns).

## 6. New bindings, configuration and observability

| Change | New binding or config? | Why |
| --- | --- | --- |
| Add `/mcp` to the existing Worker with `createMcpHandler` | No new Cloudflare binding; add `agents`, `@modelcontextprotocol/server` and `zod` to `package.json`; route in `worker/index.ts` | Stateless per-request handler; reuses existing `DB`/`FEEDBACK_DB` bindings and static assets config |
| Result caching | No binding; Cache API is built into the Workers runtime | Application-level synthetic GET keys; do not enable Workers Cache globally |
| Abuse limiting | Yes: `ratelimits` entry in `wrangler.jsonc` (`namespace_id`, `simple.limit`, `simple.period`) | Per-location approximate limiter with optional weighted `delta`; no separate resource to create |
| MCP analytics | No new binding; add table(s) to `schema/feedback.sql` on existing `FEEDBACK_DB` | Aggregate channel (`mcp_agent` or `web_human`), tool/page action, client family and timestamp only; update `/privacy/` and write-budget accounting |
| Observability | Add `observability.enabled: true` (and optionally logs/traces settings) to `wrangler.jsonc` | Existing config has no observability block; logs are opt-in per docs for existing Workers |

Observability details:

- **D1 metrics require no binding.** Every `D1Result` carries
  `meta.rows_read`, `meta.rows_written`, `meta.duration` and related timings;
  D1 dashboard/GraphQL analytics (`d1AnalyticsAdaptiveGroups`,
  `d1QueriesAdaptiveGroups`) retain 31 days. Use `meta.rows_read` in logs or
  tests to watch MCP cost per tool. Source:
  [D1 metrics and analytics](https://developers.cloudflare.com/d1/observability/metrics-analytics/),
  [D1 return objects](https://developers.cloudflare.com/d1/worker-api/return-object/).
- **Workers Logs** capture invocation metadata, errors and custom structured
  `console.log` JSON. Enable via `observability` in Wrangler; logs have
  15–60 s ingestion latency, 7-day retention, 256 KB/request, and on Workers
  Free share 0.5 GB/day ingestion across observability products (pricing
  effective 2026-12-01). Invocation logs can include request headers (including
  client IP) and URLs; they do not include request/response bodies. Do not put
  MCP arguments, prompts, outputs or identifiers into log payloads, and use
  `redact_query_string` if needed. Sources:
  [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/),
  [Observability pricing](https://developers.cloudflare.com/observability/pricing/).
- **Rate-limit visibility** is not in the dashboard; emit a structured log or
  aggregate event on `limit().success === false` (and return HTTP 429 with
  `Retry-After`), as recommended by the Rate Limiting docs. Analytics Engine is
  supported on Free (100,000 data points/day) but the map's requirement is
  aggregate analytics in `FEEDBACK_DB`; adding a second analytics system is not
  needed. Source:
  [Workers Analytics Engine pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/).

## 7. Recommendation and open uncertainties

Decision-complete recommendation for map #76:

1. Expose `/mcp` on the existing Worker using `createMcpHandler` with an MCP SDK
   v2 `McpServer` factory, default `legacy: "stateless"`, no OAuth, and the
   default Origin/Host checks.
2. Keep tools typed and narrow (space, theory, aspect, condition list); batch
   independent D1 statements with `db.batch()` where useful; never expose SQL.
3. Cache deterministic tool responses with the Cache API under synthetic GET
   keys including corpus version (or 60 s TTL), not Workers Cache.
4. Add one Rate Limiting binding with weighted deltas and aggregate/per-IP keys;
   add 429 handling and structured logging.
5. Add `observability` config; log D1 `meta.rows_read` against tool names; add
   MCP aggregate events to `FEEDBACK_DB` and update `/privacy/`.
6. Add a `homotopy_degrees(space_id, degree)` index if the structured homotopy
   filter is exposed, and plan schema additions for aliases/families/summaries
   before claiming site-level text-search parity.

Remaining uncertainty and items to verify in the prototype:

- **Rate Limiting binding on Free**: official docs omit plan availability and
  pricing; community answers claim Free/no separate charge. Verify in the target
  account before relying on it as a hard quota (it is approximate and
  per-location regardless).
- **Cache API on `workers.dev`**: docs describe custom-domain/Pages cache
  operations and per-data-center cache; verify `put`/`match` on the actual
  deployment. If unavailable, KV requires a new binding (100,000 reads/day and
  1,000 writes/day on Free).
- **Exact D1 rows_read for candidate MCP SQL**: only the prior torsion query
  (1,302) is measured on live D1; local plan/count models for other conditions
  are estimates. Measure a small set with D1 `meta.rows_read` once a prototype
  route exists.
- **Client protocol lanes**: confirm ChatGPT and Claude actually connect over
  the handler's modern or legacy stateless lane without sessions, pushed
  requests or GET streams. The docs support plain tools; the map's prototype
  must prove the real connections.
- **Worst-case CPU**: the largest space's SQL alone was 10.2 ms in the prior
  note, equal to the entire Workers Free CPU budget before JSON parsing. Test
  the worst space through the actual MCP handler; keep default payloads small
  and cache them.
- **Dependency size/startup**: install the exact `@modelcontextprotocol/server`
  version required by the chosen `agents` release; measure Worker bundle size
  and startup time (`wrangler deploy --dry-run`) against the 64 MiB size and 1 s
  startup limits.
- **FTS5 billing**: D1 supports FTS5, but its exact `rows_read` accounting for
  `MATCH` queries and trigram indexes is not documented in the pages consulted.
  Not needed for 212-space name/id search.

## Method

Sources are Cloudflare's `developers.cloudflare.com` pages (D1 pricing, limits,
metrics, return objects, SQL statements, indexes; Workers pricing, limits, cache,
Cache API, rate limiting, observability; Agents SDK handler API, transport,
authorization, remote MCP guide, migration guide and changelog; Durable Objects
pricing/limits), the Model Context Protocol 2026-07-28 specification pages
(transports, Streamable HTTP, authorization), OpenAI ChatGPT custom MCP docs,
and Anthropic Claude custom connector docs, all read on 2026-12-17. Repo facts
were read from the research branch based on `main` commit `3b81d24`, with local
SQLite measurements from a throwaway database built by
`python3 scripts/import_corpus.py` from `corpus/` (not in the worktree).
