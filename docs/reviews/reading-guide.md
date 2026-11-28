# Reading guide

The code is 3,362 lines, of which 1,050 are the Python data scripts. It can be
read in four sittings. This is the order I would take, and the questions to carry.

## The shape to hold in mind

Two data paths and one boundary:

```text
build:   corpus/  ──►  app pages  ──►  out/
run:     query    ──►  worker/index.ts  ──►  D1
                       schema/v0.1.sql is the contract both obey
```

Nothing else happens at runtime. If you understand the schema and the worker, you
understand the product.

## Sitting 1 — the contract (≈ 640 lines)

1. **`schema/v0.1.sql` (323).** For each table, answer three questions:
   *what makes a row unique* (`PRIMARY KEY`), *what must exist first* (`REFERENCES`),
   *what must always be true* (`CHECK`). Read the comment above each table; it says
   what the table refuses, which is the point of the table.
2. **`worker/index.ts` (144).** Read `parseFilters` then `buildQuery`. The second is
   a grammar: one filter, one predicate. Ask of each predicate: *what does this
   actually match?* — that question is why two of them are being fixed this week.
3. **`lib/corpus.ts` (171).** The types are the corpus format; `loadSpace` is the
   build-time file access. Note that it is server-only, and why `lib/labels.ts`
   exists separately (client components cannot import `node:fs`).

## Sitting 2 — one page, end to end (≈ 460 lines)

4. **`app/spaces/[id]/page.tsx` (80).** Route, breadcrumb, hero, section order.
5. **`app/spaces/[id]/theory-section.tsx` (183).** Client state: the coefficient
   selector, two group tables, the ring and its product table.
6. **`app/spaces/[id]/steenrod-section.tsx` (192).** How the derived ledger is made
   visible: per prime, slot counts, class list, matrices, a zero written as `0`.

## Sitting 3 — the data path (≈ 1,000, skim the transforms)

7. **`scripts/project_cohomology_tables.py` (458).** Identity is the interesting
   part: 145 spaces match by facet hash, 49 by a reviewed name table. Then trimming
   and emission.
8. **`scripts/import_v01.py` (359)** writes; **`scripts/checks_v01.py` (189)**
   verifies. Read them as a pair: what is written, then what must hold afterwards.
9. **`tests/test_v01_schema.py` (242).** The refusals, as executable statements.
   This is the shortest description of what the schema is for.

## Sitting 4 — the rest (≈ 500 lines)

`lib/format.ts`, `lib/tex.ts`, `app/components/*`, `app/query/*`. Skim
`app/globals.css`; it is design tokens, not logic.

## Questions for every file

- **What varies, and what is fixed?** (Theory, degree, basis — or a constant.)
- **What does it refuse?** A schema that only stores things is a filing cabinet.
- **What is derived, and can a reader tell?** This is the project's recurring risk.
- **If it were wrong, how would we find out?** If the answer is "nobody would
  notice", that is the finding.

## What is changing this week

Being rewritten right now: `worker/index.ts` (filter correlation),
`app/query/*`, `scripts/import_v01.py` (savepoints, meta), `scripts/checks_v01.py`,
`schema/v0.1.sql` (a `meta` table and a product check).

So: read the **stable spine now** — schema, corpus reader, space page, Steenrod
section, the schema test. Leave the query and importer until the fixes land, or you
will read code that has already changed.

## The 30-minute first pass

If you only have half an hour: read `groups`, `rings`, `cohomology_generators` and
`steenrod_actions` in the schema, then `buildQuery` in the worker, then ask me one
question about anything that does not feel necessary. That is the whole design in
about 250 lines, and the bits you find pointless are the bits worth arguing about.
