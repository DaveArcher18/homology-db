# Feedback store, API and widgets

Status: accepted. 2026-12-15. Resolves Wayfinder ticket #62 under map #61.

## 0. Why this needed a decision

The atlas is read-only and carries no user signal. The maintainer wants two
different things: **is it being used?** and **do people like using it, and how
else would they use it?**

Cloudflare Web Analytics answers the first for page views and visits, cookieless
and without a consent banner. It has no custom events and cannot record a button
click, so query runs need one small event of our own. Feedback needs a private
store the maintainer can read, separate from the canonical corpus database so the
atlas stays read-only.

## 1. Storage: a separate database

Feedback lives in a second D1 database, `homology-db-feedback`, bound as
`FEEDBACK_DB`. The canonical `DB` is read-only and is touched only to read
`meta.corpus_sha256` when stamping a row.

Three tables:

```sql
CREATE TABLE feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  intent TEXT NOT NULL CHECK (intent IN ('correction','request','review','question')),
  message TEXT NOT NULL,
  name TEXT,
  email TEXT,
  page TEXT NOT NULL,
  space_id TEXT,
  slot TEXT,
  context TEXT,
  corpus_sha256 TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE thumbs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id TEXT NOT NULL,
  page TEXT NOT NULL,
  space_id TEXT,
  slot TEXT NOT NULL,
  context TEXT NOT NULL DEFAULT '',
  vote TEXT NOT NULL CHECK (vote IN ('up','down')),
  corpus_sha256 TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (client_id, page, slot, context)
);

CREATE TABLE usage_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event TEXT NOT NULL CHECK (event IN ('query_run')),
  created_at TEXT NOT NULL
);
```

`corpus_sha256` is nullable: the Worker stamps it from `meta`, and absence is
recorded as unknown rather than guessed. No IP address, user-agent or session id
is stored. Rows are kept until deleted; there is no expiry cron. `client_id` is a
random UUID kept in the browser's localStorage; it identifies a browser for
dedupe, not a person.

## 2. API and validation

Two same-origin, JSON-only POST routes; no CORS headers.

- `POST /api/feedback` with a `kind`:
  - `kind: "thumb"` — `client_id`, `page`, optional `space_id`, `slot`, optional
    `context`, `vote` (`"up"`, `"down"`, or `null` to clear). Upserts on the
    unique key, or deletes the row when `vote` is null.
  - `kind: "structured"` — `intent`, `message`, optional `name`, optional
    `email`, `page`, optional `space_id`, `slot`, `context`, and a hidden
    `website` honeypot that must be empty.
- `POST /api/usage` — `{ "event": "query_run" }`. No query text, no identifiers.
  It fires once per query run attempt, including a shared-URL auto-run.

Success is `{ "ok": true }`; errors are 4xx/5xx with `{ "error": "..." }`.
Validation: intent allowlist; message 1–4,000 characters; name ≤ 200; email
≤ 254 with a loose format check; slot allowlist; context ≤ 100; page ≤ 300;
`client_id` must be a UUID. No Turnstile, accounts or rate limiting in v1 — a
honeypot and length caps first; if spam appears, add Turnstile then.

## 3. Slots and context

A thumb is a binary vote on a slot. The page path always identifies the page.
Slots, in stable id form:

- **Space page**: `space:homotopy` (no context); `space:groups`, `space:ring`,
  `space:products`, `space:steenrod`, `space:classes`, `space:sources` (context
  is the selected theory id, e.g. `HF_2`). A slot appears only where its section
  renders. There is no page-level thumb on space pages; the footer feedback link
  covers general page feedback.
- **Spaces index**: `spaces:search`, `spaces:browse`, `spaces:results`.
- **Query**: `query:builder`, `query:results` (once a query has run).
- **Theorems**: `theorem:<id>`, one per entry.
- **Home**: `home:page`; **Trust**: `trust:page`.

Thumb behaviour: tiny ghost-style thumbs-up / thumbs-down icons at the right
edge of the section heading, only where the section renders. No visible text, no
popup, no toast, no thank-you. The clicked icon gets a subtle active fill;
clicking the other icon switches the vote; clicking the active icon clears it.
`aria-label` and `title` for accessibility. A vote is remembered in localStorage
with the random `client_id`. Nothing is counted or shown publicly.

Structured form: `/feedback/` with the four intents, message, optional name and
email (used only for a reply, never shown publicly), a read-only context line
from the link (`page`, optional `space`, `slot`, `context`, optional `intent`
preselection), the hidden honeypot, and inline confirmation/error states — no
modal or popup. Failure keeps the typed text; success shows a short inline
confirmation and clears the message field. Every page carries a "Send feedback"
link in the footer, pre-filled with the current page path.

## 4. Footer, contact and privacy

The footer on every page carries:

- **Feedback and contact**: "Send feedback" → `/feedback/`; the contact email
  `davidmb2018@gmail.com` as a `mailto:` link; the GitHub repository link
  (`https://github.com/DaveArcher18/homology-db`).
- **Trust and privacy**: links to `/trust/` and `/privacy/`. The privacy note is
  reachable only from the footer — it is not a top-level tab and is not linked
  from Trust or the form.
- **Attribution**: data from `cohomology-tables` (CC0-1.0); code MIT.

The footer does not repeat trust cautions. "Unknown, missing and not-computed
states are never treated as zero" stays on Trust; "No human review yet" stays on
Trust and the space-page top line. Repeating defensive copy everywhere was
rejected: it reads as noise, not honesty. (This is a signal for the copy style
guide.)

The privacy note at `/privacy/` states: Cloudflare Web Analytics is cookieless
(page views and visits only, no cookies or personal data; the beacon may be
blocked by ad blockers; dashboard data is kept six months); feedback rows hold
what was submitted, including optional name/email, are readable only through
authenticated Wrangler/CLI, and are never shown publicly; thumb votes hold the
random local `client_id`, page, slot, context, vote and timestamps; usage events
hold the event name and timestamp only; there are no ads or third-party sharing;
deletion of a feedback submission or its contact field can be requested by email
or GitHub issue. Deleting a thumb vote is done by clearing site data in the
browser; it carries nothing identifying.

## 5. Consequences and risks

- The canonical store remains read-only; feedback cannot affect corpus hashes or
  queries.
- No spam protection beyond the honeypot and caps until real spam appears.
- No admin UI or notifications; the maintainer reads `FEEDBACK_DB` with the CLI.
- The contact email is public in the footer; it may attract scrapers, accepted
  in exchange for a clear deletion route.
- The footer must not become a second Trust page; cautions live where they are
  relevant.

## Amendment, 2026-12-16

ADR 0014 moves section provenance behind a single click and retires the
`space:sources` thumb slot. The space-page slots are `space:homotopy`,
`space:groups`, `space:ring`, `space:products`, `space:steenrod` and
`space:classes`; the disclosure is not a thumb target.
