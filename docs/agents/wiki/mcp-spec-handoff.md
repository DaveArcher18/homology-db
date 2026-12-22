# MCP spec and handoff state

Closure record for map [#76](https://github.com/DaveArcher18/homology-db/issues/76) and its destination ticket [#87](https://github.com/DaveArcher18/homology-db/issues/87), recorded 2026-12-21.

On 2026-12-22 the documentation collapse condensed `docs/architecture/mcp-server.md` to the current contract; the original 2,256-line decision-complete spec remains in git at commit `fc27de0`.

## Spec (2026-12-21)

- Branch `spec/mcp-server`, commit `fc27de0`, file `docs/architecture/mcp-server.md` (2,256 lines, dated 2026-12-21). It is the decision-complete specification assembling decisions from tickets [#77](https://github.com/DaveArcher18/homology-db/issues/77)–[#86](https://github.com/DaveArcher18/homology-db/issues/86): the 13-tool contract (`resolve_subject`, `search_spaces`, `query_spaces`, `read_groups`, `read_homotopy`, `read_ring`, `read_steenrod`, `read_characteristic_classes`, `read_coverage`, `read_theorems`, `read_trust_checks`, `list_families`, `expand_evidence`; no `read_homology`, no four-tool parity claim), response grammar and worked examples, shared domain seam and D1 projection, runtime/transport/rate limits with the 256 KiB cap retained and 2-second soft target, unified analytics and exact `/privacy/` copy, client compatibility and prototype evidence, verification plan, and handoff plan/risks.
- Scope: hosted public unauthenticated read-only `/mcp` on the existing Cloudflare Worker against live canonical D1 `DB`, data-level parity with the site, no page chrome, no feedback, typed domain tools only.

## Closure state (2026-12-21)

- Tickets [#82](https://github.com/DaveArcher18/homology-db/issues/82) and [#83](https://github.com/DaveArcher18/homology-db/issues/83) were closed with owner acceptance of the blind omp-harness evidence in place of paid ChatGPT/Claude runs (see [MCP omp-harness blind test](mcp-omp-harness-blind-test.md)).
- The scratch Worker `homology-db-mcp-connection-prototype` was deleted (remote HTTP 404; wrangler reports the Worker absent).
- Ticket [#87](https://github.com/DaveArcher18/homology-db/issues/87) was resolved with the spec pointer, verification checks, and flagged risks; map [#76](https://github.com/DaveArcher18/homology-db/issues/76) closed 2026-12-21 with every child ticket resolved (#77–#87).
- Verification checks recorded by main: `python3 scripts/line_budget.py` -> 10,759 lines across 83 files, largest 482/500; `python3 scripts/file_map.py --check` -> 100 files, all mapped; `python3 scripts/smoke_build.py` -> 19 pages OK, 6 banned words absent, raw math absent.
- Implementation beyond the prototype is handed off via the spec; no implementation code was added under map #76.

## Flagged implementation risks and gaps (from spec §9.3–§9.4, 2026-12-21)

- Ring completeness is hardcoded complete in D1 and the site assumes it; the importer must map `cohomology.complete` to `(multiplication_complete, omitted_products)` with a 31-row D1 delta, and MCP never infers zero from an incomplete ring.
- Derived projection tables beyond the [#85](https://github.com/DaveArcher18/homology-db/issues/85) minimum (`theorem_metadata`, `theorem_applications`, `trust_checks`, `group_derivations`, `steenrod_slots`, `homotopy_evidence`) are required to serve theorems, trust checks, derivation methods, Steenrod slots, and homotopy evidence without Node/corpus reads.
- Real ChatGPT/Claude paid-account behavior is unverified; the owner accepted the omp-harness evidence. The 256 KiB cap exceeds Claude's ~150,000-character hosted tool-result limit; keep defaults well below ~100k characters and measure largest payloads.
- Periodic derivation is limited to `read_groups` from stored coverage and window representatives; `query_spaces` and `search_spaces` read stored rows only (periodic-aware queries remain out of scope).
- Browse-group vs mathematical family naming keeps the settled `list_families` tool and D1 `family`/`family_label` fields for data-contract continuity; reader-facing prose states browse-group metadata; a rename is separate open work.
- Other risks in §9.3: D1 write budget for projection + analytics (~20k–22k writes estimated), stateless legacy attribution loses `clientInfo`, Workers Free 10 ms CPU on the worst space, approximate Rate Limiting binding, origin validation defaults vs Claude's undocumented Origin, projection drift, and bundle size/startup.

## Related

- [MCP map decisions and handoff state](mcp-map-decisions.md)
- [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md)
- [MCP shared read seam and D1 projection](mcp-shared-read-seam.md)
- [MCP analytics and privacy](mcp-analytics-privacy.md)
- [MCP omp-harness blind test](mcp-omp-harness-blind-test.md)
