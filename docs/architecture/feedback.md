# Feedback store and aggregate analytics

The feedback store is a separate D1 database, `homology-db-feedback`, bound to
the Worker as `FEEDBACK_DB`. It is not part of the canonical corpus database
(`DB`); the canonical store stays read-only. The contract is ADR 0013, with the
unified MCP analytics schema specified in `docs/architecture/mcp-server.md` §6.

## Database

- **Name:** `homology-db-feedback`
- **Database id:** `a2b620c0-1368-4c59-a8ed-c7a2c3e61e22`
- **Region:** WEUR
- **Schema:** `schema/feedback.sql` (fresh database) and
  `schema/feedback-migration-mcp.sql` (existing database)
- **Binding:** `FEEDBACK_DB` in `wrangler.jsonc`

The schema has three tables: `feedback` (structured submissions), `thumbs`
(binary per-slot votes with one row per browser key) and `usage_events`
(unified count-only events for human query runs and MCP tool calls). Each
`usage_events` row has `channel`, `action`, optional low-cardinality
`client_family` and `created_at`:

- `channel = 'web_human'`, `action = 'query_run'`, `client_family IS NULL`.
- `channel = 'mcp_agent'`, `action` one of the 13 registered tool names, and
  `client_family` in `claude`, `chatgpt`, `other`, `unknown`.

No query arguments, prompts, outputs, IP address, user-agent, session id or raw
client name is stored in `usage_events`. Human page views remain with
Cloudflare Web Analytics and are not copied into this store.

## Apply or migrate the schema

For a fresh database, create the tables with `schema/feedback.sql`:

```sh
npx wrangler d1 execute homology-db-feedback --remote --file=schema/feedback.sql
```

For an existing database that still has the single-column `usage_events`
table, apply the migration once. It rebuilds `usage_events`, copies every
existing `query_run` row to `web_human` preserving id and timestamp, and
leaves `feedback` and `thumbs` untouched:

```sh
npx wrangler d1 execute homology-db-feedback --remote --file=schema/feedback-migration-mcp.sql
```

Wrangler's remote `d1 execute --file` rejects explicit `BEGIN`/`COMMIT`
statements, so the migration file runs its four statements in sequence. Check
the table shape and counts immediately after applying. Apply it immediately
before, or in the same change window as, deploying the Worker that writes the
unified schema. The previous Worker's `/api/usage` insert names the removed
`event` column, so the window should be short. Test the migration locally
against a copy first; see `tests/test_feedback_schema.py`.

For local development:

```sh
npx wrangler d1 execute homology-db-feedback --local --file=schema/feedback.sql
```

## Check the tables

```sh
npx wrangler d1 execute homology-db-feedback --remote \
  --command "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
```

The result lists `feedback`, `thumbs` and `usage_events`. The canonical
`verify_v01.py --remote` check still covers `DB` only and must remain OK.

## Worker API

Both routes are same-origin JSON-only `POST`s with no CORS headers. Success is
`{ "ok": true }`; invalid input or method returns 4xx with `{ "error": "..." }`.
`DB` is read only for `meta.corpus_sha256` to stamp rows, or `null` if absent.

- `POST /api/feedback`, `kind: "thumb"`: `client_id` (UUID), `page` (1–300),
  optional `space_id`, allowlisted `slot` (`space:homotopy`, `space:groups`, `space:ring`, `space:products`, `space:steenrod`, `space:classes`, `spaces:search`, `spaces:browse`, `spaces:results`, `query:builder`, `query:results`, `theorem:<id>`, `home:page`, `trust:page`), optional `context` (≤100), and `vote` (`"up"`, `"down"`, or `null` to clear). A vote upserts on `(client_id, page, slot, context)`; `null` deletes the row.
- `POST /api/feedback`, `kind: "structured"`: `intent` in `correction`, `request`, `review`, `question`; `message` (1–4,000 chars); optional `name` (≤200), `email` (≤254, loose format), `space_id`, allowlisted `slot`, `context` (≤100); `page` (1–300); hidden `website` must be empty. Inserts into `feedback`.
- `POST /api/usage`, `{ "event": "query_run" }`: inserts one `usage_events` row with `channel = 'web_human'`, `action = 'query_run'` and `client_family = NULL`. No query text or identifiers are accepted or stored.

Thumb deletes and usage events do not read `corpus_sha256`.

The MCP endpoint at `/mcp` writes to the same `usage_events` table with
`channel = 'mcp_agent'`: one row per registered `tools/call` that reaches tool
dispatch after rate limiting, including tool-level argument and domain errors.
It does not write rows for `initialize`, `tools/list`, discovery,
notifications, unknown tools, rate-limit 429 responses or log-only events. An
analytics write failure is logged and never changes the tool response.

## Read the store

`python3 scripts/feedback_list.py` runs three read-only `SELECT` queries
against the remote `homology-db-feedback` database through Wrangler and prints
four sections in order:

- `== Feedback ==` — structured submissions newest first.
- `== Thumbs ==` — thumb counts by page, slot and context.
- `== Query runs ==` — `web_human`/`query_run` totals overall and by day.
- `== MCP tool calls ==` — `mcp_agent` total, counts for each client family
  (`claude`, `chatgpt`, `other`, `unknown`, including zeros), calls per tool
  alphabetically and calls per day descending.

Each empty section prints its explicit empty-state line.
