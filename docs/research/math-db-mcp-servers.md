# LMFDB and peer mathematical/physics database MCP servers

Date: 2026-12-17  
Status: source-backed research note for Wayfinder map #76 / issue #79; not a
schema decision, tool specification, or release claim

## Result

The public LMFDB MCP server is a hosted, unauthenticated, read-only SQL gateway
over a PostgreSQL mirror of the LMFDB. Its nine tools expose schema discovery,
knowl search, raw `SELECT` queries, statistics, and signed bulk-download URLs.
It is useful as a model of low-friction remote deployment and client setup for
Claude and ChatGPT, but it pushes join semantics, missing-value meaning, and
completeness judgments onto the model ([LMFDB MCP README and source at
`6ea80bd`](https://github.com/AndrewVSutherland/lmfdb-mcp/tree/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2),
[live endpoint](https://mcp.lmfdb.org/mcp), observed 2026-12-17).

The strongest verified peers show three different, useful patterns:

- **OEIS** ([`cyanheads/oeis-mcp-server` at `a02798c`](https://github.com/cyanheads/oeis-mcp-server/tree/a02798c0b15aca2e8801fd9b98430829ada89bea))
  is the closest model for coverage disclosure and missing-data semantics:
  typed domain tools, structured outputs with paging and `notice` fields,
  explicit separation of "no match" from "too many results", documented search
  scope limits, exact decimal terms, per-row canonical URLs, and typed
  throttling errors. It is an independent server, not an OEIS Foundation
  service.
- **HEPData** ([official `HEPData/hepdata-mcp` at `3d0926e`](https://github.com/HEPData/hepdata-mcp/tree/3d0926e5f6c8514d538b21762f49caa0b43e2137))
  is the closest model for bounded scientific-record retrieval: nine localized
  read-only tools, source URLs and record versions, table metadata and export
  links, explicit truncation markers, and remote HTTP intentionally disabled
  unless deployment opt-ins and proxy controls are supplied.
- **Materials Project** ([official docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp),
  [`materialsproject/api` at `11c78af`](https://github.com/materialsproject/api/tree/11c78af9404b7202eb731e53402d1d61fb015b87))
  is a compact, OpenAI-compatible `search`/`fetch` tool pair (with extra tools
  already on `main`) over an API-key-gated database, with typed trust flags
  such as `deprecated` and `theoretical`.

**Wolfram Cloud MCP** ([official guide](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud/),
[registry entry `com.wolfram/mcp`](https://registry.modelcontextprotocol.io/v0/servers?search=wolfram&limit=20),
[live endpoint](https://agenttools.wolfram.com/mcp)) is a third kind of peer:
an official, hosted, unauthenticated remote MCP server with three broad
tools (`WolframContext`, `WolframLanguageEvaluator`, `WolframAlpha`) rather
than a typed schema over a specific mathematical database.

For Homology Atlas v0.1, the evidence supports the map's settled direction:
typed domain tools, no raw SQL, remote Streamable HTTP on the existing Worker,
coverage and status inline on every mathematical result, canonical URLs inline,
and provenance/corpus hash on demand. The main addition from this research is
to treat coverage, missingness, truncation, and error as **distinct typed
response states** on every tool, borrowing OEIS's explicit scope notices and
HEPData's bounded-payload markers, and to test structured output schemas
against both ChatGPT and Claude in the prototype.

## Source boundary and access notes

This note uses only primary sources: repositories pinned to the revisions
below, official project documentation, the official MCP Registry API, official
issue/forum statements, and direct read-only probes of public MCP endpoints.
No blog summaries were used as evidence.

| Source | Revision / observed state | What was read |
| --- | --- | --- |
| [LMFDB MCP repository](https://github.com/AndrewVSutherland/lmfdb-mcp/tree/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2) | `6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2` (2026-06-29) | `README.md`, `server.py`, `Dockerfile`, `requirements.txt` |
| [LMFDB live MCP endpoint](https://mcp.lmfdb.org/mcp) | Observed 2026-12-17; `serverInfo.name="LMFDB"`, version `1.28.1`, protocol `2025-06-18` | `initialize`, `tools/list` (no auth header) |
| [OEIS MCP repository](https://github.com/cyanheads/oeis-mcp-server/tree/a02798c0b15aca2e8801fd9b98430829ada89bea) | `a02798c0b15aca2e8801fd9b98430829ada89bea` (2026-11-13), package `0.2.0` | `README.md`, `server.json`, tool definitions, service/config/types |
| [Official MCP Registry: OEIS](https://registry.modelcontextprotocol.io/v0/servers?search=oeis&limit=20) | Queried 2026-12-17; latest `0.2.0`, active | Registry metadata, remote URL, npm packages |
| [HEPData MCP repository](https://github.com/HEPData/hepdata-mcp/tree/3d0926e5f6c8514d538b21762f49caa0b43e2137) | `3d0926e5f6c8514d538b21762f49caa0b43e2137` (2026-11-14), package `0.2.1` | `README.md`, `server.py`, `tools.py`, `models.py`, `limits.py`, `client.py` |
| [HEPData issue #971](https://github.com/HEPData/hepdata/issues/971) and [forum announcement](https://hepdata-forum.cern.ch/t/mcp-server-for-hepdata/102) | 2026-04-30 to 2026-05-08 | Maintainer adoption and release statements |
| [Materials Project MCP docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp) | Read 2026-12-17 | Official tool descriptions, setup, clients |
| [Materials Project API repository](https://github.com/materialsproject/api/tree/11c78af9404b7202eb731e53402d1d61fb015b87) | `11c78af9404b7202eb731e53402d1d61fb015b87` (2026-12-12) | `mp_api/mcp/server.py`, `tools.py`, `_schemas.py`, `pyproject.toml` |
| [Wolfram Cloud MCP guide](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud/) ([Markdown version](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud.md)) | Read 2026-12-17 | Endpoint, supported clients, setup |
| [Wolfram AgentTools repository](https://github.com/WolframResearch/AgentTools) | Read 2026-12-17 | Local server, tool list, supported clients |
| [Wolfram Cloud MCP endpoint](https://agenttools.wolfram.com/mcp) | Observed 2026-12-17; `serverInfo.name="Wolfram"`, version `2026.12.07`, protocol `2025-03-26` | `initialize`, `tools/list`, one `WolframAlpha` call for `2+2` (no auth header) |
| [Official MCP Registry: Wolfram](https://registry.modelcontextprotocol.io/v0/servers?search=wolfram&limit=20) | Queried 2026-12-17 | `com.wolfram/mcp` `1.0.1`, active, remote URL |

Boundary notes:

- Live network probes were limited to the LMFDB and Wolfram endpoints above.
  OEIS, HEPData, and Materials Project were assessed from their pinned source,
  official docs, and registry entries; their live hosted services were not
  exercised. The OEIS project README names a public hosted instance but the
  OEIS Foundation does not run it ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
- Official MCP Registry searches on 2026-12-17 returned active entries for
  `io.github.cyanheads/oeis-mcp-server` and `com.wolfram/mcp`, and no match for
  `lmfdb`, `hepdata`, or `materials project` ([registry query base](https://registry.modelcontextprotocol.io/v0/servers)).
  Absence from a search result is not proof that no other listing exists under
  a different name.
- The LMFDB repository lives under the `AndrewVSutherland` GitHub account, not the
  `LMFDB` GitHub organisation, and the `LMFDB` organisation repository listing
  does not include it ([LMFDB org repositories API](https://api.github.com/orgs/LMFDB/repos?per_page=100)).
  The server's README title, landing page, and `mcp.lmfdb.org` host identify it
  as the LMFDB MCP server; the public sources reviewed do not contain a formal
  LMFDB governance resolution adopting it.
- Materials Project's official docs setup clones the fork
  `esoteric-ephemera/mp_api` at `v0.46.0`, while the upstream official
  repository is `materialsproject/api`; the note treats the docs as the
  official product description and the upstream repository at `11c78af` as
  the current source of record ([docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp),
  [upstream repo API](https://api.github.com/repos/materialsproject/api)).

## LMFDB MCP server

**Repository and runtime.** The source repository is
[`AndrewVSutherland/lmfdb-mcp`](https://github.com/AndrewVSutherland/lmfdb-mcp/tree/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2).
The README states the code was written entirely by Claude Opus 4.6
([README](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/README.md)).
The `FastMCP` app is named `LMFDB`, uses stateless Streamable HTTP, and disables
DNS-rebinding protection in the transport settings
([`server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
The live endpoint returned `serverInfo.name = "LMFDB"`, version `1.28.1`,
protocol `2025-06-18`, and the same nine tools as `server.py` on 2026-12-17
([live endpoint](https://mcp.lmfdb.org/mcp)).

**Tools and granularity.** Nine tools, all annotated `readOnlyHint: true` and
`destructiveHint: false`, mix schema discovery with raw SQL access
([`server.py` tools](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py),
[`README.md` tool table](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/README.md)):

| Tool | Input / granularity | Purpose |
| --- | --- | --- |
| `overview` | none | Curated map of production tables grouped by mathematical area, with hub/grain/join notes |
| `list_tables` | optional `prefix`, `status` | Flat table list with section, notes, row estimate; defaults to production + `mcp_visible` |
| `search_knowls` | `query`, optional `limit` | Keyword search over LMFDB knowls for `tables.*` and `columns.*` |
| `describe_table` | `table_name` | Columns, types, nullability, knowl descriptions, sampled array lengths |
| `sample_rows` | `table_name`, `n` | Random sample of rows |
| `run_sql` | arbitrary `sql`, optional `limit` | Read-only SQL over the whole mirror; default 100 rows, max 100,000 |
| `count_rows` | `table_name`, optional `where` | `COUNT(*)` wrapper |
| `table_stats` | `table_name`, `column`, optional `where` | Count/distinct and numeric min/max/avg/stddev |
| `export_query` | `sql`, `format`, `max_rows` | Signed short-lived CSV/JSONL download URL; default 100,000, hard cap 1,000,000 |

The server instructions include orientation, a recommended
`overview` → `search_knowls` → `describe_table` → `run_sql` workflow, canonical
joins, naming quirks, and warnings that some tables are very large
([`server.py` instructions](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
The pinned HEAD also adds a plain HTTP `/sql` route sharing the same
guardrails ([`server.py` `/sql`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).

**Response shapes.** Tool functions return JSON serialized as text strings.
Observed and source-defined shapes include:

- `overview`: `{"sections":[{"section": "...", "tables":[{"name":"...", "notes":"..."}]}]}`.
- `list_tables`: array of `{table_name, row_estimate, section, notes}`.
- `search_knowls`: array of `{id, title, content, match_count}` ordered by
  keyword matches.
- `describe_table`: `{table_name, description, columns:[{column_name,
  data_type, is_nullable, description, array_length?}]}`.
- `run_sql`: `{columns, row_count, rows}`; adds `truncated: true` and a `note`
  when the approximate serialized byte budget (`LMFDB_RUN_SQL_MAX_BYTES`,
  default 50 MB) is reached; else `{error: "..."}`.
- `export_query`: `{url, format, estimated_rows, max_rows,
  expires_in_seconds, sandbox_hint}` plus optional `estimate_exceeds_cap`.
  Tokens are HMAC-signed, expire after 600 seconds by default, and stream
  through `/download/<token>`.
- `count_rows`: `{count}`; `table_stats`: `{count, distinct_count, min, max,
  avg, stddev}` with a fallback `note` for non-numeric columns.

Bounds and safeguards in source: SELECT/WITH/EXPLAIN-only prefix check,
single-statement check, blocked patterns (`pg_sleep`, recursive CTEs, cross
joins, `generate_series`, auth/role catalogs, `COPY`, `IMPORT`), 120-second
statement timeout, five-query concurrency semaphore, 100k inline row cap, and
50 MB inline byte cap ([`server.py` `run_query`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
The `export_query` docstring warns that planner `estimated_rows` can be off by
10×–1,000× for correlated predicates, and the live tool schema marks
`export_query`'s `format` and `max_rows` defaults ([`server.py` `export_query`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py),
[live endpoint `tools/list`](https://mcp.lmfdb.org/mcp)).

**Trust, provenance, and missing data.** Documentation is exposed through
LMFDB knowls (`search_knowls`, `describe_table`), and curation metadata marks
which production tables are MCP-visible ([`server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
There is no per-row provenance, snapshot identifier, corpus hash, coverage
claim, or assertion-level trust field in tool results. Missing data is whatever
SQL returns: `NULL`, absent join rows, or an empty result set. The `run_sql`
and `export_query` results expose query drafts and limits, not whether an empty
result is due to absent data, an unjoined table, or a bounded query. The
`table_stats` fallback note and `export_query` estimate caveat are explicit
uncertainty signals, but they are tool-specific prose rather than a general
response contract ([`server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).

**Auth, hosting, and transport.** Hosted on Google Cloud Run, unauthenticated
(`--allow-unauthenticated`), with a publicly documented read-only mirror
(default credentials `lmfdb`/`lmfdb`) and Streamable HTTP at
`https://mcp.lmfdb.org/mcp`; the Dockerfile is a Python 3.12 slim image serving
the FastMCP app with uvicorn ([README deployment](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/README.md),
[`Dockerfile`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/Dockerfile),
[`server.py` entrypoint](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
No user authentication, API key, OAuth, or per-user quota is implemented. The
README says the mirror is read-only at the database level and the public mirror
credentials are not secret. The server is not in the official MCP Registry
search results for `lmfdb` on 2026-12-17
([registry query](https://registry.modelcontextprotocol.io/v0/servers?search=lmfdb)).

**Supported clients.** README documents Claude.ai connectors (including
setting read-only tools to "Always allow") and ChatGPT apps created through
Developer mode with `NoAuth`; the embedded landing page shows Claude connector
setup, and the README describes the server as usable by "any MCP client" over
Streamable HTTP
([README client sections](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/README.md),
[`server.py` landing page](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
The setup examples require no local package.

## OEIS MCP server

**Repository and runtime.** [`cyanheads/oeis-mcp-server`](https://github.com/cyanheads/oeis-mcp-server/tree/a02798c0b15aca2e8801fd9b98430829ada89bea)
is an independent TypeScript server, package `0.2.0`, advising that it is not
affiliated with or endorsed by the OEIS Foundation
([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
It is listed in the official MCP Registry as
`io.github.cyanheads/oeis-mcp-server`, latest `0.2.0`, active, with a hosted
remote at `https://oeis.caseyjhand.com/mcp` and npm packages for stdio and
Streamable HTTP ([registry query](https://registry.modelcontextprotocol.io/v0/servers?search=oeis&limit=20),
[`server.json`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/server.json)).

**Tools and granularity.** Six domain-specific tools plus one resource and one
bundled skill, with no generic query tool:

| Tool / resource | Granularity |
| --- | --- |
| `oeis_identify_sequence` | Identify sequences containing a term run; up to 60 terms, paginated 10 per page |
| `oeis_search_sequences` | OEIS query syntax; sort; 10 per page, `start` 0–100 in steps of 10 |
| `oeis_get_sequence` | One A-number record with core fields and eight selectable sections |
| `oeis_get_terms` | Terms from b-file or data line, cursor-paged (`fromIndex`, `limit`, `nextFromIndex`) |
| `oeis_get_cross_refs` | Outgoing or incoming cross-references, 10 per page |
| `oeis_list_reference` | Static reference for keywords, search syntax, identifiers; no upstream call |
| `oeis://sequence/{aNumber}` resource | Whole entry as JSON by A-number |

Tools and names come from the [README capability reference](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)
and the tool definitions in [`src/mcp-server/tools/definitions/`](https://github.com/cyanheads/oeis-mcp-server/tree/a02798c0b15aca2e8801fd9b98430829ada89bea/src/mcp-server/tools/definitions).
Tools set `readOnlyHint: true` and `idempotentHint: true`; five set
`openWorldHint: true` and the static `oeis_list_reference` tool sets it false.
Tools declare output schemas
(e.g. [`oeis-search-sequences.tool.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/mcp-server/tools/definitions/oeis-search-sequences.tool.ts)).

**Response shapes.** Results are structured records with paging and
enrichment fields rather than raw upstream text. Search rows carry `name`,
`terms`, `offset` / `firstIndex`, `keywords`, `author`, `legacyIds`,
`modified`, and `url`; searches report `totalCount` and `effectiveQuery`;
pages carry `start`, optional `nextStart`, `truncated`, `shown`, `cap`, and
when needed a `notice` explaining the reason and next step
([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md),
[`oeis-search-sequences.tool.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/mcp-server/tools/definitions/oeis-search-sequences.tool.ts)).
`oeis_get_sequence` returns an outline with a sized section list when sections
exceed 24,000 serialized characters; selections over 100,000 bytes split into
parts with `nextFromItem`. `oeis_get_terms` returns `{n, value}` with `value`
as an exact decimal string and b-file continuation metadata
(`cut`, `nextIndex`, `nextFromIndex`, `malformedLines`). Contributor text is
formatted as code spans/fences for Markdown clients, and only `http`/`https`
link URLs are kept ([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
Typed failures include `sequence_not_found`, `from_item_not_selected`,
`upstream_unparseable`, `pacer_shed`, and `upstream_rate_limited` with
`retryAfter` when known ([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).

**Trust, provenance, missing data, and coverage.** Every record and row
carries its canonical `https://oeis.org/A######` URL; content is credited
under CC BY-SA 4.0 ([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
The server distinguishes:

- no match from too many results and labels both with a recovery `notice`;
- OEIS's query echo (`effectiveQuery`) and whether numbers were split into
  separate searches;
- the ~270-character data-line limit for term matching, noting that matching
  never reads b-files, and adding a specific zero-hit explanation when the run
  likely lies past every data line
  ([`data-line-limit.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/mcp-server/shared/data-line-limit.ts));
- anonymous paging capped upstream at 110 results (`start` ≤ 100), with a
  notice saying how to narrow the query;
- partial b-file reads, skipped malformed lines, unreachable pages, and
  upstream throttling as typed metadata/errors;
- withdrawn, reserved, or recycled A-numbers with a notice rather than silent
  substitution.

This is not a mathematical completeness proof, but it is the clearest peer
example of making query scope and missing-data reasons visible in the tool
result itself.

**Auth, hosting, transport, clients.** No API key or account is required to
read public oeis.org data. The server supports stdio and Streamable HTTP;
registry/package defaults show `MCP_AUTH_MODE=none` with optional `jwt` and
`oauth` modes ([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md),
[`server.json`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/server.json)).
The public hosted instance at `https://oeis.caseyjhand.com/mcp` shares one
oeis.org pace of one request per 10 seconds; the server caches records for
24 hours, searches for 1 hour, and b-file parts for 7 days, and sheds queued
calls with `pacer_shed` after 30 seconds by default ([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md),
[`oeis-service.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/services/oeis/oeis-service.ts),
[`server-config.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/config/server-config.ts)).
README provides clients for Claude Desktop (`.mcpb` and `npx`/Docker stdio),
Cursor, VS Code, and any stdio/Streamable HTTP client; the official registry
entry is the distribution listing. It does not provide a ChatGPT app-specific
setup guide in the README; generic Streamable HTTP is the relevant interface
([README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).

## HEPData MCP server

**Repository and status.** [`HEPData/hepdata-mcp`](https://github.com/HEPData/hepdata-mcp/tree/3d0926e5f6c8514d538b21762f49caa0b43e2137)
is an official HEPData organisation repository, GPL-2.0-or-later, package
`hepdata-mcp` `0.2.1` on PyPI and `hepdata/hepdata-mcp` on Docker Hub
([repo API](https://api.github.com/repos/HEPData/hepdata-mcp),
[README](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/README.md)).
Maintainers adopted the proposal in issue #971 and announced the MVP on the
HEPData Forum on 2026-05-08 ([issue #971](https://github.com/HEPData/hepdata/issues/971),
[forum announcement](https://hepdata-forum.cern.ch/t/mcp-server-for-hepdata/102)).
The project describes itself as an early MVP focused on read-only public
HEPData content ([README](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/README.md)).

**Tools and granularity.** Nine read-only annotated tools and two resources:

| Tool / resource | Granularity |
| --- | --- |
| `search_records` | Search HEPData records; `query`, `page=1`, `size=10` (size 1–100) |
| `get_record` | Record metadata (`light=true`) or full JSON; optional `version` |
| `list_tables` | Table summaries advertised by a record; optional `version` |
| `describe_table` | One table's metadata, variables/qualifiers, size, resources; optional `version` |
| `get_table` | One table in JSON, YAML, or CSV; optional `version` |
| `get_record_exports` | Supported HEPData export links without downloading files |
| `get_record_versions` | Version numbers and version-specific record URLs |
| `get_jsonld` | JSON-LD metadata for a record |
| `server_info` | Health, version, capability metadata |
| `hepdata://record/{identifier}` | Light metadata resource |
| `hepdata://record/{identifier}/tables` | Table-summary resource |

Tool definitions and annotations are in
[`server.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/server.py);
implementations are in [`tools.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/tools.py).
The helper record says the server is a "read-only MCP server for bounded
HEPData record discovery and table retrieval"
([`server.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/server.py)).

**Response shapes.** Responses are dictionaries with a source envelope rather
than raw strings or SQL tables ([`models.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/models.py)):

- `search_records`: `{source: {url}, query, page, size, data}` where `data` is
  upstream HEPData search JSON.
- `get_record`: `{source, identifier, version, light, data}`.
- `list_tables`: `{source, identifier, version, tables, table_count}`; table
  summaries include `name`, `table_id`, `description`, `data_available`,
  `available_fields`.
- `describe_table`: `{source, identifier, table, version, name, description,
  location, doi, keywords, qualifiers, variables: {independent, dependent},
  value_count, resources, related_tables, available_fields}`.
- `get_table`: `{source, identifier, table, version, format, content_type,
  data}` with format `json`, `yaml`, or `csv`.
- `get_record_versions`: `{source, identifier, current_version,
  latest_version, version_count, versions: [{version, record_url,
  is_current, is_latest}]}`.
- `get_record_exports`: `{identifier, version, exports: [{format, url,
  binary}]}`.
- `get_jsonld`: `{source, identifier, data}`.
- `server_info`: `{name, version, status: "ok", description}`.

Large payloads are bounded recursively with default limits of 20,000 text
characters, 200 list items, 200 dict entries, and depth 12; truncation inserts
markers such as `_truncated`, `_truncated_items`, and `_truncated_fields` and
adds a `truncation` metadata block ([`limits.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/limits.py),
[`tools.py` `_bounded_payload`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/tools.py)).
The client caps response bodies at 5,000,000 bytes by default and validates
identifiers, versions, formats, and query lengths
([`client.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/client.py)).

**Trust, provenance, and missing data.** Most responses include a `source.url`
for the exact upstream HTTP request; table metadata includes `doi`, `location`,
`resources`, and `related_tables`; version parameters and dedicated version and
export-link tools expose versioning; JSON-LD is available natively
([`models.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/models.py),
[`tools.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/tools.py)).
Truncation is explicit, table summaries expose `data_available`, and
whole-record downloads are returned as HEPData URLs rather than silently
fetched. There is no assertion-level coverage or mathematical completeness
claim in the source; missing data appears through absent tables/fields,
`data_available` values, and validation/upstream errors surfaced as agent-facing
`ToolError` messages ([`server.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/server.py),
[`tools.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/tools.py)).
The README notes the upstream is public and read-only, and that central
deployment should have TLS, auth/authz, per-user/token rate limits, and no
request-body/table-payload logging ([README](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/README.md)).

**Auth, hosting, transport, clients.** Local stdio is the default and
recommended mode; PyPI (`uvx hepdata-mcp`), Docker, and source installs are
documented. Streamable HTTP exists for local testing and hardened central
deployments; remote HTTP binding is blocked unless both
`HEPDATA_MCP_ALLOW_REMOTE_HTTP=1` and `HEPDATA_MCP_TRUST_PROXY_AUTH=1` are set,
and binds `127.0.0.1` by default ([README](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/README.md),
[`server.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/server.py)).
The MCP SDK transport options include `stdio`, `sse`, and `streamable-http`,
but stdio is the default. No public hosted MCP endpoint is advertised in the
repo README; the registry API search for `hepdata` returned no entries on
2026-12-17 ([registry query](https://registry.modelcontextprotocol.io/v0/servers?search=hepdata&limit=20)).

README setup/configuration examples cover GitHub Copilot in VS Code, GitHub
Copilot CLI, Codex, Claude Code, Qwen Code, and other stdio MCP clients, plus
HTTP configuration examples for VS Code/Copilot and Qwen Code
([README](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/README.md)).
The implementer reported testing in GitHub Copilot, Claude Code, Codex, Qwen
Code, and opencode ([issue #971 discussion](https://github.com/HEPData/hepdata/issues/971)).
No ChatGPT-specific app setup is documented.

## Materials Project MCP server

**Repository, docs, and scope.** The official Materials Project documentation
states that `mp_api` version `0.46.0` includes an MCP server for agentic
database retrieval; it is built on `fastmcp`, requires an `MP_API_KEY`, and is
designed to be agent-agnostic with `search` and `fetch` tools compatible with
OpenAI's ChatGPT MCP requirements ([official MCP docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp)).
The upstream repository is [`materialsproject/api`](https://github.com/materialsproject/api/tree/11c78af9404b7202eb731e53402d1d61fb015b87).
The docs setup instructions clone `esoteric-ephemera/mp_api` at `v0.46.0`
(a fork of the upstream repo) and install the `mcp` extra; the upstream
`pyproject.toml` also defines the `mpmcp` console script at `11c78af`
([docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp),
[`pyproject.toml`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/pyproject.toml)).

**Tools and granularity.** The docs describe `search` and `fetch` as the
stable pair, and list `fetch_all`, `fetch_many` (up to 100 identifiers), and
`get_phase_diagram_from_elements` plus the `mpmcp` CLI as "in-development" for
the next release ([docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp)).
The upstream `main` source at `11c78af` already registers all five tools
through `get_core_mcp()` and defines the `mpmcp` script
([`mp_api/mcp/server.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/server.py),
[`pyproject.toml`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/pyproject.toml)).

- `search(query)` accepts a chemical formula, dash-delimited chemical system,
  or comma-delimited keywords; formula/system queries hit `materials.summary`,
  keyword queries hit `robocrys` descriptions and return `results` of IDs and
  short texts ([`tools.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/tools.py)).
- `fetch(idx)` accepts an MP ID, formula, or chemical system and aggregates
  summary, similarity, and robocrys data; formula/system fetch returns the most
  stable result in that space ([docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp),
  [`tools.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/tools.py)).
- `fetch_many(str_idxs)` caps input at 100 identifiers; `fetch_all()` returns
  all materials; `get_phase_diagram_from_elements(elements, thermo_type)`
  returns a thermodynamic phase diagram figure
  ([`tools.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/tools.py)).

Names and tool granularity are therefore close to the OpenAI `search`/`fetch`
convention rather than database schema or SQL access.

**Response shapes.** Source schemas define `SearchOutput {results:
[FetchResult]}`; `FetchResult {id, title?, text?, url?, metadata?}`; and
`MaterialMetadata` with many optional crystallographic, thermodynamic,
electronic, elastic, magnetic, and structure fields
([`_schemas.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py)).
`FetchResult` defaults `title` to the material ID and `url` to the Materials
Project page URL. `MaterialMetadata.from_summary_data` fills only non-None
fields and flattens structure/symmetry/experimental-match information. There is
no pagination or truncation envelope in these schemas; `fetch_many` bounds by
the 100-identifier input limit and `search` returns a flat result list.

**Trust, provenance, and missing data.** `MaterialMetadata` carries explicit
trust/provenance flags:

- `deprecated: bool = True`, documented as: if True the Materials Project
  considers the material "deprecated / untrustworthy"; if False the data
  "should be considered robust" ([`_schemas.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py));
- `theoretical: bool = True`, meaning the material has not been matched to a
  structure in an experimental database, with `linked_icsd_ids` and
  `linked_pf_ids` identifying matches when present;
- canonical Materials Project page `url`, robocrys autogenerated `text`, and
  similarity strings from the similarity collection.

Missing data is represented by omitted/None optional metadata fields.
`fetch`'s docstring states that if no data is available for a particular ID it
returns a `FetchResult` with only the `id` field populated
([`tools.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/tools.py)).
There is no coverage or completeness claim, dataset version/snapshot field, or
per-field calculation provenance in the MCP response schemas; trust is
conveyed by the flags and links plus the API's own data model
([`_schemas.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py)).

**Auth, hosting, transport, clients.** Access requires a Materials Project API
key in `MP_API_KEY`; the docs say the detailed data is accessible once logged
into an account and setup examples inject the key into the local server
environment ([docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp)).
The MCP server is a local Python process over FastMCP; the docs give setup for
Anthropic Claude Desktop, Google Gemini CLI, and OpenAI Codex, using `fastmcp
install` or `uv run ... python -m mp_api.mcp.server`
([docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp)).
The server CLI parses `--transport`, `--host`, and `--port` for FastMCP
transports in source, but no public hosted MCP endpoint is documented in the
official docs or repo README ([`server.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/server.py)).
The official MCP Registry query for `materials project` returned no entries on
2026-12-17 ([registry query](https://registry.modelcontextprotocol.io/v0/servers?search=materials%20project&limit=20)).

## Wolfram MCP

**Two products, distinct surfaces.** Wolfram's official "Cloud MCP" is a hosted
remote server at `https://agenttools.wolfram.com/mcp` using Streamable HTTP
([official cloud guide](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud/)).
It is listed in the official MCP Registry as `com.wolfram/mcp` version `1.0.1`,
active since 2026-05-08, with that remote URL
([registry query](https://registry.modelcontextprotocol.io/v0/servers?search=wolfram&limit=20)).
Separately, the [`WolframResearch/AgentTools`](https://github.com/WolframResearch/AgentTools)
paclet provides local Wolfram Language MCP servers, including predefined
servers with broader development/notebook tools; those local tools are not
the same set as the hosted Cloud MCP endpoint ([AgentTools README](https://github.com/WolframResearch/AgentTools)).

**Tools and granularity.** The live Cloud MCP endpoint at version `2026.12.07`
advertises exactly three tools, all marked `readOnlyHint: true`,
`destructiveHint: false`, `idempotentHint: false`; the runtime observation is
from `tools/list` on 2026-12-17 ([live endpoint](https://agenttools.wolfram.com/mcp)):

- `WolframContext` (openWorldHint false): semantic search/context retrieval
  from Wolfram resources; input `context` (natural-language summary);
- `WolframLanguageEvaluator` (openWorldHint true): evaluates Wolfram Language
  code in a stateless kernel; inputs `code` and optional `timeConstraint`
  (default 60 seconds per description);
- `WolframAlpha` (openWorldHint false): natural-language Wolfram|Alpha query;
  input `query`.

This is a general computational/knowledge surface rather than typed access to
a specific invariant database. By contrast, local AgentTools README lists
tools such as `WolframLanguageEvaluator`, `WolframAlpha`, `SymbolDefinition`,
notebook read/write tools, code inspection, test reports, and paclet
development tools across predefined servers
([AgentTools README](https://github.com/WolframResearch/AgentTools)).

**Response shapes and provenance.** A live `WolframAlpha` tool call for `2+2`
returned a `result.content` array with one `type: "text"` block containing an
XML-like `<result query='2+2' url='https://www.wolframalpha.com/input?i=2%2B2'>`
wrapper and Markdown content with headings, text, and image links; the HTTP
response headers included `x-data-source-information:
http://wolfram.com/knowledgebase/source-information` and `x-terms-of-use:
http://www.wolfram.com/legal/terms/wolfram-cloud.html` ([live endpoint](https://agenttools.wolfram.com/mcp),
observed 2026-12-17). The live `WolframLanguageEvaluator` tool description says
a formatted Markdown result link should be used in the response, and the local
AgentTools README says `WolframAlpha` and `WolframLanguageEvaluator` are
enhanced with MCP Apps viewers in clients supporting the extension
([live endpoint](https://agenttools.wolfram.com/mcp),
[AgentTools README](https://github.com/WolframResearch/AgentTools)).
The response carries a canonical Wolfram|Alpha link and generic source/terms
headers, but no per-response structured coverage, missing-data, or dataset
version field was observed in the Cloud endpoint. Missing-data behavior for
the three tools was not systematically probed; this remains an open question.

**Auth, hosting, clients.** The Cloud endpoint is hosted by Wolfram, uses
Streamable HTTP, and accepted `initialize`, `tools/list`, and a simple
`WolframAlpha` call without any Authorization header on 2026-12-17 ([live endpoint](https://agenttools.wolfram.com/mcp)).
The official cloud guide configures clients with just the URL and documents
ChatGPT (Web app directory), Claude.ai connector/custom connector, Claude
Desktop, Claude Code, the Anthropic API direct integration, Cursor, VS Code
with GitHub Copilot, and GitHub Copilot CLI; it also points to Smithery, MCP
Install, and MCP Repository listings ([cloud guide](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud/)).
The official registry entry lists the same remote URL with no auth metadata
([registry query](https://registry.modelcontextprotocol.io/v0/servers?search=wolfram&limit=20)).
Quotas, billing, or terms affecting anonymous Cloud MCP calls are not stated
on the fetched guide; the response header points to Wolfram Cloud terms of use.

## Cross-server comparison

### Tool surface, granularity, and response shapes

| Server | Tool names and granularity | Response shape / bounds |
| --- | --- | --- |
| [LMFDB](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py) | 9 tools: `overview`, `list_tables`, `search_knowls`, `describe_table`, `sample_rows`, `run_sql`, `count_rows`, `table_stats`, `export_query`; schema discovery + raw SQL + bulk export | JSON serialized as text strings; `{columns,row_count,rows}`, arrays/objects per tool; inline cap 100,000 rows / 50 MB, 120 s timeout; export via signed 600 s URL, hard cap 1,000,000; planner row estimates explicitly approximate |
| [OEIS](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md) | 6 tools: `oeis_identify_sequence`, `oeis_search_sequences`, `oeis_get_sequence`, `oeis_get_terms`, `oeis_get_cross_refs`, `oeis_list_reference`; domain operations over sequences/terms/cross-refs + reference lookup; resource + skill | Structured Zod output schemas; fields plus `totalCount`, `effectiveQuery`, `start`/`nextStart`, `truncated`/`shown`/`cap`, `notice`; exact decimal terms; outline/parts for large records; b-file cursors and typed errors; 10/page, 110 upstream anonymous paging cap |
| [HEPData](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/tools.py) | 9 tools: `search_records`, `get_record`, `list_tables`, `describe_table`, `get_table`, `get_record_exports`, `get_record_versions`, `get_jsonld`, `server_info`; record/table discovery + formats + versions/export links; 2 resources | Dictionaries with `source.url`, identifiers, version, raw/structured `data`; `search` page/size (≤100); recursion caps 20k chars / 200 items / 12 depth with explicit truncation markers; typed `ToolError` validation |
| [Materials Project](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py) | `search`, `fetch`, plus on `main` `fetch_many`, `fetch_all`, `get_phase_diagram_from_elements`; search/fetch by ID, formula, chemical system, or keywords; OpenAI-compatible pair | Typed `SearchOutput{results:[FetchResult]}` with `id`, `title`, `text`, canonical `url`, `metadata`; optional metadata fields; `fetch_many` input cap 100; no pagination/truncation envelope |
| [Wolfram Cloud](https://agenttools.wolfram.com/mcp) | 3 tools: `WolframContext`, `WolframLanguageEvaluator`, `WolframAlpha`; general semantic context, code evaluation, natural-language query; no typed database schema | MCP content array of text blocks; observed Markdown/XML-like `<result query url>` output for Alpha; no structured dataset/coverage fields observed; evaluator stateless |

### Trust, provenance, missing data, auth, hosting, clients

| Server | Trust / provenance / missing data | Auth and hosting model | Clients documented |
| --- | --- | --- | --- |
| [LMFDB](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/README.md) | Knowls for table/column docs; curated production-visible tables; no row provenance, snapshot, coverage, or trust field; NULL/empty SQL results; planner-estimate caveat | Unauthenticated Cloud Run Streamable HTTP; public read-only mirror creds; no OAuth/quota; stateless FastMCP | Claude.ai connectors, ChatGPT apps via Developer mode `NoAuth`, other Streamable HTTP clients |
| [OEIS](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md) | Every record/row has canonical OEIS URL; zero-hit vs too-many notices; scope limits (data line ~270 chars, anonymous paging 110, b-file read boundaries); typed throttling; CC BY-SA 4.0 | No API key/account; stdio + Streamable HTTP; auth default `none` with optional jwt/oauth; public third-party hosted instance shares 10 s upstream pace and 24 h/1 h/7 d caches | Claude Desktop, Cursor, VS Code, generic stdio/HTTP; registry active remote + npm |
| [HEPData](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/README.md) | Most responses carry `source.url`; DOI/location/resources/version; versions and exports separated; explicit truncation; `data_available`; no coverage claim; ToolError validation | No upstream auth; stdio default; local/central HTTP behind required opt-ins + reverse-proxy TLS/auth/rate-limit; PyPI + Docker; no public hosted endpoint documented | VS Code Copilot, Copilot CLI, Codex, Claude Code, Qwen Code, other stdio/HTTP clients |
| [Materials Project](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp) | `deprecated` and `theoretical` trust flags; experimental-match IDs (`linked_icsd_ids`, `linked_pf_ids`), canonical URL, robocrys text; missing via None/id-only fetch; no coverage/snapshot field | Requires `MP_API_KEY`; local FastMCP process via `uv`; transport args in source; no hosted public endpoint documented | Anthropic Claude Desktop, Google Gemini CLI, OpenAI Codex per official docs; reads as OpenAI-compatible search/fetch |
| [Wolfram Cloud](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud/) | Result URL and data-source/terms headers observed; no structured coverage/missing metadata observed; code evaluator stateless per description | Hosted unauthenticated Streamable HTTP at `agenttools.wolfram.com/mcp`; official registry entry; anonymous call succeeded; quota/billing not stated in guide | ChatGPT Web app, Claude.ai connector/custom connector, Claude Desktop, Claude Code, Anthropic API, Cursor, VS Code Copilot, Copilot CLI; other registries |

## Design lessons for Homology Atlas v0.1 (inference and judgment)

These are project-specific recommendations drawn from the observations above
and the settled map #76 direction. They are inference and judgment, not claims
that any external server prescribes this design for Homology Atlas.

1. **Keep typed domain tools and no generic SQL or code tool.** LMFDB's raw SQL
   surface is powerful, but the server must teach joins, warn about table
   sizes, qualify approximate row estimates, and rely on the model not to
   confuse SQL emptiness with mathematical absence ([LMFDB `server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
   Materials Project instead exposes a small `search`/`fetch` pair with schemas
   ([MP docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp)),
   and OEIS exposes six domain operations with recovery hints
   ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
   Recommendation: implement the planned four-operation envelope
   (`resolve_subject`, `read_homology`, `query_examples`, `expand_evidence`) or
   equivalent domain names, with narrow input schemas and typed outputs; do not
   add a SQL/query escape hatch or a Wolfram-style evaluator in v0.1. This
   directly supports map #76's "typed domain tools, never a generic SQL tool."

2. **Make coverage and status a typed, inline part of every mathematical
   result.** No peer reviewed here exposes assertion-level mathematical
   coverage. OEIS is closest with explicit query-scope notices and missing vs
   too-many distinctions ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md));
   HEPData exposes version and explicit truncation markers
   ([HEPData `limits.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/limits.py));
   LMFDB and Materials Project leave absence mostly to SQL NULL/empty results
   or optional fields ([LMFDB `server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py),
   [MP `_schemas.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py)).
   Recommendation: every group/homology result must carry structured coverage
   per theory, variant, aspect, and degree window using the glossary's coverage
   regimes, plus an explicit status for unlisted slots. Missing is never zero,
   never an omitted key that could be mistaken for zero, and never a bare empty
   list. Use typed status values rather than prose-only caveats. This is the
   central Homology Atlas requirement and is a judgment about what the atlas
   needs beyond peer practice.

3. **Separate the reasons a result may be empty or incomplete.** OEIS
   distinguishes no match from too many results, echoes the effective query,
   and warns when a run likely exceeds the data-line search scope
   ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md),
   [`data-line-limit.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/mcp-server/shared/data-line-limit.ts));
   HEPData marks truncated lists/text and preserves explicit validation errors
   ([HEPData `limits.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/limits.py)).
   Recommendation: `query_examples` should report the selected snapshot, the
   typed predicate/coverage regime, returned count, limit/truncation or cursor
   state, and a distinct outcome for no matches vs out-of-range/not-computed vs
   limit-truncated vs error. An empty query response must not read as a proof
   that no example exists, echoing the prior ICERM/LMFDB review's caution.

4. **Put canonical URLs inline and provenance on demand.** OEIS puts an
   oeis.org URL on every record and row ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md));
   Materials Project's `FetchResult` defaults a canonical Materials Project URL
   ([MP `_schemas.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py));
   HEPData attaches exact upstream source URLs and version/DOI metadata
   ([HEPData `models.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/models.py)).
   Recommendation: include the canonical Homology Atlas page URL on every
   space/mathematical result as map #76 requires, and expose citations,
   computations, snapshot metadata, and corpus hash through a dedicated
   on-demand tool such as `expand_evidence`. This matches the map's decision to
   omit provenance and corpus hash from default responses while keeping them
   natively reachable.

5. **Return structured results with declared output schemas, not stringified
   blobs.** OEIS defines Zod output schemas and structured enrichment
   ([`oeis-search-sequences.tool.ts`](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/src/mcp-server/tools/definitions/oeis-search-sequences.tool.ts));
   HEPData returns dictionaries with typed models
   ([HEPData `models.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/models.py));
   LMFDB returns JSON strings inside text results
   ([LMFDB `server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py)).
   Recommendation: give each Homology Atlas tool a real output schema with
   coverage/status/canonical URL as top-level typed fields, and keep any
   Markdown/readable rendering secondary. Prototype this against real ChatGPT
   and Claude connections, since client handling of structured content and tool
   result envelopes differs and Materials Project explicitly designs around
   OpenAI's tool shape ([MP docs](https://docs.materialsproject.org/services/ml-and-ai-applications/mcp)).

6. **Bound every read and make bounds visible; cache what repeats.** LMFDB caps
   inline rows/bytes/time and exports separately
   ([LMFDB `server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py));
   HEPData applies recursive truncation markers to large payloads
   ([HEPData `limits.py`](https://github.com/HEPData/hepdata-mcp/blob/3d0926e5f6c8514d538b21762f49caa0b43e2137/src/hepdata_mcp/limits.py));
   OEIS paces upstream requests and caches records/search/b-files
   ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
   Recommendation: bound `query_examples`, `read_homology`, and
   `expand_evidence` result sizes and D1 reads, use caching where the site's
   query conditions repeat, and expose limit/truncated/next-cursor fields in
   the result. Never silently shorten a list and let it look complete. This
   supports the map's "caching and bounded queries" and the documented D1 read
   budget.

7. **Public unauthenticated Streamable HTTP is viable; document the two
   priority clients concretely.** LMFDB and Wolfram Cloud both run
   unauthenticated hosted Streamable HTTP endpoints and provide explicit
   Claude and ChatGPT setup instructions
   ([LMFDB README](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/README.md),
   [Wolfram cloud guide](https://www.wolfram.com/ai/mcp/cloud/wolfram-mcp-cloud/));
   OEIS's hosted endpoint likewise has no required key
   ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
   Recommendation: keep the v0.1 Worker endpoint public and unauthenticated as
   settled, publish copyable Claude custom-connector and ChatGPT app setup
   (including ChatGPT Developer mode / plan caveats stated by LMFDB's README),
   and verify both in the prototype. A local stdio package is not required by
   this remote-client pattern or by the atlas's ChatGPT-then-Claude priority;
   the packaged local servers in HEPData and Materials Project exist for local
   data/compute or API-key reasons that Homology Atlas does not have.

8. **Use server instructions and tool descriptions for orientation and
   definitions, while keeping exposition separate from evidence.** LMFDB puts
   orientation, canonical joins, and naming quirks in server instructions and
   knowl discovery tools ([LMFDB `server.py`](https://github.com/AndrewVSutherland/lmfdb-mcp/blob/6ea80bdeeb1b3d1601ba6ac2a816fef8d0c48be2/server.py));
   Materials Project tells the model to `search` then `fetch`
   ([MP `server.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/server.py));
   OEIS includes recovery guidance in descriptions and `notice` fields
   ([OEIS README](https://github.com/cyanheads/oeis-mcp-server/blob/a02798c0b15aca2e8801fd9b98430829ada89bea/README.md)).
   Recommendation: keep concise server instructions that state the coverage
   semantics, "missing is never zero", and when to call `expand_evidence`; put
   units/notation/allowed filter values in tool descriptions and resolved
   subject definitions where needed. Do not let explanatory text count as
   mathematical evidence; keep citations/computations in the evidence response
   as the prior ICERM/LMFDB review recommends.

9. **Prefer typed trust flags to mostly-prose caveats.** Materials Project's
   `deprecated` and `theoretical` booleans show how a scientific database can
   expose trust-relevant state in machine-readable fields
   ([MP `_schemas.py`](https://github.com/materialsproject/api/blob/11c78af9404b7202eb731e53402d1d61fb015b87/mp_api/mcp/_schemas.py)).
   Recommendation: do not copy those exact fields, but make Homology Atlas's
   review state, release status, derivation marks, and gap kinds explicit typed
   fields in tool results, with definitions exposed through instructions or a
   small reference lookup. Typed fields are easier for an agent to respect than
   paragraphs of caveat, while still never claiming human review where none
   exists.

## Remaining uncertainty

- **LMFDB deployed revision and governance.** The live endpoint's tools and
  schemas match source at `6ea80bd`, but the endpoint does not report a source
  commit hash, and its `serverInfo.version` (`1.28.1`) appears to be an SDK
  version rather than a repository release. It is not verified that production
  runs exactly `HEAD`, how fresh the PostgreSQL mirror is, or whether the LMFDB
  project formally endorses the personal-account repository. Its absence from
  the official registry search is observed, but it may be listed in other
  directories.
- **LMFDB ChatGPT/Claude behavior.** Client setup claims in README were not
  exercised live in ChatGPT or Claude. ChatGPT connector availability and
  plan/developer-mode requirements may change.
- **Wolfram quotas and missing-data behavior.** A simple unauthenticated
  `WolframAlpha` call succeeded, but official guide pages fetched do not state
  anonymous quotas, billing, rate limits, or authentication requirements.
  Missing-data/error semantics for `WolframContext` and
  `WolframLanguageEvaluator` were not probed. Hosted Cloud MCP and local
  AgentTools tool sets differ; only the Cloud endpoint's three tools were
  verified live.
- **HEPData deployment.** The official repository and forum announcement
  establish project backing, but no public hosted MCP URL is advertised. It is
  unverified whether the HEPData project operates an internal/hosted instance
  behind an authenticated proxy, and its remote HTTP central-deployment mode
  was not tested. Its tool set may still evolve from the 0.2.1 MVP.
- **Materials Project version drift.** Official docs mark `fetch_many`,
  `fetch_all`, `get_phase_diagram_from_elements`, and `mpmcp` as in-development
  for the next release, while upstream `main` at `11c78af` already contains
  them. The exact released wheel contents beyond the docs and `v0.46.0` tag
  were not installed/tested. Its output schemas have no explicit coverage,
  snapshot, or truncation fields; whether production API responses carry
  additional trust metadata outside the MCP schema was not established.
- **OEIS hosted instance.** Source and registry establish the hosted URL and
  behavior, but the live hosted instance was not probed; runtime deployment
  may lag `a02798c`. Its documented limits (110-result anonymous cap, ~270
  character data-line matching, b-file part reads) are server/upstream
  descriptions, not independently audited here. ChatGPT connector behavior
  over Streamable HTTP is not explicitly documented in its README.
- **General registry scope.** Registry searches used text queries on
  2026-12-17 and checked `isLatest` entries; they do not prove absence from
  other MCP directories or unindexed deployments. Many other community
  mathematical/physics MCP servers exist, but only official or
  organisation-maintained/registry-listed servers with verifiable public
  sources were included here.
