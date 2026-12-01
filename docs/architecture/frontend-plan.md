# Frontend plan — Next.js static + a D1 query Worker

Implements ADR 0006 against the database that now exists (198 spaces in D1). This
is a plan, not a decision record; the decisions inside it are marked.

## What already exists

The spike at `spikes/frontend-next/app` has the shape we want and is the reference
for versions and config: Next 16, `output: "export"`, `trailingSlash: true`,
routes `/`, `/spaces/[id]`, `/search`, `/query`. It reads a 4 MB fixture. It will be
replaced, not extended.

## Build path

`next build` with `output: "export"` produces `out/`. Pages are pre-rendered, so
the build needs no runtime database.

**Open decision: what the build reads.** Two options:

- **Corpus (recommended).** `corpus/cohomology-tables-v1/` is the exact bytes that
  were loaded into D1, and the manifest carries the upstream commit. The build is
  then offline, deterministic and reproducible in CI.
- **D1 over HTTP** at build time. Truer to ADR 0007 ("rendered output derives from
  the canonical store"), but it makes the build depend on a network and a token.

Either way, every page carries the corpus manifest hash and the upstream commit in
its footer, so a page can be traced to the data that produced it.

## Routes

| Route | Renders | Source |
| --- | --- | --- |
| `/` | index, counts, one-line orientation | manifest |
| `/spaces/[id]` | groups, ring, Steenrod, citations, provenance | corpus |
| `/search` | client-side text search over names and aliases | a small index, see below |
| `/query` | structured filters, results linking to space pages | Worker → D1 |

`generateStaticParams` reads the 198 ids from the manifest.

## Space page

Three sections, in the order a reader needs them.

1. **Groups** — one table per theory, degrees as rows, `rank` plus torsion as
   `Z/2 ⊕ Z/4`. The `group_values` reading shape maps directly.
2. **Ring** — the presentation string, then products grouped by factor pair.
   Generators are labelled in the table so a product reads `x · y = x²`.
3. **Steenrod** — the new part. For each prime present:
   - the class list by degree (the coordinate system, stated once);
   - one table per operation family, rows `(source degree, source class)`, columns
     the target degree, cells the image or `0`;
   - the coverage claim ("complete through degree 4; zero above"), the slot rule,
     and the provenance line: `fpkernel 1.0.0 · julia 1.12.7 · commit b82b470 ·
     facets fc8b9afe…`.
   - `characteristic_classes` as a short table beside it (Wu and Stiefel–Whitney).

A zero image must render as `0`, never as an empty cell. That is the whole point of
storing zero rows, and the page is where it becomes visible.

## Query API

One Worker, `worker/index.ts`, bound to `DB`. Routed before static assets.

```ts
GET /api/spaces/:id        // groups, ring, steenrod as JSON (for client-side use)
GET /api/query?<filters>   // structured search, returns space summaries
GET /api/health
```

The filter set is deliberately small and each maps to one SQL predicate, so the
query UI is a form over a known grammar rather than a query language.

| Filter | Predicate |
| --- | --- |
| `theory` | `groups.theory_id = ?` |
| `variant` | `groups.variant = ?` |
| `degree` (min/max) | `groups.degree BETWEEN ? AND ?` |
| `min_rank` | `groups.rank >= ?` |
| `torsion_divisible_by` | `EXISTS (… order_value % ? = 0)` |
| `vanishes_above` | `coverage.vanishes_above <= ?` |
| `has` (`ring` \| `steenrod`) | `EXISTS` on the corresponding table |
| `sq_nonzero` (`k`, optional degree) | `EXISTS (… op='Sq' AND power=? AND terms <> '[]')` |

That last row is the filter this whole schema was shaped for. It is a `WHERE`, not
a parse, exactly as the query above proved against D1.

Pagination is `LIMIT`/`OFFSET` with a hard cap; the largest result set is 198.

## Search

Text search stays in the browser: a generated `search-index.json` of
`{id, name, aliases, kind}` for 198 spaces is a few KB. No Worker round trip for
typing. The Worker is for structure, not text.

## Indices

Present: `groups(theory_id, variant, degree)`, `groups(rank)`,
`group_torsion(order_value)`, `steenrod_actions(op, power, source_degree)`,
`steenrod_actions(target_degree)`, `cohomology_generators(theory_id, degree)`.

Missing: `spaces(kind)` if we ever filter on finiteness, and nothing else yet.
Measure before adding.

## Milestones

1. **Scaffold** — app at the repo root (`app/`), `next.config.ts`, `worker/`,
   `wrangler.jsonc` with `assets` + `DB`. Home page and one space page, built from
   the corpus. `npm run build` passes.
2. **Groups and ring** — the two existing sections, rendered from the corpus.
3. **Steenrod** — the section above, including zero images and provenance.
4. **Query** — Worker endpoints, then the form, then results.
5. **Cleanup** — delete `dist/atlas.html`, `static_atlas/` and `spikes/` once the
   new pages can answer what the old page answered.

## Non-goals for this pass

- CW-complex or cell diagrams.
- Editing, user accounts, saved queries.
- Infinite or periodic subjects (#35).
- Generalised theories (#36).
