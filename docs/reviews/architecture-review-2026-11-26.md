# Code and architecture review

2026-11-26. Code at `63a5b29`. Scope: `app/`, `lib/`, `worker/`, `schema/`,
`scripts/`, `tests/`. Findings are ordered by consequence, not by ease.

## Correctness

### A1 — The query filters do not compose the way the page says they do (high)

The form says: *"Degree, rank and coefficient conditions all apply to the same
group."* They do not.

```ts
if (filters.torsion_multiple_of !== undefined) {
  where.push(
    "EXISTS (SELECT 1 FROM group_torsion t WHERE t.space_id = s.id " +
      "AND t.order_value % ? = 0)",
  );
}
```

No theory, variant or degree. So "HZ homology, degree 2, torsion divisible by 2"
returns a space if **any** group in **any** theory has 2-torsion. Same shape for
`vanishes_above` (coverage, uncorrelated) and `sq_power`/`sq_degree` (Steenrod,
independent of the group filters).

This is the flagship feature, so it is the first thing to fix: correlate each
`EXISTS` with the joined `groups` row. When the filter is used without a theory,
state that it means "some group".

### A2 — A failed space leaves partial rows (high)

```py
for document in documents:
    try:
        load_space(connection, document, stats)
    except sqlite3.IntegrityError as error:
        failures.append(f"{document['id']}: {error}")
connection.commit()
```

One transaction for the whole load, no savepoint per space. A space that fails
halfway keeps its earlier rows. The report names it, but the database is now
inconsistent, and a rerun collides with what survived.

Fix: `SAVEPOINT space` / `ROLLBACK TO space` per document, commit at the end. Or
fail the whole load on the first bad space — but then one bad record blocks 197
good ones.

### A3 — A duplicate facet hash silently wins (medium)

```py
hashes[found] = label
```

Two upstream spaces with the same canonical triangulation would both resolve to
the last label, and one space would silently receive the other's records. The
current corpus has 198 distinct hashes, so this is latent, not active. Assert
uniqueness and fail with both labels.

## Provenance and model

### B1 — Derived data is indistinguishable from imported data (high, principle)

Over `Z`, the loader computes `H^n` from `H_n` and `H_{n-1}` by universal
coefficients and writes it as an ordinary `groups` row. Nothing records that it
was derived. A reader cannot tell a computed group from one the loader
reconstructed.

That is the failure mode this project exists to prevent, one step removed: not
absence-as-zero, but derivation-as-computation. Fix: a `derivation` column on
`groups` (`imported` | `uct`), or a `computations` row per derivation. The column
is cheaper and more visible.

### B2 — D1 cannot say which corpus it holds (high)

There is no `meta` table and no corpus hash in the database. After any delta there
is no way to prove that D1 matches `corpus/`, so a page and a query can disagree
and neither would notice.

Fix: `meta(key, value)` with `schema_version`, `corpus_sha256`, `loaded_at`;
written at import, exposed at `/api/health`, compared by a `verify` script.

### B3 — Ring products have no dangling check (medium)

`steenrod_dangling_coordinates` catches a coordinate inside `terms` that names no
class. `rings.algebra.products` has the same exposure — a product can point at
position 7 of a rank-1 degree — and no view checks it. Add
`ring_dangling_products` with the same shape, or validate at import and assert
zero.

## Architecture

### C1 — Two render paths, nothing reconciles them (medium)

Pages are rendered from `corpus/`; queries are answered from D1. They are the same
data, and after a delta nothing proves it. B2's `corpus_sha256` plus a `verify`
script closes this: import writes the hash, the Worker reports it, and a check
compares it with the corpus.

### C2 — ADR 0007's wording is now imprecise (low)

It says D1 is the canonical store and `corpus/` the import source. Pages, however,
render from the corpus, so the corpus is where truth is *edited* while D1 is where
it is *served*. That is coherent, but the ADR should say it, and say that a
correction is corpus → reload → rebuild, in that order.

## Smaller

| | finding | fix |
| --- | --- | --- |
| D1 | Every page is titled "Homology Atlas"; space pages have no `generateMetadata` | add per-page titles |
| D2 | `torsion_order` strips non-digits, so `"2^2"` becomes `22` | raise instead of stripping |
| D3 | `/api/query` sends no cache headers | `Cache-Control: public, max-age=60` |
| D4 | `spaces-index.tsx` lists `families` in a `useMemo` dependency it does not read | drop it |
| D5 | No `sitemap.xml` or `robots.txt` | generate at build |
| D6 | `Math` uses `dangerouslySetInnerHTML` | already escaped and tested; add a comment saying why |

## What is right

- One runtime entry to the database, in `worker/index.ts`. Browsing costs no
  queries, which is the point of the split.
- The schema refuses what it can: source foreign keys, JSON shape, `beta`/power,
  target above source. The unconstrainable part is tested by a view.
- The Steenrod ledger is derived and the derivation is checked against the
  producer's own ledger at import, 3,716 slots.
- No client-side math library; TeX is converted at build and tested.
- Tests cover the pure functions where the subtle bugs live, and found one
  immediately.

## Proposed order

1. **A1** query correlation — correctness of the main feature.
2. **A2** savepoints — the loader must not leave half a space.
3. **B2 + C1** `meta` and `verify` — the two copies must be provably equal.
4. **B1** `derivation` — derived must be visible.
5. **A3, B3**, then the small items.
6. **C2** ADR 0007 note.

Items 3 and 4 need a schema delta. It is small: one table, one column, and a
reload of `groups` is not required if the column is nullable with `imported` as the
default and the loader writes `uct` explicitly on the next full load.

## Resolved, 2026-11-28

- **A1** query correlation — fixed in `e7bb849`. Same-group filters now share one
  `groups` row; `Sq` is explicitly space-level. Proof: `HZ`, `cohomology`,
  degree 1, 2-torsion returned 92 spaces before and 0 after (RP² has its 2-torsion
  in degree 2). The audit also found that `vanishes_above` did not require
  `kind='vanishes_above'`; fixed.
- **A2** savepoints — every space loads inside `SAVEPOINT space`, rolled back on
  failure, counters included.
- **B2 + C1** `meta` table and `scripts/verify_v01.py`. The corpus hash is
  `ea15630f…6756b`, reproducible by a shell pipeline documented in the importer.
  Local and remote both report it; `/api/health` returns it.
- **B3** `ring_dangling_products` view plus `check_ring_products`, which also
  checks the two multiplicand indices.
- **D3** `/api/query` sends `Cache-Control: public, max-age=60`.
- **D4** the dead `useMemo` dependency is gone.
- **B1** deferred to #38, "Why should you trust our data", where a `derivation`
  field can be specified with the page that shows it.

**Still open:** A3 (assert facet-hash uniqueness in the projection), D1 (per-page
metadata), D2 (`torsion_order` should fail rather than strip), D5 (sitemap).
