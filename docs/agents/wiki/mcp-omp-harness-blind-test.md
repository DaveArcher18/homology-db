# MCP omp-harness blind test

Evidence comment on [#83](https://github.com/DaveArcher18/homology-db/issues/83) dated 2026-12-21, run against the deployed scratch connector prototype at `https://homology-db-mcp-connection-prototype.homology-db.workers.dev/mcp` (deployed 2026-12-21 after #81 resolution; see [MCP map decisions and handoff state](mcp-map-decisions.md)). It was an additional blind-harness check, not the ChatGPT/Claude connector run the ticket asks for.

## Recipe

The mount and unmount commands recorded on [#83](https://github.com/DaveArcher18/homology-db/issues/83):

```sh
o2ctl mcp mount homdb-blind \
  --url https://homology-db-mcp-connection-prototype.homology-db.workers.dev/mcp \
  --transport http --timeout 30
# later:
o2ctl mcp unmount homdb-blind
o2ctl mcp list
```

The mount succeeded first try: `mounted homdb-blind (http, connected): 1 tool`, exposed as `mcp__homdb_blind_read_homology`. Connection over HTTP/SSE was clean (HTTP 200, `text/event-stream`), with no auth or headers required.

## Observed results (2026-12-21)

Exercised calls, as recorded on [#83](https://github.com/DaveArcher18/homology-db/issues/83):

- Degrees 0, 1, and 2 returned rank 1, 2, and rank 1 groups respectively, matching the 2-torus and the tool description.
- Degrees 5 and -1 returned `status: "no_group_row"`, `group: null`, with an explicit note that absence of a group row is not a zero group.
- Five invalid invocations (unknown `canonical_id`, missing `degree`, degree 1001, non-integer degree, no arguments) were rejected client-side by the harness schema before reaching the server.
- The tool description matched valid responses.
- Cleanup: `o2ctl mcp unmount homdb-blind` succeeded (`unmounted homdb-blind`); `o2ctl mcp list` afterward returned `No MCP servers`.

## Limits of this evidence

- ChatGPT and Claude paid accounts were unavailable on 2026-12-21, so only the omp harness was exercised. As recorded on [#83](https://github.com/DaveArcher18/homology-db/issues/83), this is additional evidence only and #83 remains open for real ChatGPT/Claude connector runs or an owner decision that the omp check suffices.
- The prototype returned `no_group_row` above the coverage bound rather than a coverage-licensed zero; the final response contract in [#84](https://github.com/DaveArcher18/homology-db/issues/84) resolves this with explicit status semantics (see [MCP map decisions and handoff state](mcp-map-decisions.md)).
- The prototype tool is fixed to HZ cohomology of `torus:2`, so this check does not exercise the final tool surface, the 256 KiB cap, or the 2-second target (see [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md)).
- Invalid-argument checks happened client-side at the harness schema, so they did not test server-side validation.

## Update (2026-12-21, later same day)

- The owner accepted this omp-harness evidence in place of real paid ChatGPT/Claude connector runs; [#82](https://github.com/DaveArcher18/homology-db/issues/82) and [#83](https://github.com/DaveArcher18/homology-db/issues/83) were closed, and the scratch Worker `homology-db-mcp-connection-prototype` was deleted (remote HTTP 404; wrangler reports the Worker absent). Map [#76](https://github.com/DaveArcher18/homology-db/issues/76) closed the same day; see [MCP spec and handoff state](mcp-spec-handoff.md).

## Superseded

- The first limits bullet above ("#83 remains open for real ChatGPT/Claude connector runs or an owner decision that the omp check suffices") is superseded by the 2026-12-21 closure update: the owner decision was made in favor of the omp evidence and #83 is closed.

## Related

- [MCP spec and handoff state](mcp-spec-handoff.md)
- [MCP map decisions and handoff state](mcp-map-decisions.md)
- [MCP runtime, transport, and abuse limits](mcp-runtime-limits.md)
- [MCP shared read seam and D1 projection](mcp-shared-read-seam.md)
- [MCP analytics and privacy](mcp-analytics-privacy.md)
