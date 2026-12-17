# Feedback store

The feedback store is a separate D1 database, `homology-db-feedback`, bound to
the Worker as `FEEDBACK_DB`. It is not part of the canonical corpus database
(`DB`); the canonical store stays read-only. The contract is ADR 0013.

## Database

- **Name:** `homology-db-feedback`
- **Database id:** `a2b620c0-1368-4c59-a8ed-c7a2c3e61e22`
- **Region:** WEUR
- **Schema:** `schema/feedback.sql`
- **Binding:** `FEEDBACK_DB` in `wrangler.jsonc`

The schema has three tables: `feedback` (structured submissions), `thumbs`
(binary per-slot votes with one row per browser key) and `usage_events`
(count-only `query_run` events). No IP address, user-agent or session id is
stored.

## Apply the schema

Apply to the remote database:

```sh
npx wrangler d1 execute homology-db-feedback --remote --file=schema/feedback.sql
```

Apply to the local dev database:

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
- `POST /api/usage`, `{ "event": "query_run" }`: inserts one `usage_events` row. No query text or identifiers are accepted or stored.

Thumb deletes and usage events do not read `corpus_sha256`.

## Read the store

List structured feedback newest first, thumb counts by page, slot and context, and query-run totals overall and by day with `python3 scripts/feedback_list.py`. It runs three read-only `SELECT` queries against the remote `homology-db-feedback` database through Wrangler and prints an empty-state line when a table has no rows.
