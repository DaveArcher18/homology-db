# Gabriel Ong — 18 November 2026

Takeaways only. Written from the meeting notes; not a transcript.

## Typelake and scope boundaries

- Gabriel explored **Typelake** (`github.com/tertius-ai/typelake`, `schemas/`) — an
  exhaustive ground-up enumeration: finite topological spaces up to 8 points,
  simplicial complexes up to 6 vertices, finite group cohomology up to order 12.
- It grows factorially and so will not reach interesting spaces; the smallest
  triangulation of `RP^4` is around 16 vertices.
- **Agreed: Typelake does something different.** Not a conflict with this project.
- **Staged schema confirmed**: the schema reflects what we have now, not aspirational
  future scope. Today that means current data plus Steenrod operations.
  Infinity-categorical and loop-map classification work is far future and is not a
  schema constraint now.

## Tech stack and hosting

- **Frontend: Next.js.** Ships with AI-maintainable docs, which fits agent-authored
  work. Static export keeps the programming simpler.
- **Hosting: Cloudflare static site plus the free Cloudflare database (up to 5 GB).**
  Buys at least a few months of runway.
- **All computation stays offline.** Nothing is computed on the fly.
- **Database: move to a relational DB now**, to avoid a painful later migration.
  Frequent schema migrations are acceptable.

## Schema design

- The core challenge is **variable-length data** — homology, cohomology, homotopy
  groups — because lazy or infinite columns are not viable in a relational database.
- MongoDB / document DB was considered and is **not preferred** unless it clearly
  justifies itself.
- Gabriel's proposal: **fixed-width columns with a cap, around 1,000** (100 would also
  be fine).
- **Open**: computed (finite, modelled) spaces versus theoretically known ones
  (`RP^∞`, `CP^∞`, spheres). Option: separate tables. **David to decide and propose**;
  Gabriel defers on database architecture.
- **Terminology still to be fixed** (for example "spaces" versus the other candidate).
  Can be settled in a migration; not blocking.

## Next steps

| Action | Owner |
| --- | --- |
| Audit the current data representation; draft a defensible schema | David |
| Compute Steenrod operations on cohomology | Gabriel |
| Explore the Typelake repository with agents | David |

---

## Reading, added after the meeting

- **The "fixed-width columns, cap 1,000" proposal cannot be implemented on D1.**
  Cloudflare documents a hard limit of **100 columns per table**, on both plans. A
  table cannot hold one column per degree at any useful depth, and 100 columns would
  exhaust a table's entire budget. Degrees have to be **rows**, and the "cap"
  belongs in a coverage claim rather than in the column list. See
  `docs/research/cloudflare-d1-limits-v0.1.md`.
- The intent behind the cap — bounded, predictable, no lazy evaluation — survives
  intact under a row-per-degree design, because SQLite has no row limit and the only
  real ceiling is storage.
- The notes do not record any concrete queries, so *Research the questions
  topologists actually ask* (#27) is still open.
- "Move to a relational DB now" settles the timing question, not the authority
  question (SQL versus a typed model). That remains #20.
