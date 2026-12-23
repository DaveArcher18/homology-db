# MCP server contract

Status: current production contract · revised 2026-12-22.

Hosted endpoint: `https://homology-db.homology-db.workers.dev/mcp` (Worker
version `30d6f911-5b2c-4b66-889e-e7d9c143f0ef`, deployed 2026-12-21). Public,
read-only, stateless Streamable HTTP; no auth, session, Durable Object, cache or
KV. The original decision spec was committed at `fc27de0`; durable decisions
and release evidence are in [`docs/agents/wiki/`](../agents/wiki/index.md) and
the research notes under `docs/research/`.

## 1. Scope and vocabulary

The server reads the live canonical store (`DB`) through a shared domain seam;
static pages stay build-time from `corpus/`. It provides data-level parity for
spaces, browse groups, text search, shipped structured query conditions, all
seven coefficient theories' groups, rings and cup products, Steenrod
operations, characteristic classes, homotopy groups and π₁, coverage,
citations/provenance, curated theorems and trust checks.

Terms follow `GLOSSARY.md`: a **space** is a homotopy type with canonical `id`
(for example `torus:2`), route `slug` (`torus-2`) and aliases; a **group** is
`rank` plus ordered `torsion`; **theory** is one of `HZ`, `HQ`, `HF_2`, `HF_3`,
`HF_5`, `HF_7`, `HF_11`; **variant** is `homology` or `cohomology`; **aspect**
is `groups`, `ring` or `steenrod_module`. **Coverage** is a range claim, never a
percentage. Missing is never zero; not recorded, not computed and unknown are
distinct. Computed and derived are not reviewed; the trust statement is
**"No human review yet"**.

Out of scope: MCP writes (feedback, thumbs, corrections), OAuth/API
keys/accounts, stdio/offline bundles, filter expansion, periodic-aware queries
(except the narrow `read_groups` derivation), page rendering, corpus changes,
source IDs and generic SQL.

## 2. Binding principles

- Missing is never zero: every mathematical read carries `status` and
  `coverage` (or explicit `coverage: null`); only coverage licenses
  `known_zero_by_coverage` or a periodic derivation.
- One domain vocabulary: D1/glossary shapes, not raw table tuples.
- Provenance is on demand through `expand_evidence`, never fabricated.
- The canonical store stays canonical; no KV/snapshot; Node/Next/TeX stay out
  of the Worker.
- Degrees are bounded to at most 20 per call; lists default 50, max 200;
  truncation is explicit; serialized `structuredContent` is capped at 256 KiB.
- MCP is read-only. The only MCP write is one aggregate `usage_events` row in
  `FEEDBACK_DB`; no prompts, arguments, outputs, IPs or persistent identifiers.

## 3. Tool surface and response contract

### 3.1 Final tool list (13)

| Tool | Purpose |
| --- | --- |
| `resolve_subject` | Resolve canonical id, display name or alias with match method and ambiguity. |
| `search_spaces` | Text search over name/id/alias, or browse/list mode with optional family/tag filters; paged. |
| `query_spaces` | Structured AND-only query using the shipped conditions; shares SQL with `/api/query`; paged. |
| `read_groups` | Homology/cohomology groups for one explicit theory and variant over bounded degrees. |
| `read_homotopy` | Homotopy degrees and π₁ for one component, statuses and theorem claims. |
| `read_ring` | Cohomology ring presentation, generators, relations, completeness, paged cup products. |
| `read_steenrod` | Steenrod module and slot ledger for one field theory, recorded zero vs zero-by-degree vs unknown. |
| `read_characteristic_classes` | Wu and Stiefel–Whitney classes for `HF_2`; absence is not zero. |
| `read_coverage` | Stored coverage claims, optionally filtered by theory/variant/aspect. |
| `read_theorems` | Curated theorem registry, citation, checked flag and applications. |
| `read_trust_checks` | Check registry, counts, corpus identity, review state and per-record review metadata. |
| `list_families` | Browse groups with labels, counts and canonical family-page URLs. |
| `expand_evidence` | On-demand citations, computations, derivations, source locators, homotopy evidence and snapshot/hash. |

No `read_homology`, `read_space`, `list_spaces` or SQL tool is added. All tools
declare a human-readable `title`, `readOnlyHint: true`, `destructiveHint: false`,
`openWorldHint: false`, an `inputSchema` and an `outputSchema`. Successful results return matching
`structuredContent` and JSON text; errors use `isError: true` and the shared
error envelope.

### 3.2 Shared inputs, resolver and bounds

- `subject`: 1–200 characters; resolved by exact canonical id first
  (case-sensitive), then conservative normalization (trim, collapse whitespace,
  Unicode NFC, lowercase) against `space_metadata.normalized_name` and
  `space_aliases.normalized_alias`. Name wins over alias for the same space; no
  slug, tag, `name_tex`, source-ID, substring or fuzzy matching. Multiple
  candidates return `ambiguous`/`subject_ambiguous` with all candidates in id
  order; none returns `not_found`/`subject_not_found`.
- `theory_id` is explicit; no hidden first-theory default. `read_steenrod`
  accepts `HF_2`–`HF_11`; `read_characteristic_classes` accepts `HF_2`.
  `read_ring`, `read_steenrod` and `read_characteristic_classes` require
  `variant: "cohomology"`.
- Degree selectors are exactly one of `degree`, `degrees` (1–20 unique) or
  `range` (`from <= to`, at most 21 span). Group degrees: `[-1000, 1000]`;
  homotopy: `[1, 1000]`; Steenrod/characteristic classes: `[0, 1000]`; missing
  or oversized selectors return `invalid_arguments`. Negative group degrees
  follow row/coverage rules and are not implicit zeros.
- Lists: `limit` 1–200 (default 50), `offset >= 0`; `has_more` is computed with
  `limit + 1`, never a `COUNT(*)`. `truncated` is true on `has_more` or byte
  cap; paged results carry `limit`, `offset`, `truncated`, `has_more` and
  `next_offset` when applicable. `products_limit` defaults 200, max 1000.
- `component_index` defaults 1 for homotopy; `resolve_subject` accepts `query`.

### 3.3 Response grammar

`SpaceRef`: `id`, `name`, `display_name` (plain-Unicode label rendered with the
site's typesetting rules for prose, lists and tables), `name_tex` (null or
source notation; use only inside explicit math delimiters), `canonical_url`.
`SpaceRecord` adds `kind`, `summary`, `family`/`family_label` (browse-group
metadata), `topological_type`, `dimension`, `tags`. Canonical URLs use the
corpus slug: `https://homology-db.homology-db.workers.dev/spaces/<slug>/`;
families use `/spaces/family/<family>/`, theorems `/theorems/#<id>`, trust
`/trust/`.

`Coverage`: `{ kind: complete|window|vanishes_above|periodic|unknown;
through_degree; vanishes_above; period; detail }`. Always a field on
mathematical reads; `null` means no claim exists, not zero.

`Group`: `{ rank, torsion: number[] }` (`[]` when known nontorsion).
`MathStatus`: `recorded | known_zero_by_coverage | unknown_not_asserted |
derived_periodic`. Group read order:

1. Stored row → `recorded`.
2. Periodic coverage above `through_degree` with period > 0 → map to a
   non-negative representative at or below `through_degree`; if a stored group
   exists return `derived_periodic` with `derivation` (`rule`, `source_degree`),
   otherwise `unknown_not_asserted` with `group: null`.
3. Coverage `vanishes_above` at/above its bound, or a complete/window/periodic
   claim inside its window (or unbounded complete) → `known_zero_by_coverage`
   with `{rank: 0, torsion: []}`.
4. Otherwise `unknown_not_asserted`, `group: null`.

Homotopy statuses: `computed`, `known_by_theorem`, `vanishing_by_theorem`,
`not_finitely_generated`, `over_budget`, `not_computed`, `unknown_not_asserted`;
no group is invented for statuses without one. Ring completeness is
`multiplication_complete` and `omitted_products: "zero" | "unknown" | null`;
only complete + zero licenses absent products as zero. Steenrod slot statuses:
`recorded`, `known_zero_by_degree`, `known_zero_by_coverage`,
`unknown_not_asserted`, `derived_periodic`.

Errors are `invalid_arguments`, `subject_not_found`, `subject_ambiguous`,
`theory_not_found`, `response_too_large`, `rate_limited`, `internal_error` in
`{ error: { code, message, details? } }`. `429` is handled before MCP dispatch
and is not a tool result.

The global byte cap is `262144` UTF-8 bytes of serialized `structuredContent`.
Paged tools truncate at record boundaries with `truncation: { reason: byte_cap,
max_bytes, returned_records, omitted? }`; degree-bounded reads never drop a
requested degree and return `response_too_large` if one record cannot fit.

### 3.4 Tool contracts (summary)

- `resolve_subject`: `{ query }` → `resolved` (`match: id|name|alias`, `space`),
  `ambiguous` (all `candidates`), or `not_found`.
- `search_spaces`: `{ query?, family?, tag?, limit?, offset? }` → echoed
  filters, paged `SpaceRecord[]`; no query = browse mode.
- `query_spaces`: `{ conditions: Condition[], limit?, offset? }` → echoed
  conditions, paged `SpaceRecord[]`; conditions are the shipped `torsion`,
  `group`, `steenrod`, `characteristic` and `homotopy` kinds.
- `read_groups`: subject, theory, variant, degree selector → space, theory,
  variant, coverage, `degrees[]` with `{degree,status,group,derivation?}`.
- `read_homotopy`: subject, component index, degree selector → space, coverage
  `null`, `homotopy_coverage` degree lists, `record`, `pi1` (`trivial`,
  `nontrivial`, or `unknown` with abelianization/group when known), and
  `degrees[]` with status, group, reason and claim.
- `read_ring`: subject, theory, cohomology, product paging → status
  `recorded|unknown_not_asserted`, coverage, ring presentation/generators/
  relations/completeness and paged products (`coefficients` as strings).
- `read_steenrod`: subject, field theory, cohomology, optional op/power and
  degree selector → module status/`slot_rule`, `unasserted_degrees`, `slots[]`
  with slot status, ledger status and source images (`terms` plus `zero`).
- `read_characteristic_classes`: subject, `HF_2`, cohomology, optional
  `wu|stiefel_whitney` and degree selector → classes with `terms` and `zero`.
- `read_coverage`: subject plus optional theory/variant/aspect → echoed filter,
  status and coverage rows.
- `read_theorems`: optional theorem id and paging → theorem records with
  citation, locator, `checked_by_us`, scope, corollary, canonical URL and
  applied spaces (relations `governing`, `supporting`, `derived_rule`).
- `read_trust_checks`: optional subject/check and paging → snapshot metadata,
  review statement plus per-record `review_states`, check registry and totals.
- `list_families`: paging → families `{id,label,count,canonical_url}`.
- `expand_evidence`: subject plus optional `space|groups|ring|steenrod|
  characteristic_classes|homotopy` scope and theory/variant filters → summary,
  citations, computations, derivations, source locators, homotopy evidence,
  snapshot (`corpus_sha256`, schema/projection version, loaded_at, spaces) and
  `unavailable[]`.

Exact schemas are in `worker/mcp-schemas.ts`; handlers are thin adapters over
`lib/domain/reads.ts`.

## 4. Shared module seam and data path

### 4.1 Modules

`lib/domain/` owns types, canonical status/coverage rules, resolver,
normalization, bounds, paging and evidence assembly (`createAtlasReads`); the
corpus adapter (`lib/domain/adapters/corpus.ts`) is Node-only for build-time
reads, and the D1 adapter (`lib/domain/adapters/d1.ts`) uses parameterized SQL
with `DB.batch()` and `meta.rows_read` tracking. `lib/query.ts` owns
`conditionSql`, `buildQuery` and `parseLimit` shared with `/api/query`.
`worker/mcp.ts` owns the stateless handler, route, rate limits, logging,
analytics and response cap; `worker/mcp-tools.ts` registers tools and schemas;
`worker/analytics.ts` handles client-family derivation and inserts.
`worker/feedback.ts` writes the unified web query-run row.

### 4.2 Shared query

`conditionSql` keeps torsion, group, characteristic, homotopy and Steenrod
semantics. `buildQuery(conditions, limit, offset)` selects
`spaces.id/name/kind` and `space_metadata.slug` with a LEFT JOIN, ANDs one
`EXISTS` per condition, orders by `s.name, s.id` and applies limit/offset.
`/api/query` maps rows back to `{id, name, kind}` and keeps
`Cache-Control: public, max-age=60`; MCP adds structured `SpaceRecord` fields
and `limit+1` paging.

### 4.3 Derived D1 projection

`schema/projection.sql` adds `families`, `space_metadata`, `space_aliases`,
`space_tags`, `group_derivations`, `steenrod_slots`, `theorem_metadata`,
`theorem_applications`, `homotopy_evidence`, `trust_checks` and the
`homotopy_degrees(space_id, degree)` index, plus
`meta.projection_version = "mcp-projection/1"`. Canonical tables are unchanged.
Current counts: 19 families, 212 metadata rows, 272 aliases, 1,069 tags, 6,853
derivations, 5,997 Steenrod slots, 8 theorem metadata, 193 applications, 198
homotopy evidence rows and 23 trust checks; 1,453 complete and 31 incomplete
rings.

### 4.4 Import and validation gates

`scripts/import_corpus.py` executes `schema/v0.2.sql` then
`schema/projection.sql` and calls `load_projection` from
`scripts/import_projection.py` inside a savepoint; failure blocks D1 delta
application. The loader maps each theory's `cohomology.complete` to ring
`multiplication_complete`/`omitted_products` (`true → (1,'zero')`, false or
missing → `(0,'unknown')`) and populates theory and Steenrod
`computation_provenance`. Validation covers metadata/slug/normalization/family
counts, aliases/tags ordering, group derivations, Steenrod slot ledger and
actions consistency, theorem metadata/applications, homotopy evidence JSON and
trust-check names/totals. Existing dangling/ring-product/ledger/coverage and
record-check gates remain in force; `CHECK_NAMES` stays 23 and
`docs/architecture/record-checks.md` stays authoritative.

### 4.5 Theorems, trust and evidence

D1 lacks theorem metadata/applications, trust checks, derivation methods,
Steenrod slot records and homotopy evidence in canonical form; the derived
tables provide them so no Worker code reads `corpus/`. `read_trust_checks`
reports the standard review statement and consistency-check limits, never
recomputation or human review.

### 4.6 Boundary

Static pages remain build-time corpus reads; there is no request-time pages
migration. Worker/domain imports exclude `lib/corpus.ts`, `lib/tex.ts`,
`app/`, Next/React, Node-only modules and `lib/homotopy.ts` presentation helpers
(a test enforces the import boundary). Plain label rules shared with the site
live in the pure `lib/math-display.ts`; `lib/tex.ts` re-exports them for site
callers. No KV, bundled snapshot, DO or new D1 database.

## 5. Runtime and limits

### 5.1 Endpoint and protocol

One public route `/mcp` in the existing Worker, handled by stateless
`createMcpHandler` (`legacy: "stateless"`, `responseMode: "auto"`); fresh server
per request, no `Mcp-Session-Id`, GET/DELETE 405, no server-initiated requests,
no OAuth/401 challenge/CORS wildcard. Modern `2026-07-28` (including
`server/discover`) and legacy `initialize` clients are served. `workers.dev`
only; no Workers Cache/Cache API, no shared result cache. `/mcp` responses use
`Cache-Control: no-store`. Server info: `homology-db` `0.1.0`; instructions
begin with the self-contained read-only atlas/resolver/status/coverage/tool
summary (under 512 characters), including the `display_name` prose guidance and
`name_tex` math-delimiter rule.

### 5.2 Dependencies and bindings

Pinned dependencies: `agents@0.37.1`, `@modelcontextprotocol/server@2.4.0`,
`zod@4.6.7`. `wrangler.jsonc` keeps `DB` and `FEEDBACK_DB`, adds
`LIMITER_IP` (30/60s), `LIMITER_ALL` (300/60s) and `observability.enabled:
true`; no Durable Objects, KV, R2, queues, cache, routes or extra bindings.

### 5.3 Rate limiting

Before dispatch parse only JSON-RPC method/tool name from a cloned body (never
store it). Check per-IP key `ip:<CF-Connecting-IP or unknown>` and aggregate
key `all` with per-tool weights: weight 1 for `resolve_subject`,
`list_families`, `read_coverage`, `read_theorems`, `read_trust_checks`,
non-`tools/call` requests and unknown tools; weight 2 for `search_spaces`,
`read_groups`, `read_homotopy`, `read_ring`, `read_steenrod`,
`read_characteristic_classes`, `expand_evidence`; weight 3 for `query_spaces`.
Missing bindings are skipped in local dev. Denial returns HTTP 429 with
`Retry-After: 60`, JSON-RPC error `-32000`, structured `mcp_rate_limited` log
and no analytics row. The binding is approximate/eventually consistent, not a
hard quota; no DO limiter.

### 5.4 Response cap and latency

`MAX_RESPONSE_BYTES = 262144`. Default paging keeps payloads near 50 records,
200 ring products and 20 degrees; the cap is a guardrail. Soft latency target
is 2 seconds (log `duration_ms` and `slow: true` over 2000 ms; no
`Promise.race`); D1 SQL max 30 seconds; Workers Free allows 10 ms CPU. Keep
tables/statements bounded and measure the worst space.

### 5.5 Logging and errors

Structured logs only: `event` (`mcp_call`, `mcp_rate_limited`), `tool`,
`status`, `duration_ms`, `rows_read`, `slow`; never arguments, query text,
prompts, outputs, response bodies, headers, IPs, raw `clientInfo` or SQL
errors. `rows_read` sums D1 `meta.rows_read`; failed requests log zero or
partial sums and a stable category. Malformed protocol/header errors return
HTTP 400; invalid tool args/subject/theory errors use `isError: true` with
the envelope; invalid browser `Origin` returns 403, origin-less non-browser
clients pass; GET/DELETE 405; D1 outage returns explicit `internal_error`, never
empty or zero data.

## 6. Analytics schema, reporting and privacy

### 6.1 Unified `usage_events`

`FEEDBACK_DB` keeps `feedback` and `thumbs`; `usage_events` is the unified table
`(id, channel in mcp_agent|web_human, action, client_family null or
claude|chatgpt|other|unknown, created_at)` with CHECK constraints enforcing web
rows `web_human/query_run/NULL` and MCP rows to the 13 tool actions with a
non-null family. Source of truth: `schema/feedback.sql` and
`schema/feedback-migration-mcp.sql`; remote migration applied 2026-12-21 using
sequential statements (Wrangler remote `--file` rejects explicit
transactions). `worker/feedback.ts` writes `web_human/query_run/NULL`;
`/api/usage` remains the only web query-run writer. A `migration` preserves
old ids/timestamps.

### 6.2 Counting and client family

Record exactly one `mcp_agent` row per registered `tools/call` that reaches
dispatch (including tool errors), written after handler return/throw; do not
record initialize, tools/list, server/discover, notifications, unknown tools,
429s or log-only events. Web query runs come once from `/api/usage`; human page
views remain in Cloudflare Web Analytics; no double counting.

Client family is best-effort from cloned protocol metadata only: `_meta` key
starting `openai/` → `chatgpt`; else `clientInfo.name` matching
`claude-ai`/`claude-code`/`Anthropic*` → `claude`, `chatgpt`/`openai` →
`chatgpt`, other non-empty → `other`, absent → `unknown`. Never use/store
User-Agent, Origin, IP or raw client info. Legacy stateless calls lose
initialize clientInfo and normally classify `unknown`. Analytics write failure
is logged and never changes the tool response.

### 6.3 Feedback reporting

`scripts/feedback_list.py` reads `usage_events` and prints headings in order
`== Feedback ==`, `== Thumbs ==`, `== Query runs ==` (web_human only) and
`== MCP tool calls ==` (mcp_agent only; client families in order
`claude`, `chatgpt`, `other`, `unknown`, tools alphabetically, days descending).
Empty states are `No query runs recorded.` and `No MCP tool calls recorded.`.

### 6.4 `/privacy/` disclosure

The page states that MCP records aggregate call counts only: channel, tool
name, coarse self-reported client family (Claude, ChatGPT, other or unknown)
and timestamp; no query arguments, prompts, outputs, IPs or persistent
identifiers. Human page views remain with Cloudflare Web Analytics and are not
copied into the feedback store. Query-run wording remains event name and
timestamp only. Smoke checks those phrases.

## 7. Client compatibility and unverified risks

- The public `/connect/` page is linked from the footer only (no top-row tab)
  and explains the endpoint, manual setup, local one-prompt installer, example
  prompt and the 13 tools. It makes no marketplace listing claim until a
  listing is approved.
- ChatGPT custom MCP uses **No authentication**; Claude custom connector uses
  **No sign-in**. Register exact URL; no redirect. Tool annotations and
  `outputSchema` are required by these clients.
- Omp harness mounted the production endpoint on 2026-12-22 and called
  `read_groups(torus:2, HZ, homology, degree 1)` → recorded rank 2, empty
  torsion, canonical URL `/spaces/torus-2/`. Production probes covered
  initialize, tools/list, all 13 tools, invalid arguments, analytics and rate
  limiting.
- Real ChatGPT/Claude paid-account connector runs remain unverified. The
  256 KiB cap exceeds Claude's documented ~150,000-character hosted result
  limit; default paging must keep typical payloads well under ~100,000
  characters, and the owner accepts the cap for v0.1. ChatGPT numeric limits
  are undocumented. Legacy stateless calls may lose client attribution and
  classify `unknown`.
- Worker CPU on the worst space, approximate per-location rate-limiting and
  projection drift are operational risks; use bounded selects, measure
  `rows_read`/latency in Workers Logs, keep import gates current and revisit
  only from measurements.

## 8. Verification and operations

Local checks (all run in CI; run relevant ones before deployment):

```sh
npm test
npx tsc --noEmit
npm run build && npm run smoke
python3 -m unittest discover -s tests -p "test_*.py" -v
python3 scripts/import_corpus.py
python3 scripts/record_checks.py
python3 scripts/verify_v01.py
python3 scripts/file_map.py --check
python3 scripts/line_budget.py
npx wrangler deploy --dry-run
```

Current evidence: `npm test` 100 passed; Python tests 82 passed; local import
and `record_checks.py` 23 checks / 14,170 instances with zero failures; build
 smoke 19 pages; file map complete; every source file within 500 lines; dry-run
 bundle about 1.35 MiB (237 KiB gzip). Production checks: `verify_v01.py --remote` OK
with corpus hash `500171ca…`; direct `/mcp` protocol/tool calls and omp harness
passed; `/privacy/` smoke passed. Synthetic analytics rows from smoke were
removed (usage table back to zero).

Representative remote `meta.rows_read` from `wrangler tail` (single
observations, not averages): resolve 7, search 773, query 502, groups 7,
homotopy 7, ring 7, Steenrod 8, characteristic classes 8, coverage 7,
theorems 16, trust checks 100, families 19, evidence 6; observed Worker
durations 179–190 ms. All are under the 2,000-row investigation threshold.

Deployment order (already applied 2026-12-21; repeat only with owner
authorization): additive `DB` projection DDL and delta after `d1_delta.py
--plan`; verify remote hash/counts; migrate `FEEDBACK_DB` immediately before
deploying the Worker; deploy; run remote probes and watch `rows_read`, 429s and
errors. Never full-reload canonical D1.

## 9. Boundaries and risks

- `family`/`family_label` in corpus/D1 and `list_families` are **browse-group**
  metadata, not mathematical family claims; a rename is separate work.
- `derived_periodic` applies only to `read_groups` from stored periodic
  coverage and a stored window representative; `query_spaces` remains stored
  rows only; periodic ring/Steenrod synthesis is not implemented.
- Ring completeness is recorded honestly (`multiplication_complete`,
  `omitted_products`); the earlier importer hardcode was fixed by the 31-row
  delta.
- No shared result cache or custom domain; no Durable Object limiter. Revisit
  only from measured traffic/abuse.
- `mcp-server.md` is the current contract; original decision narrative is in
  commit `fc27de0` and the linked wiki/research notes. If this contract and
  code disagree, fix the contract and test together.

## 10. Pointers

- Wiki: [`mcp-map-decisions.md`](../agents/wiki/mcp-map-decisions.md),
  [`mcp-runtime-limits.md`](../agents/wiki/mcp-runtime-limits.md),
  [`mcp-shared-read-seam.md`](../agents/wiki/mcp-shared-read-seam.md),
  [`mcp-analytics-privacy.md`](../agents/wiki/mcp-analytics-privacy.md),
  [`mcp-omp-harness-blind-test.md`](../agents/wiki/mcp-omp-harness-blind-test.md),
  [`mcp-production-deployment.md`](../agents/wiki/mcp-production-deployment.md).
- Research: [`mcp-client-requirements.md`](../research/mcp-client-requirements.md),
  [`mcp-worker-runtime.md`](../research/mcp-worker-runtime.md),
  [`math-db-mcp-servers.md`](../research/math-db-mcp-servers.md),
  [`request-time-reads.md`](request-time-reads.md),
  [`d1-write-budget.md`](d1-write-budget.md),
  [`record-checks.md`](record-checks.md),
  [`feedback.md`](feedback.md).
- Code: `worker/index.ts`, `worker/mcp.ts`, `worker/mcp-tools.ts`,
  `worker/mcp-schemas.ts`, `worker/analytics.ts`, `worker/feedback.ts`,
  `lib/domain/`, `lib/query.ts`, `schema/projection.sql`,
  `schema/feedback.sql`, `schema/feedback-migration-mcp.sql`,
  `scripts/import_corpus.py`, `scripts/import_projection.py`,
  `scripts/feedback_list.py`, `scripts/verify_v01.py`, `scripts/d1_delta.py`,
  tests under `tests/`.
