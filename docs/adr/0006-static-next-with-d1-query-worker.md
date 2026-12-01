---
status: accepted
---

# Host v0.1 as static Next.js assets with one D1-backed query Worker

v0.1 is a hosted, read-only, queryable atlas. The decision order is: easiest to
maintain and extend, especially by an AI agent; cheapest to host on Cloudflare's
free tier; most performant in the browser. The corpus stays at its current 194
Conceptual spaces, and nothing in v0.1 writes to the data.

The site is built with **Next.js 16 App Router using `output: 'export'`**, and
deployed as **one Cloudflare Worker deployment containing two parts**: the static
export uploaded as Workers static assets, and a single `worker/index.ts` that
serves only the API path. D1 is bound to that Worker and to nothing else.

Request handling follows Cloudflare's asset-first rule: a request matching a file
in the assets directory is served without invoking the Worker; a request matching
no file invokes it. Only `/api/*` has no file, so only `/api/*` costs compute.

Search is deliberately two-tier:

- **Text and name search** runs in the browser over a build-time JSON index. A
  typo never reaches the network.
- **Structured filters** (degree, coefficient system, torsion, vanishing bounds)
  are sent to the Worker on explicit submit, answered from D1, and rendered from
  JSON. Filter shapes are decided by the query-surface tickets, not here.

The build and the Worker import the **same query module**, so the meaning of a
filter cannot drift between the pages and the search results.

## Alternatives considered

- **Astro with React islands** — wins the browser metric outright (0 KB
  JavaScript on a space page versus 173 KB gzip), and its `client:only` is the
  cleanest route to a later interactive renderer. Rejected on the first
  priority: Next ships first-party tooling aimed at the failure that dominates
  agent-authored work, namely an agent writing against an API it half-remembers.
- **Non-static Next.js on Cloudflare via vinext or the OpenNext adapter** —
  rejected because vinext reimplements the Next API surface and is in beta. Under
  it, the version-matched documentation, the managed `AGENTS.md` block, and
  `next upgrade --agent` all describe a runtime that is not running. The tooling
  advantage is the reason for choosing Next, so trading it away defeats the
  decision. Every page view would also consume the metered request allowance.
- **Railway with Postgres** — rejected. Railway's free plan is one dollar of
  credit per month, which does not sustain an always-on Next server; the real
  floor is five dollars a month plus a database to operate. D1 is unreachable
  from Railway except through Cloudflare's public REST API with a stored token,
  so this path also reverses the SQLite decision.
- **Static export with a browser-only JSON index and no runtime database** —
  rejected because it postpones the database instead of using it, which is the
  adapter story this project deliberately refuses.

## Consequences

- **Cost stays at zero until the corpus grows.** Static asset requests are free
  and unmetered; only `/api/*` is metered. The measured free-tier ceilings are
  20,000 static files per Worker version at roughly 5.3 files per space route,
  500 MB per D1 database, 100,000 Worker requests per day, 5,000,000 D1 rows read
  per day, and 100,000 D1 rows written per day. The corpus reaches the file
  ceiling at roughly 3,000 spaces and needs the paid plan at 10,000.
- **The static-export subset is a standing rule.** No dynamic routes without
  `generateStaticParams`, no request-reading route handlers, no `cookies()`, no
  `redirects`/`rewrites`/`headers`, no ISR, no Server Actions, no default image
  optimizer. Redirects for the eventual GitHub Pages cutover live in Cloudflare
  configuration rather than the repository.
- **D1 is private by construction.** It has no public address and no credential
  the browser can hold; only a Worker deployed with the binding can query it.
- **The query seam is justified by two callers, not by a hypothetical future.**
  The build and the Worker both need one definition of what a filter means.
  Migration away from Cloudflare is nonetheless expected rather than
  speculative: the corpus is intended to outgrow SQLite, and the seam is what
  makes that a one-sided edit. The interface must therefore be expressed in
  domain terms, not in SQL.
- **Failures must be typed, never rendered as absence.** A D1 quota, timeout, or
  outage produces an error surface that says the query is unavailable. It is
  never displayed as an empty result, because an empty table reads as "no such
  space" — the interface form of turning absent data into a mathematical zero.
- **Observability is part of v0.1, not an afterthought.** The Worker records
  structured events including D1 `rows_read`, latency, and a stable error code
  per failure, so that upgrade timing and effort allocation are read from data.
  The storage location for those events is not yet decided; page data is
  read-only, which does not by itself settle where telemetry lives.
- **The payload cost is accepted.** Every static route carries the Next runtime,
  measured at 173 KB gzip on a space page. This is the price of the tooling
  advantage and is bounded by the size of the pages.

## Open verification

- That identifiers containing colons, such as `torus:2`, survive the assets
  router as path segments. Next decodes them correctly; the assets layer is
  untested.
- The exact `wrangler` configuration for static assets plus a Worker script on a
  single deployment, and the behaviour of unmatched paths.
- The free-tier allowances for Workers logs and page analytics, before the
  observability design depends on them.
