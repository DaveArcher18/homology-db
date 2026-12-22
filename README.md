# Homology Atlas

A read-only reference for the homology, cohomology, cup-product rings and Steenrod
operations of 212 spaces, with a public read-only MCP endpoint at `/mcp`.

**Live: [homology-db.homology-db.workers.dev](https://homology-db.homology-db.workers.dev)**

## What is in it

- **212 spaces**, each with ordinary homology and cohomology over `Z`, `Q` and
  `F_2 … F_11` — seven coefficient theories, 1,484 theory records. Fourteen are
  derived projective spaces (RP^n and CP^n to n = 10, and RP^∞ and CP^∞), marked
  as derived and validated against the six computed projective records.
- **Cup-product rings** as a presentation plus a basis × basis square, with the
  sparse product list as the fallback above twelve classes.
- **Steenrod operations** at the primes 2, 3, 5, 7 and 11: `Sq^k`, `P^k` and `β`,
  as matrices on those classes. A zero image is stored as a zero, never omitted.
- **Coverage claims** per theory and aspect, so a missing value is only read as
  zero when the claim says so.
- **Structured search** over the database: torsion, an exact group, a Steenrod
  image, and a vanishing or non-vanishing characteristic class. Every condition
  must hold, and the query is the URL.

## How it works

```text
cohomology-tables (upstream, CC0-1.0)
        │  scripts/project_cohomology_tables.py
        ▼
corpus/cohomology-tables-v1/          the import source, git-tracked
        │  scripts/import_corpus.py
        ▼
schema/v0.2.sql + schema/projection.sql  ──►  D1 (the canonical store)

next build reads corpus/  ─────►  out/  ─────►  Workers static assets
browser query form  ──────────►  /api/query (worker/index.ts)  ─────►  D1
agents/connectors  ───────────►  /mcp (worker/index.ts)        ─────►  D1
```

Pages are rendered from the corpus at build time, so browsing costs no database
reads. D1 answers only the query form.

## Run it

```sh
npm ci
npm run dev            # http://localhost:3000 (no /api/query in dev)
npm test               # Node tests: formatting, TeX, query, domain and MCP runtime
npm run build          # static export into out/
npm run smoke          # rendered-page, banned-word and raw-math checks
npm run preview:remote # Worker + assets + real D1 on localhost
npm run deploy         # build, then wrangler deploy
```

Data work needs a checkout of the upstream repository:

```sh
python3 scripts/project_cohomology_tables.py --gabriel ../cohomology-tables
python3 scripts/import_corpus.py
python3 -m unittest discover -s tests -p "test_*.py"
```

The second command writes a local SQLite database at
`/tmp/homology-db-v01.sqlite3` and runs the import record checks and projection
gates. D1 is updated by delta only; see `docs/architecture/d1-write-budget.md`
for why.

## Provenance

Every value is a computed record, except the fourteen derived projective spaces, whose pages say so. The computed spaces are matched to the upstream catalogue by
the SHA-256 of their canonical facet list where the presentations agree — 145 of
198 — and by a reviewed name table for the classical spaces, where our model is a
CW complex and theirs is a triangulation. Over `Z`, cohomology groups are derived
from homology by universal coefficients; the loader says so.

The corpus records the upstream commit, the catalogue hash and, per record, the
kernel version, Julia version and facets hash.

## Repository

| path | |
| --- | --- |
| `app/` | Next.js pages, rendered from the corpus |
| `lib/` | corpus reader, TeX formatting, shared formatters |
| `worker/` | the only runtime database access |
| `schema/` | v0.2 canonical and derived projection schemas |
| `corpus/` | the import source |
| `scripts/` | projection, importer, checks |
| `tests/` | schema fixture and unit tests |
| `docs/` | current contracts, ADRs, cited evidence and the [change framework](docs/architecture/change-framework.md) |

## Licence

Code is MIT (`LICENSE`). The upstream records are CC0-1.0. Third-party texts and
data retain their own licences; see `docs/LICENSING.md`.
