# Request-time reads from D1

_Measured 2026-12-03. No writes to the canonical store, the corpus or the remote
database._

Could the 212 space pages read from D1 at request time instead of being built
statically? This note answers with D1's billing rules, the query plans for the
page blocks, and measured `rows_read` on the live database. The verdict is at the
end.

Method: local SQLite at `/tmp/homology-db-v01.sqlite3` (11.9 MB), built from
`corpus/` with `python3 scripts/import_corpus.py`; `EXPLAIN QUERY PLAN` and
`sqlite3_stmt_scanstatus` (`.scanstats on`) for plans and scan counts; read-only
`wrangler d1 execute --remote --json` for D1's own `meta.rows_read` on four
pages, the views and one query-API call. The live database reports 11,988,992
bytes and the sampled rows match local. No remote write was issued.

Schema note: `schema/v0.1.sql` has no `v_*` views. Its three views are
`group_values` (the display view a space page would use),
`steenrod_dangling_coordinates` and `ring_dangling_products`. If `v_*` names a
planned convention, the measurements below are for the actual views.

Today the space pages read `corpus/` JSON at build time (`lib/corpus.ts`); the
only runtime D1 access is `/api/query` (`worker/index.ts`). A request-time port
would add a Worker route for the page itself.

## 1. What D1 counts

D1 has three billing meters: rows read, rows written and storage. It has no
separate query-CPU or duration meter.

| | Workers Free | Workers Paid |
| --- | ---: | ---: |
| Rows read | 5,000,000 / day | first 25 billion / month, then $0.001 / million |
| Rows written | 100,000 / day | first 50 million / month, then $1.00 / million |
| Storage | 5 GB total | first 5 GB included, then $0.75 / GB-month |
| Databases | 10 | first 100,000 included, then $0.10 each / month |

Source: [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/),
updated 2026-10-30. The daily free limits reset at 00:00 UTC. When the read or
write limit is exceeded, queries fail with an error until the reset; when
storage is over the limit, writes and DDL fail. Egress is free, and read
replication does not change the `rows_read`/`rows_written` charge.

**Rows read means rows scanned, not rows returned.** The pricing page says:

> Rows read measure how many rows a query reads (scans), regardless of the size
> of each row. […] A query that filters on an unindexed column may return fewer
> rows to your Worker, but is still required to read (scan) more rows to
> determine which subset to return.

It also says row size and column count do not affect the count, and that an
index reduces the rows read by letting D1 jump to the matching rows. D1's own
`meta.rows_read` is described as "a precise count of how many rows were read
(scanned)" ([metrics and analytics](https://developers.cloudflare.com/d1/observability/metrics-analytics/)).
The `queryEfficiency` metric is rows returned divided by rows read; a primary-key
point lookup in Cloudflare's own example has `avgRowsRead: 1`, so one fetched
row is one row read, not one index entry plus one table row.

**Compute is included in D1; the Worker is metered separately.** The pricing FAQ
says "D1 itself does not charge for additional compute"; D1 is scale-to-zero,
so idle databases cost only storage. The Worker that issues the query is billed
under Workers pricing: Free is 100,000 requests/day and 10 ms CPU per
invocation; Paid is $5/month with 10 million requests and 30 million CPU-ms
included. D1 operations, including query execution and result serialization, run
within the Workers CPU and memory limits ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)),
so a slow page can fail on the Worker's CPU limit without ever appearing as a D1
compute charge. The free plan also allows 50 queries per Worker invocation
(1,000 on Paid); a page with ten statements is well inside that, and `batch()`
counts the batch as one query.

## 2. Views are inlined; the plan decides the bill

A SQLite view is a named `SELECT`, not a stored table. When a view is used in a
`FROM` clause, SQLite treats it as a subquery and tries to flatten it into the
outer query. The optimizer documentation says: "Query flattening is an important
optimization when views are used as each use of a view is translated into a
subquery" ([SQLite query optimizer](https://www.sqlite.org/optoverview.html#flattening)).
The outer `WHERE` can therefore reach the view's base tables and use their
indexes. A view has no row count of its own and no separate billing unit.

`group_values` is the display shape: one row per `groups` row, with the torsion
orders assembled by a correlated scalar subquery over `group_torsion`. The plan
for one exact row is:

```text
SEARCH g USING INDEX sqlite_autoindex_groups_1
  (space_id=? AND theory_id=? AND variant=? AND degree=?)
CORRELATED SCALAR SUBQUERY 3
  CO-ROUTINE (subquery-4)
    SEARCH t USING INDEX sqlite_autoindex_group_torsion_1
      (space_id=? AND theory_id=? AND variant=? AND degree=?)
  SCAN (subquery-4)
```

For one space the outer search becomes `(space_id=?)` and still returns only
that space's groups. For `COUNT(*)` the plan is `SCAN groups USING COVERING
INDEX groups_by_rank`, and for an unindexed predicate such as `WHERE exponent=0`
it is `SCAN g` (plus the correlated subquery). `ORDER BY degree LIMIT 1` is
`SCAN g` plus `USE TEMP B-TREE FOR ORDER BY`.

Measured on D1 against `group_values`:

| query | rows returned | rows read (D1 unless noted) |
| --- | ---: | ---: |
| one exact row, no torsion (CP^2, HZ, homology, degree 2) | 1 | 1 |
| one exact row, two torsion summands (RP^4, HZ, cohomology, degree 2) | 1 | 3 |
| all groups for one space (CP^2: 70 groups) | 70 | 71 |
| `SELECT COUNT(*) FROM group_values` | 1 | 13,706 |
| `SELECT * FROM group_values` (all groups and torsion) | 13,706 | 13,706 groups + 491 torsion (local scan count) |

The one-row lookup charges one group row; with torsion it also charges the two
torsion rows, because the view's subquery reads them. It does not charge the
other 13,705 groups. The aggregate returns one row but scans all 13,706, because
the plan has no predicate to push down. That is the whole answer to the view
question: **D1 charges every underlying row the plan scans, and the view does not
change that.**

The two diagnostic views show the same rule with JSON table-valued functions.
`steenrod_dangling_coordinates` plans as `SCAN a` + `SCAN j VIRTUAL TABLE` +
a correlated lookup in `cohomology_generators`; `ring_dangling_products` plans as
`SCAN r` + `SCAN p VIRTUAL TABLE` + `SCAN c VIRTUAL TABLE` + a correlated
lookup. Adding `WHERE space_id=?` pushes into `a`/`r` (both primary-key
prefixes), but `json_each` still expands every term or product for that space.
A view over JSON is not a one-row read just because the outer result is one row.

## 3. What a space page would read

The page has five data blocks: groups and torsion, the ring (including its JSON
structure constants and presentation), Steenrod modules and actions at each
prime, characteristic classes, and coverage/provenance. A request-time renderer
would run these ten statements:

```sql
-- header
SELECT id, name, kind FROM spaces WHERE id = ?;

-- citations
SELECT sc.citation_id, c.title, c.year
FROM space_citations sc JOIN citations c ON c.id = sc.citation_id
WHERE sc.space_id = ?;

-- groups and torsion, one row per group
SELECT * FROM group_values WHERE space_id = ?;

-- ring: algebra JSON holds generators, products, relations, presentation
SELECT theory_id, algebra, multiplication_complete, omitted_products, review_state
FROM rings WHERE space_id = ?;

-- class labels used by products and Steenrod coordinates
SELECT theory_id, degree, position, label
FROM cohomology_generators WHERE space_id = ?;

-- module stubs: a missing module is not zero
SELECT theory_id, slot_rule, review_state
FROM steenrod_modules WHERE space_id = ?;

-- Steenrod actions, one row per source class and operation
SELECT theory_id, op, power, source_degree, source_position,
       target_degree, terms
FROM steenrod_actions WHERE space_id = ?;

-- characteristic classes
SELECT theory_id, kind, degree, terms
FROM characteristic_classes WHERE space_id = ?;

-- coverage claims
SELECT theory_id, variant, aspect, kind, through_degree,
       vanishes_above, period
FROM coverage WHERE space_id = ?;

-- theory labels
SELECT id, name, kind FROM theories;
```

Every per-space block filters on a leading primary-key column: `space_id` for the
seven space-scoped tables, and `id` for `spaces` and `citations`. Every block is
a `SEARCH ... USING INDEX` over one space's slice. The CP^2 scan counts are:

```text
SEARCH spaces ... (id=?)                                  rows=1
SEARCH sc ... (space_id=?)                                rows=3
SEARCH c ... (id=?)                                       rows=3
SEARCH g ... (space_id=?)                                 rows=70
  CORRELATED ... SEARCH t ...                             rows=0
SEARCH rings ... (space_id=?)                             rows=7
SEARCH cohomology_generators ... (space_id=?)             rows=21
SEARCH steenrod_modules ... (space_id=?)                  rows=5
SEARCH steenrod_actions ... (space_id=?)                  rows=10
SEARCH characteristic_classes ... (space_id=?)            rows=10
SEARCH coverage ... (space_id=?)                          rows=26
SCAN theories                                             rows=7
```

There are no full scans except the seven-row `theories` table. The ten
statements can go in one `db.batch()`.

### Representative pages

The block columns are the variable parts; every row also reads one space row,
five module rows, seven theory rows and one to four citation rows.

| space | groups | torsion | rings | generators | Steenrod | char. classes | coverage | rows returned | D1 rows read |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| CP^2 | 70 | 0 | 7 | 21 | 10 | 10 | 26 | 160 | 171 |
| RP^4 | 70 | 4 | 7 | 13 | 8 | 10 | 26 | 149 | 167 |
| CP^10 | 294 | 0 | 7 | 77 | 116 | 42 | 26 | 576 | 585 |
| `random_2_complex:25` | 42 | 0 | 7 | 3,332 | 4 | 0 | 26 | 3,427 | 3,437 |

Torsion is scanned inside the `group_values` row, so the torsion column is not
added again to rows returned; the `D1 rows read` column does count it. The D1
readings are measured. The small difference between returned and read is the
citation join, the torsion rows scanned inside `group_values`, and one overhead
row per index-range statement. The model
`read = returned + citations + 2 × torsion + 8 statement overhead` reproduces
CP^2 (171), RP^4 (167) and CP^10 (585) exactly and `random_2_complex:25` within
one row (model 3,438, measured 3,437). The `2 × torsion` is empirical: RP^4's
four torsion rows add eight to the count, and the view's correlated subquery is
the only extra scan. The eight is the number of range statements; the `spaces`
point lookup and the `theories` full scan do not add it.

CP^10 is the largest projective space, but it is not the worst page. The worst is
`random_2_complex:25`, which has 476 classes under each of the seven theories,
475 of them in degree 2 (3,332 generator rows). Page cost tracks basis size, not
cell count or dimension.

### Across all 212 spaces

Summing the same model over every space:

| | min | median | p90 | p99 | max | mean | sum, 212 pages |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| rows returned | 70 | 170 | 453 | 737 | 3,427 | 244.9 | 51,918 |
| rows read | 79 | 185.5 | 469 | 746 | 3,438 | 260.5 | 55,222 |

One full atlas pass (all 212 pages) reads 55,222 rows and returns 51,918. The
6.4% gap is the citation join, the torsion subquery and the per-statement index
overhead. The median page returns 170 rows and reads 185.5.

If the page fetches only the coefficient theory currently selected instead of
all seven, the cost falls:

| | min | median | p90 | max |
| --- | ---: | ---: | ---: | ---: |
| rows read, one theory | 25 | 46 | 85 | 511 |

That assumes only the selected theory's groups, ring, generators, actions,
classes and coverage are fetched; the seven theory labels remain. The current
static page embeds all seven and switches in the browser, so the full-page
numbers are the conservative case for a request-time port. A request-time page
could fetch HZ first and the other theories on demand, or make the picker a new
request.

### Returned versus scanned

The distinction is not cosmetic. A page that returns 170 rows reads 185.5 rows,
because it reads both sides of the citation join and, where a group has torsion,
the torsion row as well. A query that returns one row can read 13,706 if it
aggregates the whole view. The page's own rows are all index seeks, so its ratio
is good (about 0.92 returned/read at the median); the query API's broad scans are
a different shape (measured below at about 0.075).
Rows are counted regardless of size: the largest ring row in the corpus is about
34 KB (`four_manifold:k3`) and the largest total ring JSON for one space is about
174 KB, still one row per theory. The 2 MB row limit is not close; parsing that
JSON into a page is a CPU and response-size question, not a row-count question.

## 4. What the free tier implies

The free allowance is 5 million rows read per day per account (verified on the
pricing page; it is 5 million, not 5 billion). Dividing by the measured page
costs:

| workload | rows read | views per day at 5M |
| --- | ---: | ---: |
| minimum page | 79 | 63,291 |
| median page | 185.5 | 26,954 |
| p90 page | 469 | 10,661 |
| maximum page | 3,438 | 1,454 |
| single-theory median | 46 | 108,696 |
| single-theory max | 511 | 9,785 |
| one full atlas pass | 55,222 | 90.5 passes |
| measured query-API call | 1,302 | 3,840 |

The query-API figure is a measured read-only, uncached call for a torsion filter
(HZ, cohomology, even exponent, no degree), which returned 98 spaces and read
1,302 rows. It is about seven times the median page, because the query scans the
`spaces` table and probes each space's groups. The API sends
`Cache-Control: max-age=60`, so repeated calls may avoid D1 entirely.

**Assumption:** 1,000 space-page views/day and 100 query-API calls/day, a small
public atlas with crawlers. At the median that is 185,500 + 130,200 = 315,700
rows/day, 6.3% of the free read budget. The break-even table above is given so
this assumption can be replaced rather than trusted. At 10,000 page views/day
plus 1,000 API calls/day the total is 3.157 million (63%); at 25,000 median page
views/day it is 4.64 million (93%), and about 27,000 exceeds the allowance. A
daily crawl of all 212 pages costs 55,222 rows (1.1%); hourly costs 26.5%; every
ten minutes would exceed the day.

### What would break first

At the assumed 1,000 page views and 100 API calls per day, nothing breaks: the
total is 6.3% of the read budget, with zero writes and about 12 MB of storage.
The order below is what binds as traffic grows.

- **Writes and storage: nothing.** A page read writes zero rows, so the
  100,000-row/day write budget is untouched. The database is about 12 MB of the
  5 GB storage allowance (0.24%).
- **D1 rows read: the first billing limit.** It is shared by page views and the
  query API. Per request a typical uncached query-API call is heavier than a
  median page (1,302 rows versus 185.5), so a few thousand API calls/day can
  exhaust the budget even if page traffic is modest. Page views break first only
  if they outnumber API calls by roughly seven to one.
- **Workers Free requests: 100,000/day.** Every dynamic page view is a Worker
  request; static assets are free and unlimited. At the full-page median D1
  binds first (about 27,000 views). At the single-theory median, 100,000 requests
  would read about 4.6 million rows, so the request cap binds just before the D1
  cap. If the port also moves the landing and search pages, they share the same
  100,000.
- **Workers Free CPU: 10 ms per invocation.** This is the plausible non-billing
  failure. The maximum page returns 3,427 rows, including 3,332 generator rows;
  its ten D1 statements measured 10.2 ms of SQL in total, with the generator
  query alone at 7.9 ms — the same order as the Free CPU budget, before JSON
  parsing and rendering. The max page is the one to benchmark in a real Worker
  before committing; the median page's statements are sub-millisecond to about
  2 ms. Paid Workers raise the default CPU ceiling to 30 s (5 minutes maximum).
- **Concurrency: not at this scale.** Each D1 database is single-threaded and
  processes one query at a time. At roughly 1 ms per statement and ten statements
  per page, the theoretical throughput is far above a small atlas; a burst would
  hit an overload error before the daily row limit.

## 5. Verdict

Request-time D1 rendering is plausibly within the free tier for this atlas at
realistic traffic, provided the page reads one space's rows through the existing
primary-key prefixes rather than aggregating a view: the measured median is 185.5
rows read (170 returned) per full page, so 5 million rows/day buys about 27,000
full-page views/day or about 109,000 single-theory views/day, and one full
212-page pass costs 55,222 rows, so even a daily crawler uses about 1% of the
budget. The maximum page (`random_2_complex:25`, 3,437 rows) allows only about
1,450 views/day and is the one page that could hit the Workers Free 10 ms CPU
limit: its ten D1 statements alone measured 10.2 ms, before rendering. It is the
case to benchmark. A typical query-API call is the larger per-request
consumer (1,302 rows for a measured torsion query), and it shares the same 5
million-row budget, so the limit is reached at roughly 27,000 median page views
or a few thousand API calls per day. Writes and storage are not close (zero
writes per page; about 12 MB of 5 GB). If traffic outgrows the free tier, the
cheap fixes in order are edge caching of rendered pages (D1 reads only on cache
misses), a denormalised page table keyed by space or by (space, theory) (one row
read per full page, or one per selected theory; 212 rows per full atlas pass, at
the cost of a small rebuild when the corpus changes), and only then more
indexes; the existing page queries already use the primary-key prefixes and need
none. Static generation remains the zero-read option: request-time reads are
viable, not free.
