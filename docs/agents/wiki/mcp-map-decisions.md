# MCP map decisions and handoff state

Map [#76](https://github.com/DaveArcher18/homology-db/issues/76) — remote read-only MCP server for the homology atlas — was charted on 2026-12-17. This page records the decisions made under it and the state of the handoff; runtime details live in [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md), the module seam in [MCP shared read seam and D1 projection](mcp-shared-read-seam.md), and analytics in [MCP analytics and privacy](mcp-analytics-privacy.md).

## Settled scope (2026-12-17)

From map [#76](https://github.com/DaveArcher18/homology-db/issues/76): a hosted remote MCP endpoint on the existing Cloudflare Worker, public and unauthenticated in v0.1, strictly read-only against the live canonical D1 store (`DB`) with no bundled snapshot. Data-level parity with the site (spaces, families, text search, shipped query conditions, all seven theories' groups, rings, Steenrod operations, characteristic classes, homotopy and π₁, coverage, provenance/citations, curated theorems, trust checks), no page chrome, no feedback through MCP. Typed domain tools only, never generic SQL; coverage and status inline on every mathematical result, missing is never zero, canonical space URL inline, provenance and corpus hash on demand. Out of scope: write tools, OAuth/API keys/quotas, local stdio, structured-filter expansion (#28), periodic-aware queries, page rendering, corpus corrections, renaming.

## Research inputs (resolved 2026-12-17)

- [#77](https://github.com/DaveArcher18/homology-db/issues/77) client requirements and [#78](https://github.com/DaveArcher18/homology-db/issues/78) Worker runtime/D1 budget are recorded in `docs/research/mcp-client-requirements.md` and `docs/research/mcp-worker-runtime.md`; the three research branches were consolidated into `mcp-project` by merge `33cde15` on 2026-12-17.
- [#79](https://github.com/DaveArcher18/homology-db/issues/79) peer-server review is `docs/research/math-db-mcp-servers.md` on branch `research/math-db-mcp-servers` at `9b40fe4` (2026-12-17). Its design lessons: distinct typed missing/truncation/error states, declared output schemas, visible bounds and cursors, canonical URLs on every record, provenance on demand.
- A naming note from `research/corpus-naming` at `88e3550` (cited in [#84](https://github.com/DaveArcher18/homology-db/issues/84), comment 2026-12-20) separates canonical `id`, display `name`/`name_tex`, route `slug`, aliases, and tags; IDs stay stable and tags are not identifiers. Web search covers name, id, and aliases, not slug or tags.

## Tool surface and response contract (#84, resolved 2026-12-21)

Owner decisions recorded in [#84](https://github.com/DaveArcher18/homology-db/issues/84) on 2026-12-21:

- **Tool surface:** keep the domain-shaped core (`resolve_subject`, `search_spaces`, `query_spaces`, `expand_evidence`) and add explicit aspect-specific typed reads: `read_groups`, `read_homotopy`, `read_ring`, `read_steenrod`, `read_characteristic_classes`, `read_coverage`, `read_theorems`, `read_trust_checks`, plus `list_families`. Do not widen `read_homology` to carry other aspects and do not claim four-tool parity; the connection prototype's single `read_homology` tool is evidence only, not a final tool name. This closes the parity gap surfaced by the tool-surface prototype on 2026-12-20 (`prototype/mcp-tool-surface` at `3245f81`, commit `9da3e16` correcting missingness wording, commit `7663c16` initial prototype).
- **Resolver/identity:** exact canonical `id` first (case-sensitive), then conservatively normalized names/aliases (trim, collapse whitespace, Unicode NFC, case-insensitive); return canonical id, display name, canonical URL, and how the match was made. Multiple matches return explicit ambiguity and all candidates; never silently pick one. No source IDs in v0.1 without a concrete import; tags are metadata/filter material only, slug is routing not identity.
- **Response grammar:** one canonical domain vocabulary matching the D1/glossary shape: `space` with `id`, display `name`, `canonical_url` (and canonical URL on every listed record); inline `coverage` with `kind`, `through_degree`, `vanishes_above`, `period`, `detail` or explicit absence; groups as `rank` plus `torsion` array (explicit `[]` when known nontorsion). Status values: stored/`recorded`, `known_zero_by_coverage`, `unknown_not_asserted`, `derived_periodic`, and homotopy statuses `computed`, `known_by_theorem`, `vanishing_by_theorem`, `not_finitely_generated`, `over_budget`, `not_computed`; lookup failures are explicit, never a mathematics value.
- **Aspect details:** homotopy preserves named-group kind/fields and never invents a group when status lacks one; rings expose `multiplication_complete` and `omitted_products` (`zero`/`unknown`), never inferring zero from an incomplete record; Steenrod distinguishes recorded zero image from unknown/unasserted slot; absence of characteristic classes is not zero. Citations, computations, derivation methods, source locators, corpus snapshot/hash are omitted by default and available via `expand_evidence`; review/trust metadata via `read_trust_checks`.
- **Degrees, paging, schemas:** explicit `theory_id` and `variant` required for group reads (no hidden first-theory default); require a degree or bounded range (cap 20 degrees per call); query/search results are bounded pages with `truncated`/`has_more` (default limit ~50, max 200); tools declare `outputSchema` and return `structuredContent` plus a JSON text fallback.
- **Wording:** owner confirmed a clearer ticket distinction between a "coverage-licensed zero" and an "unknown/not asserted" slot would have prevented earlier prototype confusion.

## Handoff state (recorded 2026-12-21)

Recorded in `WORKSTATE.md` commits `7f592ce` (runtime/tool-surface), `20bab9e` (rate-limit verification), and `e834638` (shared-seam and analytics) on `mcp-project`, all dated 2026-12-21:

- Resolved and indexed on map #76: #80, #81, #84, #85, #86, and research #77–#79.
- Prototypes: `prototype/mcp-tool-surface` at `3245f81` (2026-12-20, tool-surface artifact `prototypes/mcp-tool-surface.html`); `prototype/mcp-connection` at `af79d12` (2026-12-20; initial spike `af8709f`; README, isolated Worker/config in `prototype/mcp-connection/`). The connection spike's first result used an invalid canonical URL (`torus%3A2`); `af79d12` fixed it to the corpus slug `torus-2`.
- Scratch connector prototype deployed 2026-12-21 at `https://homology-db-mcp-connection-prototype.homology-db.workers.dev/mcp` (public, unauthenticated, one `read_homology` tool over production `DB`; deploy evidence on [#82](https://github.com/DaveArcher18/homology-db/issues/82)).
- Still open: [#83](https://github.com/DaveArcher18/homology-db/issues/83) real ChatGPT/Claude connector runs (the 2026-12-21 omp-harness blind check is additional evidence only; see [MCP omp-harness blind test](mcp-omp-harness-blind-test.md)); [#82](https://github.com/DaveArcher18/homology-db/issues/82) cleanup includes deleting the scratch Worker after connector checks (`npx wrangler delete --name homology-db-mcp-connection-prototype --config wrangler.jsonc` from `prototype/mcp-connection` on branch `prototype/mcp-connection`).
- [#87](https://github.com/DaveArcher18/homology-db/issues/87) is blocked only by #82 and #83. Implementation beyond the prototype is handed off once the map clears.

## Closure (recorded 2026-12-21, later same day)

- [#82](https://github.com/DaveArcher18/homology-db/issues/82) and [#83](https://github.com/DaveArcher18/homology-db/issues/83) closed with owner acceptance of the blind omp-harness evidence; the scratch Worker `homology-db-mcp-connection-prototype` was deleted (remote HTTP 404; wrangler reports the Worker absent).
- The decision-complete spec was committed on branch `spec/mcp-server` at `fc27de0` in `docs/architecture/mcp-server.md` (2,256 lines), and [#87](https://github.com/DaveArcher18/homology-db/issues/87) was resolved with the spec pointer, verification checks, and flagged risks.
- Map [#76](https://github.com/DaveArcher18/homology-db/issues/76) closed 2026-12-21 with every child ticket #77–#87 resolved; implementation beyond the prototype is handed off via the spec. See [MCP spec and handoff state](mcp-spec-handoff.md) for the spec pointer and flagged risks.

## Superseded

- The handoff-state statements above that [#83](https://github.com/DaveArcher18/homology-db/issues/83) and [#82](https://github.com/DaveArcher18/homology-db/issues/82) were "still open", and that [#87](https://github.com/DaveArcher18/homology-db/issues/87) "is blocked only by #82 and #83", are superseded by the 2026-12-21 closure note.

## Related

- [MCP spec and handoff state](mcp-spec-handoff.md)
- [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md)
- [MCP shared read seam and D1 projection](mcp-shared-read-seam.md)
- [MCP analytics and privacy](mcp-analytics-privacy.md)
- [MCP omp-harness blind test](mcp-omp-harness-blind-test.md)
