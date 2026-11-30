# Changelog

## v0.1 — 2026-11-30

- **Schema v0.1**: 15 tables and 3 views. A space is a homotopy type; groups are
  rank plus torsion; the chosen cohomology classes are rows; Steenrod operations
  are one row per computed image, with zero images stored.
- **Corpus**: 198 spaces projected from `cohomology-tables` (CC0-1.0), 1,386
  theory records, matched by facet hash or a reviewed name table.
- **Steenrod storage** (ADR 0009): a derived slot ledger, checked at import
  against the producer's own; three verification views.
- **Atlas site**: static Next.js export on Workers assets, rendered from the
  corpus, so browsing costs no database reads.
- **Query Worker**: one structured endpoint over D1, ten filters, same-group
  semantics.
- **Trust**: `meta.corpus_sha256`, `verify_v01.py`, and `/api/health` let anyone
  check that the database and the corpus are the same build.
