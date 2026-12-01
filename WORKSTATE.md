# Work state

_Last updated 2026-11-26._

## What this is

A read-only atlas of 198 spaces: homology, cohomology, cup-product rings and
Steenrod operations, computed by Gabriel Ong's `cohomology-tables` (CC0-1.0) and
published as a static site with a D1-backed query form.

Live: <https://homology-db.homology-db.workers.dev>

## Current state

| | |
| --- | --- |
| Schema | v0.1, 15 tables and 3 views (`schema/v0.1.sql`); ADR 0008, 0009 |
| Corpus | 198 spaces, 1,386 theory records, 11 MB |
| D1 | loaded: 198 spaces, 8,376 Steenrod actions, 0 dangling coordinates; `meta.corpus_sha256` recorded |
| Site | static export, 203 pages; live |
| Query | `/api/query`, ten filters, verified against D1 |
| Tests | `npm test` (13) and `python3 -m unittest discover -s tests` (15) |
| Write budget | 100,000 rows/day; D1 receives deltas only |

## Layout

`app/` pages · `lib/` corpus reader and formatters · `worker/` query API ·
`schema/` DDL · `corpus/cohomology-tables-v1/` import source ·
`scripts/` projection, importer, checks · `tests/` · `docs/`.

## Decisions

- ADR 0006: static Next.js on Workers with one query Worker.
- ADR 0007: D1 is the canonical store; `corpus/` is the import source.
- ADR 0008: the v0.1 relational schema.
- ADR 0009: Steenrod storage — class rows, derived ledger, one row per image.
- Families are corpus-only (browse metadata, not in D1).
- Math is rendered as unicode at build time, not KaTeX.
- The old pipeline and its migrations were deleted; `dist/atlas.html` is frozen
  until the hero templates and knowls exist.

## Open work

| issue | what |
| --- | --- |
| #21 | corpus load — done locally and in D1; close after the next delta |
| #35 | infinite and periodic subjects |
| #36 | infinite coefficient rings `Z` and `Q` |
| #37 | glossary as inline knowls |
| #25 | repo layout |
| #27, #28, #29 | practitioner research, filter set, JS budget |

Stale and ready to close: #12, #13 (old family reviews), #22 (`export_static_atlas`
is deleted), #23 (query mechanism is built), #34 (Steenrod storage is ADR 0009).

## Next

1. Family description templates — restores the old per-space hero sentence that
   the deleted pipeline generated (`docs/architecture/ui-reconstruction.md`).
2. Knowls (#37).
3. Close the stale tickets.
4. Follow-ups from the 30 November review — space-page views, projective
   families, and the correctness/formalisation thread
   (`docs/meetings/2026-11-30-gabriel.md`).
