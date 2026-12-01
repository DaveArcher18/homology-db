# Code inventory and pruning review

2026-11-26. Scope: tracked files only, 607 of them, 65 MB. The product code is
24 files and 3,678 lines; everything else is data, docs, agent tooling or
scaffolding from the previous pipeline.

## 1. Product code

| file | lines | responsible for | verdict |
| --- | ---: | --- | --- |
| `schema/v0.1.sql` | 323 | The schema: 14 tables, 2 views. | keep |
| `scripts/project_cohomology_tables.py` | 458 | Gabriel checkout → `corpus/`: matching, trimming, family fields. | keep |
| `scripts/import_v01.py` | 534 | `corpus/` → SQLite, plus the four checks. | **split** checks out |
| `tests/test_v01_schema.py` | 242 | RP⁴ fixture: what the schema accepts and refuses. | keep |
| `worker/index.ts` | 144 | `/api/query`: filter grammar → SQL. | keep |
| `lib/corpus.ts` | 171 | Read the corpus at build time; types. | keep |
| `lib/tex.ts` | 77 | TeX → unicode; ring-presentation formatting. | keep |
| `lib/labels.ts` | 6 | `theoryLabel`. Client-safe, no `node:fs`. | keep |
| `app/globals.css` | 320 | Design system: tokens, light/dark, components. | keep |
| `app/layout.tsx` | 59 | Shell: header, tabs, footer, theme script. | keep |
| `app/page.tsx` | 46 | Home. | keep |
| `app/about/page.tsx` | 36 | About copy. | keep |
| `app/components/math.tsx` | 22 | `<Math>` over `tex.ts`. | keep |
| `app/components/tabs.tsx` | 30 | Active-tab nav (client). | keep |
| `app/components/theme-toggle.tsx` | 50 | System/light/dark cycle. | keep |
| `app/spaces/page.tsx` | 29 | Spaces index shell. | keep |
| `app/spaces/spaces-index.tsx` | 121 | Search and family filter (client). | keep |
| `app/spaces/[id]/page.tsx` | 80 | Space page shell. | keep |
| `app/spaces/[id]/theory-section.tsx` | 198 | Coefficient selector, groups, ring, cup products. | **dedupe** |
| `app/spaces/[id]/steenrod-section.tsx` | 199 | Per-prime operations, collapsed zero primes. | **dedupe** |
| `app/query/page.tsx` | 41 | Query shell + build-time id→slug map. | keep |
| `app/query/query-form.tsx` | 257 | The form, fetch, states, results table. | keep |
| `next.config.ts`, `tsconfig.json`, `package.json`, `wrangler.jsonc` | — | Config. | keep |

### Structural findings

- **`imageText` is duplicated** in `theory-section.tsx` and `steenrod-section.tsx`;
  `groupText` lives only in the former. Extract both to `lib/format.ts` (~40 lines)
  and both components drop about 25 lines. This is the only real duplication in the
  code.
- **`import_v01.py` is 534 lines**, over the 500-line rule, and mixes loading with
  verification. Split `check_slots`, `check_ledger`, `check_dangling`,
  `check_coverage` into `scripts/checks_v01.py`.
- `Space.summary` is no longer rendered (hero paragraph removed) but is still in the
  corpus and the type. Keep the data — it is the family blurb we will render under a
  correct label — but the type field can wait.

## 2. Data

| path | files | size | verdict |
| --- | ---: | ---: | --- |
| `corpus/cohomology-tables-v1/` | 199 | 12 MB | **keep** — the import source |
| `corpus/computed-rings-v1/` | 14 | 13 MB | **delete** — superseded by the projection |
| `corpus/steenrod-cw49-v1/` | 2 | 1.9 MB | **delete** — old spectra dataset, out of scope |
| `corpus/chromatic-v1/` | 2 | small | **delete** — old corpus |
| `corpus/v0.0.1/` | 1 | 24 KB | **delete** — a manifest spec with no data |
| `dist/atlas.html` | 1 | 20 MB | **keep until parity** — the only copy of the old UI and its generated text |

Nothing in code reads the four old corpora; the only reference is the stale GitHub
Pages workflow.

## 3. Documentation (94 files)

| area | verdict |
| --- | --- |
| `docs/adr/` (9) | keep — 0006–0009 are the live decisions; 0001–0005 are history |
| `docs/architecture/` (7) | keep — but `recon-2026-11-17.md` and `static-data-bundle-v1.md` are superseded by the ADRs |
| `docs/research/` (20) | keep the four that fed v0.1 (`computing-homology-and-steenrod`, `gabriel-cohomology-tables`, `cloudflare-d1-limits-v0.1`, `gpu-acceleration-2026-11`) plus `icerm-lmfdb-knowl-review` (#37). The other 15 predate the decision. |
| `docs/planning/` (8) | **delete** — v0.0.1 planning, superseded |
| `docs/contracts/` (5) | **delete** — v0.0.1 contracts for a schema that no longer exists |
| `docs/upstream/lmfdb/` (8) | **delete** — data survey for an import path not taken |
| `docs/audits/` (3) | **delete** — audits of the deleted pipeline |
| `docs/reviews/` (3) | **delete** — the old family review process |
| `docs/meetings/` (7) | keep — dated records |
| `docs/agents/` (4) | keep — operating instructions |
| Root: `WORKSTATE.md` (631), `TESTLOG.md` (1,095) | **rewrite/delete** — both describe the old pipeline |
| Root: `LOOM_START_HERE.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `README.md` | review — likely stale commands and counts |
| `docs/TEST_DRIVE.md`, `REVIEW_PROCESS.md`, `REVIEW_AGENT_RUN.md`, `QA_WITH_GABRIEL.md`, `NEXT_STEPS.md`, `LOOM_WALKTHROUGH.md` | **delete** — old process docs |

## 4. Scaffolding and tooling

| path | files | verdict |
| --- | ---: | --- |
| `.scratch/` | 68 | **delete** — classical-spaces-v1, family-workbench-v1, space-reading-v1: old build scaffolds |
| `spikes/` | 62 | **delete** — Astro and Next spikes plus a Postgres data contract; the app exists |
| `.underbite/` | 6 | **delete** — PRD and feature notes from the previous process |
| `qa/` | 2 | **delete** — audit JSON for the deleted preview |
| `.agents/skills/` | 103 | keep — agent tooling, not product code |
| `homology_db/` | 1 | **delete** — an empty package nobody imports |
| `scripts/run_unittest_shard.py` | 1 (130) | **delete** — sharding for a 27-file suite that no longer exists |

## 5. CI and templates

- `.github/workflows/deploy-atlas-pages.yml` — deploys the old atlas to GitHub
  Pages. **Delete**; deployment is `wrangler deploy`.
- `.github/workflows/test-pull-request.yml` — runs the 8-shard unittest runner.
  **Rewrite** as two jobs: `npm ci && npm run build`, and
  `python -m unittest tests.test_v01_schema`.
- `.github/ISSUE_TEMPLATE/` — 7 templates. Keep `config.yml`, `space-request.yml`,
  `website-bug.yml`; delete the family and spectrum templates.

## 6. What is missing (not pruning)

- No test for the pure formatters (`texToHtml`, `presentationToHtml`) or for
  `buildQuery`. Both are pure functions and cheap to test with `node:test`.
- `WORKSTATE.md` no longer describes the project. A 50-line current state would
  replace 631 lines of history that is already in git.

## 7. Proposed commits

1. **Delete dead scaffolding** — `.scratch`, `.underbite`, `qa`, `spikes`,
   `homology_db`, the four old corpora, `run_unittest_shard.py`. No code depends on
   any of it.
2. **Rewrite CI** — one build job, one test job; delete the Pages workflow and the
   stale issue templates.
3. **Docs triage** — delete the areas listed above; rewrite `WORKSTATE.md` and
   `README.md`.
4. **Deduplicate** — `lib/format.ts`; split `import_v01.py`.
5. **Delete `dist/atlas.html`** once the hero template decision is made.

## Executed 2026-11-26

- **Deleted**: `.scratch/` (68 files), `spikes/` (62), `.underbite/` (6), `qa/` (2),
  `homology_db/` (1), the four old corpora (19 files, 15 MB),
  `scripts/run_unittest_shard.py`, the GitHub Pages workflow, and five issue
  templates.
- **CI**: one workflow (`.github/workflows/test.yml`) with two jobs — `npm ci`,
  `npm test`, `npm run build`; and `python3 -m unittest discover -s tests`.
- **Code**: `lib/format.ts` (shared `groupText` / `imageText`);
  `scripts/checks_v01.py` (the four checks, 189 lines); `import_v01.py` down from
  534 to 359 lines.
- **Tests**: `tests/format.test.ts`, `tests/tex.test.ts`, `tests/query.test.ts`, 13
  cases, run with `npm test`. They found a real bug on first run: a space after a
  LaTeX command was being eaten (`A \oplus B` → `A ⊕B`).
- **Remaining**: docs triage (needs a keep-list), and `dist/atlas.html` until the
  hero templates and knowls exist.
