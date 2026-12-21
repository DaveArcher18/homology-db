# MCP shared read seam and D1 projection

Owner decisions for the module seam shared by the site and the MCP server, recorded in [#85](https://github.com/DaveArcher18/homology-db/issues/85) on 2026-12-21 and checkpointed in `WORKSTATE.md` at commit `e834638` (2026-12-21). Prior decisions are in [MCP map decisions and handoff state](mcp-map-decisions.md).

## Deep-module seam (2026-12-21)

From [#85](https://github.com/DaveArcher18/homology-db/issues/85):

- Introduce a storage-agnostic domain/read module that owns canonical status/coverage rules and structured read shapes, with two narrow adapters: a corpus adapter for the build-time static site and a D1 adapter for the Worker/MCP routes.
- Static pages continue to build from `corpus/`; `lib/corpus.ts` (Node-only) and TeX/HTML rendering stay out of the Worker. MCP tool handlers remain thin transport adapters.
- No request-time page migration: static pages stay build-time corpus reads, not D1 reads; Node/Next/TeX presentation modules are not imported into the MCP Worker.

## Shared query logic (2026-12-21)

- Move `conditionSql` and `buildQuery` out of `worker/index.ts` into a shared server-side query module alongside the condition vocabulary in `lib/conditions.ts`, so `/api/query` and MCP `query_spaces` share one condition-to-SQL implementation.

## D1 metadata/search projection (2026-12-21)

- Add a small derived metadata/search projection in D1 for search and identity fields the site uses that are missing from `spaces`: at minimum `slug`, `name_tex`, `family`, `family_label`, aliases, `tags`, `topological_type`, and `dimension`, with normalized alias rows/index as needed.
- Populate the projection from `corpus/` in `scripts/import_corpus.py` and validate it with the data contract/import gate.
- Canonical mathematical tables stay untouched; no KV and no bundled snapshot. Exact column shapes belong in the handoff spec.
- Motivation from runtime research #78 cited on [#85]: D1 lacked the aliases, families, summaries, and tags used by site text search. Resolver behavior over these fields is fixed in [#84](https://github.com/DaveArcher18/homology-db/issues/84) (see [MCP map decisions and handoff state](mcp-map-decisions.md)).

## Related

- [MCP spec and handoff state](mcp-spec-handoff.md)
- [MCP map decisions and handoff state](mcp-map-decisions.md)
- [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md)
- [MCP analytics and privacy](mcp-analytics-privacy.md)
