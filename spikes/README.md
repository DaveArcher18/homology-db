# Session 1 spikes

These are throwaway probes for the first architecture/frontend decision. They are
not production code and should be deleted or archived once their decisions are
recorded.

## Contents

| Directory | Purpose |
| --- | --- |
| `../docs/architecture/recon-2026-11-17.md` | Hostile audit of the current repo, data flow, tests, and cleanup candidates |
| `frontend-astro/` | Astro + React islands + shadcn/ui frontend candidate |
| `frontend-next/` | Next.js App Router + shadcn/ui frontend candidate |
| `data-contract/` | Canonical data contract, validation results, SQLite queries, Postgres sketch |

All four were built on `spike/session-1`, not one branch per spike.

## Shared fixture

`fixture/atlas-fixture.json` contains real snapshot metadata and 20 real
conceptual spaces extracted from the current `dist/atlas.html` bootstrap. It is
the same fixture for both frontend candidates.

See `fixture/README.md` for the selected spaces.

## Frontend side-by-side

Measured on the same machine, warm builds, same fixture. Size columns are
uncompressed on disk / gzip.

| | Astro | Next.js |
| --- | --- | --- |
| Version | Astro 7.4.12, React 19.3.1 | Next 16.4.6, React 19.3.1 |
| Static pages | 23 | 26 |
| Warm build | ~0.5 s | 3.16 s |
| Output | 1.0 MB | 4.7 MB |
| JS on `/search` | 235 KB / 75 KB gzip | 620 KB / 192 KB gzip |
| JS on a detail page | 0 KB | 564 KB / 173 KB gzip |
| Source | 16 files, 1,375 lines | 17 files, 1,419 lines |
| Dependencies / dev | 11 / 4 | 10 / 4 |
| Typecheck | separate `astro check` | inside `next build` |

Both candidates pass the same runtime checks in headless Chrome: search filters,
UI SDK clear button and focus recovery, URL-restored query state, detail render,
and no console errors or failed requests.

Recorded defects found by runtime verification:

- Astro: `key` prop on a `Badge` inside an `.astro` page; only `astro check`
  caught it.
- Next: static params with colons arrived percent-encoded, so every detail page
  rendered the 404 boundary until the id was decoded.

Recommendation: **Astro**, provisional on the full-corpus build. See
`frontend-astro/README.md` and `frontend-next/README.md` for the argument and
the pain points.

## Review order

1. Read `docs/architecture/recon-2026-11-17.md`.
2. Open both frontend `README.md` files and run the apps locally.
3. Read `spikes/data-contract/README.md` and inspect the validation results.
4. Record decisions as ADRs before any production refactor.
5. Use `/grill-with-docs`, `/to-spec`, `/to-tickets`, and `/implement` for the
   first real slice.
