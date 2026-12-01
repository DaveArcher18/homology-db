---
status: accepted
---

# D1 is the canonical store; static pages are derived renderings

The atlas has three distinct roles, and conflating them caused a real
disagreement about where the data lives:

| Role | What it is |
| --- | --- |
| **Import source** | `corpus/` — git-tracked JSON and triangulations. The input that gets loaded. |
| **Canonical store** | **The D1 database.** This is the database of record. |
| **Rendered output** | `out/` — static HTML generated from D1. |

The static pages therefore duplicate *bytes*, not *truth*. They are a rendering,
in the same sense that a printed report is not a second database.

## Consequences

- **The page build reads D1**, not a parallel data source. Roughly 40,000 rows per
  build; against 5,000,000 rows read per day that is about 125 builds a day on the
  free tier.
- **Corrections happen in the import source and are reloaded**, then republished.
  There is no second store to keep in sync.
- **Any future query surface reads the same database**, so there is exactly one
  place where a value can be wrong.
- **There is no download endpoint in v0.1.** David's decision: the repository is
  open source, so the corpus is reachable from git, and a generated export is not
  worth building yet. If a citation needs a fixed artifact later, that is a new
  decision rather than an assumption baked in now.

## Page rendering, and the escape hatch

v0.1 keeps space pages **static**, with their data baked in at build time:

- a page view costs nothing, which is the entire hosting model;
- pages work with JavaScript disabled, which matters for citation and for readers
  on restricted browsers.

The duplication is accepted with a written threshold. **When `out/` exceeds roughly
500 MB, or 10,000 files, space pages move to runtime rendering from D1**: the page
becomes a shell, the data arrives from the query Worker, and the static output
shrinks to the landing page and the shells.

That switch is a change in how a page gets its data. It is not a data migration,
because D1 was canonical from the start — which is the point of this decision.

The free tier's 20,000-files-per-version ceiling is the hard limit that makes the
threshold necessary rather than stylistic; at roughly 5.3 files per space route we
would reach it around 3,700 spaces.
