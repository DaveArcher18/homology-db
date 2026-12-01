# Cloudflare free tier for a read-only D1-backed atlas

Date: 2026-11-17

Status: primary-source research note. Every number below is taken from
`developers.cloudflare.com`; secondary sources (Cloudflare blog posts, forum
answers) were deliberately excluded. Where the documentation is silent or
contradicts itself, that is recorded in
[Unknowns / could not verify](#unknowns--could-not-verify) rather than filled in
from memory.

Question asked: what does the Cloudflare **free** tier actually allow for a small
read-only query workload backed by D1, where the dataset is 194 spaces, about
11,000 homology assertions, and 1,374 ring records, queries are structured
filters returning tens of rows, and pages are statically generated?

## Summary: the limits that actually bind

1. **Rows read per day, 5 million** is the only D1 number that could plausibly
   bind, and even a full table scan of the whole assertion table per query —
   with no index — leaves roughly 450 queries per day before the free tier
   refuses to serve. With any usable index the budget is far larger.
2. **The 50-queries-per-Worker-invocation cap (Free)** bites before the row
   budget does if querying happens at request time: 50 queries per request means
   a page can afford at most 50 D1 round trips, not 50,000.
3. **Static asset requests are free and unlimited** on both Workers and Pages,
   so serving the generated pages does not consume the 100,000/day Workers
   request allowance. Only requests that actually invoke Worker code do.
4. **Exceeding a daily D1 limit is a hard failure, not an empty result.** D1
   throws an error whose message names the exhausted limit. A UI that renders
   "no matching assertions" on a failed query would be lying, and the docs give
   the exact strings to distinguish the two cases.
5. **A CI/build step can read D1** through the REST API or `wrangler d1 execute
   --remote`, authenticated by an API token with `D1 Read`. Those queries count
   as billable/limited usage exactly like Worker queries, and the Cloudflare API
   as a whole allows 1,200 requests per five minutes per user.

## 1. D1 free-plan limits

Source: [D1 Limits](https://developers.cloudflare.com/d1/platform/limits/)
(page last updated 2026-10-30), table headed "Feature | Limit", plus the
"Frequently Asked Questions" section on the same page. Pricing values are
cross-checked against [D1 Pricing](https://developers.cloudflare.com/d1/platform/pricing/)
("Billing metrics") and [Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
(section "D1").

| Limit | Free-plan value | Paid value (for contrast) | Source |
| --- | --- | --- | --- |
| Databases per account | 10 | 1,000,000 (first 100,000 included) | D1 Limits, table row "Databases per account" |
| Maximum database size | 500 MB | 10 GB | D1 Limits, row "Maximum database size" |
| Maximum storage per account | 5 GB | 1 TB | D1 Limits, row "Maximum storage per account"; D1 Pricing, "Billing metrics", row "Storage" |
| Rows read per day | 5,000,000 | 25 billion/month included, then $0.001/million | D1 Pricing, "Billing metrics"; Workers Pricing, "D1" |
| Rows written per day | 100,000 | 50 million/month included, then $1.00/million | D1 Pricing, "Billing metrics"; Workers Pricing, "D1" |
| Maximum SQL query duration | 30 seconds | 30 seconds (no plan split) | D1 Limits, row "Maximum SQL query duration", footnote 3 |
| Queries per Worker invocation | 50 | 1,000 | D1 Limits, row "Queries per Worker invocation" |
| Simultaneous D1 connections per Worker invocation | 6 | 6 | D1 Limits, FAQ "How many simultaneous connections can a Worker open to D1?" |
| Maximum query result size | 50 MB | 50 MB (no plan split) | D1 Limits, row "Maximum query result size", footnote 5 |
| Maximum rows per table | Unlimited, excluding per-database storage limits | same | D1 Limits, row "Maximum number of rows per table" |
| **Maximum columns per table** | **100** | **100** | D1 Limits, row "Maximum number of columns per table" |
| Maximum string / BLOB / row size | 2,000,000 bytes | same | D1 Limits, row "Maximum string, `BLOB` or table row size" |
| Maximum SQL statement length | 100,000 bytes | same | D1 Limits, row "Maximum SQL statement length" |
| Maximum bound parameters per query | 100 | same | D1 Limits, row "Maximum bound parameters per query" |
| Time Travel (point-in-time recovery) | 7 days | 30 days | D1 Limits, row "Time Travel duration" |
| Maximum file import (`d1 execute`) size | 5 GB | same | D1 Limits, row "Maximum file import size" |

Notes that matter for reading this table:

- The 30-second query duration is not a D1-specific stopwatch. Footnote 3 states:
  "Requests to Cloudflare API must resolve in 30 seconds. Therefore, this
  duration limit also applies to the entire batch call."
- The 50 MB result cap is recent and now live: footnote 5 says "This limit takes
  effect on 2026-11-04", and the
  [changelog entry of 2026-10-30](https://developers.cloudflare.com/changelog/post/2026-10-30-query-result-size-limit/)
  says queries above it "fail and return the following error:
  `D1 query result exceeded the maximum response size limit of 50 MB`", and that
  import/export via the REST API are exempt.
- **There is no documented maximum number of rows per query.** The limits table
  contains "Maximum number of rows per table" but no per-query row cap; the only
  per-result ceiling is the 50 MB size limit. See
  [Unknowns](#unknowns--could-not-verify).
- Concurrency is not expressed as a connection pool size. D1 Limits, FAQ
  "Concurrency and throughput" states: "Each individual D1 database is
  inherently single-threaded, and processes queries one at a time", that
  throughput is roughly `1 / query duration`, and that a database receiving too
  many concurrent requests "will first attempt to queue them. If the queue
  becomes full, the database will return an 'overloaded' error".
- Footnotes on plan: D1 Pricing, "Billing metrics", footnote 8: "Free daily
  usage limits reset at 00:00 UTC."
- Read replication costs nothing extra (D1 read-replication page, section
  "Pricing": "you don't pay extra storage or compute costs for read replicas"),
  but whether it is *available* on the Free plan is not stated anywhere I could
  find. See [Unknowns](#unknowns--could-not-verify).

## 2. Workers free-plan limits relevant to serving a static site

Source: [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/)
(page last updated 2026-11-13), "Account plan limits", "CPU time",
"Daily requests" and "Static Assets"; cross-checked against
[Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
("Workers", footnote 3) and
[Static assets: Billing and Limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/).

| Limit | Workers Free | Workers Paid | Source |
| --- | --- | --- | --- |
| Requests | 100,000/day | No limit | Workers Limits, "Account plan limits" |
| CPU time per HTTP request | 10 ms | 5 min (default 30 s) | Workers Limits, "CPU time" |
| Memory per isolate | 128 MB | 128 MB | Workers Limits, "Memory" |
| Subrequests per invocation | 50 | 10,000 | Workers Limits, "Subrequests" |
| Simultaneous outgoing connections per request | 6 | 6 | Workers Limits, "Simultaneous open connections" |
| Worker size | 64 MiB | 64 MiB | Workers Limits, "Worker size" |
| Static asset files per Worker version | 20,000 | 100,000 | Workers Limits, "Static Assets" |
| Individual static asset file size | 25 MiB | 25 MiB | Workers Limits, "Static Assets" |

### Are static assets billed or limited differently from Pages?

They are, on the billing question, treated identically — and generously:

- Workers: [Static assets Billing and Limitations](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/),
  section "Billing": "Requests to static assets are free and unlimited. Requests
  to the Worker script (for example, in the case of SSR content) are billed
  according to Workers pricing." The same is repeated as footnote 3 of
  [Workers Pricing](https://developers.cloudflare.com/workers/platform/pricing/)
  ("Requests to static assets are free and unlimited") and as "There is no
  additional cost for storing Assets."
- Pages: [Pages Functions Pricing](https://developers.cloudflare.com/pages/functions/pricing/),
  section "Static asset requests": "On both free and paid plans, requests to
  static assets are free and unlimited. A request is considered static when it
  does not invoke Functions." Also [Pages Limits](https://developers.cloudflare.com/pages/platform/limits/),
  section "Functions": "Requests to Pages functions count towards your quota for
  Workers plans."

So neither product charges for or meter-limits static asset delivery. The
differences that do exist are operational, not per-request:

- **`run_worker_first` is a trap on the free tier.** Static assets Billing and
  Limitations, "Billing", carries an "Important note for free tier users": with
  `run_worker_first`, matching requests "will always invoke your Worker script.
  If you exceed your free tier request limits, these requests will receive a 429
  (Too Many Requests) response instead of falling back to static asset
  serving." Negative patterns (`!/`) still serve assets, because they bypass the
  Worker.
- **Build limits are a Pages-only constraint.** Pages Limits, "Builds": 500
  builds/month on Free, 1 build at a time, and "Builds will timeout after 20
  minutes." Workers Static Assets has no equivalent monthly build counter
  documented, because you build wherever you like and `wrangler deploy`.
- A documented tension exists between "static asset requests are free and
  unlimited" and the bare "Requests 100,000/day" row in Workers Limits. I could
  not find a page that reconciles them explicitly; see
  [Unknowns](#unknowns--could-not-verify).

## 3. Can D1 be read from a CI build step?

Yes. D1 is reachable without a Worker at request time, through two documented
paths, both of which are the same control-plane API.

- [Query a database](https://developers.cloudflare.com/d1/best-practices/query-d1/)
  lists exactly three ways to interact with D1: "1. Using D1 Workers Binding API
  in your code. 2. Using D1 REST API. 3. Using D1 Wrangler commands." It then
  states: "You can use Wrangler commands to query a D1 database. Note that
  Wrangler commands use REST APIs to perform its operations."
- [D1 Wrangler commands](https://developers.cloudflare.com/d1/wrangler-commands/)
  opens with "D1 Wrangler commands use REST APIs to interact with the control
  plane", and documents `d1 execute` with `--command`, `--file`, `--remote`,
  `--local`, `--preview` and `--json` flags. A CI step therefore looks like
  `wrangler d1 execute <DB> --remote --command="SELECT ..." --json`; nothing in
  the docs restricts `--remote` to deployed Workers.
- The REST endpoint is
  [`POST /accounts/{account_id}/d1/database/{database_id}/query`](https://developers.cloudflare.com/api/resources/d1/subresources/database/methods/query/),
  which accepts `{sql, params}` or `{batch: [...]}` and documents accepted
  permissions "`D1 Read` `D1 Write`" with `Authorization: Bearer <token>`.

Constraints on the CI path, all documented:

- **Auth**: a scoped API token. `CLOUDFLARE_API_TOKEN` is documented in
  [Wrangler System environment variables](https://developers.cloudflare.com/workers/wrangler/system-environment-variables/)
  as usable "for authentication for situations like CI/CD, and other
  automation". Token creation is at
  [fundamentals/api/get-started/create-token](https://developers.cloudflare.com/fundamentals/api/get-started/create-token/).
  An unprivileged or mis-scoped token fails with API error code `10000`
  ("Authentication error") or `7403` ("Service authorization failure") per
  [Debug D1](https://developers.cloudflare.com/d1/observability/debug-d1/),
  section "API error codes".
- **The queries are not free of D1 limits.** D1 Pricing, FAQ "Do queries I run
  from the dashboard or Wrangler (the CLI) count as billable usage?": "Yes, any
  queries you run against your database ... count as either reads or writes."
  The [D1 FAQ](https://developers.cloudflare.com/d1/reference/faq/) repeats
  this verbatim. So a CI read spends the same 5,000,000 rows/day allowance.
- **The API-wide rate limit applies.** [Cloudflare API rate limits](https://developers.cloudflare.com/fundamentals/api/reference/limits/),
  section "API token limits": "Client API per user/account token: 1200/5
  minutes", with the note that "The global rate limit for the Cloudflare API is
  1,200 requests per five minute period per user, and applies cumulatively
  regardless of whether the request is made via the dashboard, API key, or API
  token. If you exceed this limit, all API calls for the next five minutes will
  be blocked, receiving a `HTTP 429 - Too Many Requests` response."
- **No per-call timeout knob.** Debug D1, section "D1 binding timeout behavior":
  D1 binding methods "do not accept a timeout option or an `AbortSignal`. There
  is no per-call timeout built into the D1 binding client." This is stated for
  the Worker binding; the REST equivalent is bounded by the 30-second API rule
  above.
- **Export is not read-only.** Debug D1, "Error 10000 and token permissions":
  "The export operation requires D1 Write permission because it locks the
  database until the export completes — it is not a read-only operation." A
  read-only CI token works for `query`, not for `export`.

Not verified: whether a Cloudflare **Pages** build container may reach
`api.cloudflare.com`. Nothing I found on
[Pages build configuration](https://developers.cloudflare.com/pages/configuration/build-configuration/)
or [Pages Limits](https://developers.cloudflare.com/pages/platform/limits/)
states an egress policy either way. A GitHub Actions build (which is what this
repository already uses for Pages) has no such question.

## 4. Documented failure behaviour when a limit is exceeded

The important structural fact: **a failed D1 query is an error, never an empty
result set.** Debug D1, opening section: D1's `stmt.` and `db.` methods "throw
an Error object whenever an error occurs." A UI that catches nothing and renders
`results` will render nothing — which is indistinguishable from "no rows match"
unless the error is surfaced.

Exact strings from [Debug D1](https://developers.cloudflare.com/d1/observability/debug-d1/),
section "List of D1_ERRORs":

| Condition | Documented message | Documented action |
| --- | --- | --- |
| Daily row-read limit | `Your account has exceeded D1's free tier daily row read limit. Upgrade to a paid plan or wait until tomorrow (midnight UTC) to continue. See https://developers.cloudflare.com/d1/platform/limits/ for more details.` | "Wait until midnight UTC for the limit to reset, or upgrade your account to a paid plan." |
| Daily row-write limit | `Your account has exceeded D1's free tier daily row write limit. ...` (same shape) | same |
| Account storage limit | `Your account has exceeded D1's maximum account storage limit, please contact Cloudflare to raise your limit` | delete databases or upgrade |
| Per-database storage limit | `Exceeded maximum DB size.` | delete rows or shard |
| Concurrent-request queue full | `D1 DB is overloaded. Requests queued for too long.` / `D1 DB is overloaded. Too many requests queued.` | reduce or spread requests |
| Rate limited for resource burn | `D1 DB is overloaded. Too many resources consumed within a 10 second window` | find and fix expensive queries |
| Result too large | `D1 query result exceeded the maximum response size limit of 50 MB` | project fewer columns, page with `LIMIT`/`OFFSET` |
| CPU limit inside the database | `D1 DB exceeded its CPU time limit and was reset.` | split the query |
| Transient platform fault | `Network connection lost.` / `Cannot resolve D1 DB due to transient issue on remote node.` / `Internal error in D1 DB storage caused object to be reset.` | retry |

Supporting documentation:

- D1 Pricing, FAQ "What happens if I exceed the daily limits on reads and
  writes, or the total storage limit, on the Free plan?": "When your account
  hits the daily read and/or write limits, you will not be able to run queries
  against D1. D1 API will return errors to your client indicating that your daily
  limits have been exceeded." (Identical text in the D1 FAQ.)
- D1 release notes, entry for the 2025-02-10 enforcement date: "queries to D1
  databases via the Workers API and/or REST API will return errors until limits
  reset daily at 00:00 UTC."
- **Read-only queries are retried automatically, twice.** Debug D1, section
  "Automatic retries": "D1 detects read-only queries and automatically attempts
  up to two retries", and only queries "containing only the following SQLite
  keywords: `SELECT`, `EXPLAIN`, `WITH`" qualify. A retried read can therefore
  turn one transient failure into a success; it does not help with an exhausted
  daily quota.
- **Numeric codes differ from the message strings.** Debug D1, section "API error
  codes", tabulates `7403` service authorization failure, `7404` database not
  found, `7406` limit exceeded (described specifically as "The account has
  reached the maximum number of D1 databases allowed on its plan"), `7429` DB
  overloaded, `7500` internal error, `10000` authentication error. No numeric
  code is documented for the daily row-read/write limits.
- **Workers request-limit failures are separate.** Workers Limits, "Daily
  requests": on the Free plan a Worker over 100,000 requests/day causes
  "Cloudflare returns **Error 1027**", with route mode "Fail open" bypassing the
  Worker or "Fail closed" returning a 1027 error page.
- **CPU failures**: Workers Limits, "Error: exceeded CPU time limit" — "Cloudflare
  returns [Error 1102] to the client with the message `Worker exceeded resource
  limits`", outcome `exceededCpu` in analytics.

A one-line consequence for an honest UI: branch on the error, and show the
limit-specific message ("daily read quota exhausted until 00:00 UTC") rather
than an empty table, and never cache or persist the failed response as if it
were a negative query result.

## 5. What each limit means for this workload

Inputs: 194 spaces, ~11,000 homology assertions, 1,374 ring records. Pages are
statically generated, so D1 reads happen at **build** time, not per visitor. A
structured filter returns tens of rows.

| Limit | Realistic exposure here | Effect on the workload |
| --- | --- | --- |
| 5,000,000 rows read/day | Low, but the only number that could bind | Whole corpus is ~12,500 rows across three tables. Even an unindexed full scan of all 11,000 assertions per query gives roughly 450 queries/day (5,000,000 / 11,000, arithmetic mine, not Cloudflare's). An index on the filter columns makes a query read ~tens of rows, so the budget is effectively unbounded for this corpus. This is the limit to monitor, not to fear. |
| 100,000 rows written/day | Very low | Bulk-loading 11,000 assertions plus 1,374 rings plus index rows stays far below 100,000 in one day. Re-loading the whole corpus twice in a day would also fit. Only a repeated destructive rebuild loop could breach it. |
| 500 MB per database; 5 GB per account; 10 databases | None | 12,500 small rows is kilobytes-to-low-megabytes. This ceiling is irrelevant for this corpus and would only matter at millions of assertions. |
| **100 columns per table** | **Decisive for schema shape** | A table cannot carry one column per degree. A 100-degree or 1,000-degree wide table is impossible on D1, and even 100 columns would consume the entire budget for one table. Degrees must therefore be **rows**, not columns. This is the single limit that rules out a wide-table design. |
| 30 s maximum query duration | None | tens-of-rows filters over 11k rows are microseconds of SQL. Note the limit also covers an entire `batch()` call, so keep builder-time batches modest. |
| 50 queries per Worker invocation (Free) | **High, if querying at request time** | This is the number that would shape a dynamic UI. One page render can afford 50 D1 round trips total; not one per filter facet across 194 spaces. Batch via `db.batch()` — the limits page notes a batch counts as one query against this limit. If the site stays fully static, this limit never applies. |
| 6 simultaneous D1 connections per invocation | Low | Fine for a handful of parallel prepared statements; a naive per-space fan-out across 194 spaces would queue and possibly hit "overloaded". |
| Database is single-threaded, `1/duration` throughput | Low | With sub-millisecond indexed reads this is ~1,000 queries/second of ceiling, and the site issues tens per build. |
| 50 MB maximum result size | None, but shapes API design | 11,000 assertions with full payloads could approach megabytes, not tens of megabytes. Any "return the whole corpus" endpoint should still page with `LIMIT`/`OFFSET` per the changelog advice. |
| 100,000 Worker requests/day | None if pages stay static; **high** if `run_worker_first` is used | Static asset requests are free and unlimited, so visitor traffic does not consume this. Putting an API path under `run_worker_first` moves those requests onto the metered path, and on Free the overflow returns 429 instead of falling back to assets. |
| 10 ms CPU per request | Moderate, if server-rendering | Serialising tens of rows is trivial; templating 194 spaces per request is not. Workers Limits notes "The average Worker uses approximately 2.2 ms per request" and that 10–20 ms is typical for "server-side rendering, or parse large payloads". |
| 1,200 API requests / 5 minutes (CI path) | Low | A build performing ~50 targeted queries is nowhere near it. A per-assertion fetch loop (11,000 calls) would be blocked for five minutes; batch instead. |
| 500 builds/month, 20-minute build timeout (Pages) | Low | If the site is built on Pages, 500 builds/month is the practical cap on how often the corpus can be re-read and republished. A 50-query build finishes in seconds, far inside 20 minutes. |
| 7-day Time Travel (Free) | Informational | Recovery window for a bad corpus load is one week, not 30 days. |

Suggested posture: keep the read path at build time; index the filter columns
(degree, coefficient system, torsion, vanishing bound); batch the builder's
queries; and treat any D1 error as a build failure that stops publication, so a
quota exhaustion can never be published as an atlas full of empty tables.

## Unknowns / could not verify

Recorded rather than guessed. Each is something a reader might reasonably expect
the docs to answer.

1. **HTTP status code for the free-tier daily-limit error.** The docs say the
   API "will return errors" (D1 Pricing FAQ; D1 FAQ) and give the error message
   text, but no page states the HTTP status or the numeric `errors[].code` for
   this specific condition. `7406` is documented only as the *database-count*
   limit. Cannot say whether a client sees 400, 403, 429 or 500.
2. **Whether static-asset requests count toward the 100,000/day Workers Free
   request limit.** The billing pages say "free and unlimited" (Workers Static
   assets; Pages Functions Pricing), while Workers Limits "Account plan limits"
   lists "Requests 100,000/day" with no assets carve-out. Both are first-party
   pages; I found no page that reconciles them explicitly.
3. **Whether a maximum number of rows per query exists.** No such row appears in
   the D1 limits table, and the full-corpus `LIMIT`/`OFFSET` advice in the
   changelog implies paging is a courtesy, not a hard cap. But absence of a
   documented limit is not proof there is none.
4. **Whether D1 read replication is available on Workers Free.** The read
   replication page states no plan restriction and says replicas cost nothing
   extra, but never says "available on Free". Not verified.
5. **Whether a Cloudflare Pages build container has outbound network access to
   `api.cloudflare.com`.** No egress policy is documented on the Pages build
   configuration or limits pages. If builds run on GitHub Actions this is moot;
   if they run in Pages, it is unverified.
6. **Whether `wrangler d1 execute` applies its own row cap or pagination.** The
   Wrangler commands page documents a `--json` flag but not the output schema or
   any client-side row ceiling, so a CI consumer should not assume the CLI's
   shape matches the REST response exactly. (I did not run Wrangler against a
   live database, so no observation here.)
7. **Whether the 30-second query duration, the 50 MB result size, or the 50
   queries/invocation values differ on Free in practice.** The limits table
   presents them without a plan split, and I did not find a changelog entry
   changing that for Free.
8. **Sustained-throughput behaviour just under the daily cap** (for example,
   whether a burst of queries in the last hour of the UTC day is rate-limited by
   the "10 second window" overload rule). Documented only as an error condition,
   with no threshold published.
9. **Actual `rows_read` for a given filter query.** This is a property of the
   schema and indexes, and is only observable from the `meta.rows_read` field of
   a real query ([Return objects](https://developers.cloudflare.com/d1/worker-api/return-object/),
   section "D1Result"). I did not run any query, so every arithmetic figure in
   section 5 is a bound, not a measurement.

## Method

- Sources are Cloudflare's own documentation site only. Pages consulted:
  D1 Limits, D1 Pricing, D1 FAQ, D1 Debug, D1 Wrangler commands, D1 "Query a
  database", D1 read replication, D1 return objects, Workers Limits, Workers
  Pricing, Workers Static assets billing and limitations, Pages Limits, Pages
  Functions pricing, Cloudflare API rate limits, Wrangler system environment
  variables, and one D1 changelog entry (2026-10-30, query result size).
- Page "last updated" dates as served on 2026-11-17: D1 Limits 2026-10-30,
  D1 Pricing 2026-10-30, Workers Limits 2026-11-13, Workers Pricing 2026-11-13,
  Static assets billing 2026-11-12, Debug D1 2026-11-06, Pages Limits
  2026-09-05, Pages Functions pricing 2026-09-08, API rate limits 2026-08-25.
  Free-tier numbers have moved before: the release notes record a per-database
  step from 100 MB to 500 MB (entry "Per-database limit now 500 MB") and, on the
  paid plan, from 2 GB to 10 GB at general availability. Re-check the limits
  page before relying on any figure here.
- No query was executed, no Cloudflare account was touched, and no arithmetic in
  section 5 is presented as a measurement.
