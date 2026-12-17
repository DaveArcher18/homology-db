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

The routes and payload validation are documented with the endpoints ticket.
Writes go only to `FEEDBACK_DB`.
