# MCP production deployment

On 2026-12-21 the MCP server was applied to production from `impl/mcp-server`
at commit `7b061ce` plus the migration transaction fix, deployed as Worker
version `30d6f911-5b2c-4b66-889e-e7d9c143f0ef` at
`https://homology-db.homology-db.workers.dev/mcp`.

## Data changes

- `homology-db` (`DB`): applied `schema/projection.sql` DDL (17 queries, D1
  reported 3,114 rows written) and the 18,319-write delta from
  `/tmp/homology-db-old.sqlite3` to `/tmp/homology-db-v01.sqlite3`; projection
  version `mcp-projection/1`; remote `verify_v01.py --remote` OK; counts:
  212 metadata / 272 aliases / 1,069 tags / 19 families / 6,853 derivations /
  5,997 slots / 8 theorem metadata / 193 theorem applications /
  198 homotopy evidence / 23 trust checks; 31 incomplete rings.
- `homology-db-feedback` (`FEEDBACK_DB`): applied
  `schema/feedback-migration-mcp.sql`; unified `usage_events` has channel,
  action, client_family guards. Wrangler remote `--file` rejects explicit
  `BEGIN`/`COMMIT`; the committed migration now runs statements sequentially
  and the docs record the constraint.

## Verification

- Production calls through `tools/call` returned 200 for all 13 tools; invalid
  arguments returned structured `isError: true` with code `invalid_arguments`.
- omp harness mounted the production endpoint and called `read_groups` for
  `torus:2` degree 1 (rank 2, canonical URL); mounted server unmounted after.
- Analytics smoke wrote `mcp_agent` rows and one `web_human/query_run` row;
  `feedback_list.py` showed split reports; synthetic rows were deleted after.
- Remote `meta.rows_read` from `wrangler tail` for representative calls:
  `resolve_subject` 7, `search_spaces` 773, `query_spaces` 502, `read_groups`
  7, `read_homotopy` 7, `read_ring` 7, `read_steenrod` 8,
  `read_characteristic_classes` 8, `read_coverage` 7, `read_theorems` 16,
  `read_trust_checks` 100, `list_families` 19, `expand_evidence` 6. All under
  the 2,000-row investigation threshold; the 2-second soft target was met
  (observed Worker durations 179–190 ms).
- Cloudflare WAF returned 403 to Python urllib's default User-Agent on `/mcp`;
  a standard `curl` User-Agent passed. This is edge filtering, not the Worker
  Origin policy.
