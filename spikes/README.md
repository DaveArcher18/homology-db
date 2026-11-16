# Session 1 spikes

These are throwaway probes for the first architecture/frontend decision. They are
not production code and should be deleted or archived once their decisions are
recorded.

## Branches

| Branch | Purpose |
| --- | --- |
| `spike/recon` | Hostile audit of the current repo, data flow, tests, and cleanup candidates |
| `spike/frontend-astro` | Astro + React islands + shadcn/ui frontend candidate |
| `spike/frontend-next` | Next.js App Router + shadcn/ui frontend candidate |
| `spike/data-contract` | Canonical data contract, validation failures, SQLite queries, Postgres sketch |

## Shared fixture

`fixture/atlas-fixture.json` contains real snapshot metadata and 20 real
conceptual spaces extracted from the current `dist/atlas.html` bootstrap. It is
the same fixture for both frontend candidates.

See `fixture/README.md` for the selected spaces.

## Review order

1. Read `docs/architecture/recon-2026-11-17.md` on `spike/recon`.
2. Open both frontend `README.md` files and run the apps locally.
3. Read `spikes/data-contract/README.md` and inspect the validation failures.
4. Record decisions as ADRs before any production refactor.
5. Use `/grill-with-docs`, `/to-spec`, `/to-tickets`, and `/implement` for the
   first real slice.
