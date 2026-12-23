# Record-level consistency checks as an import and CI gate

Status: accepted. 2026-12-17. Follows the 2026-12-16 review-path memo
(`docs/research/verification-homology-db.md`). Raises the total line budget from
10,000 to 11,500.
Note: the total line budget is superseded by ADR 0020 (2026-12-23); the record
checks gate and the per-file 500-line limit remain.

## Decision

Port the record-level checks over `cohomology-tables` JSON into pure-standard-
library Python in `scripts/ring_checks.py` and `scripts/record_checks.py`:

- `scripts/record_checks.py` runs on every import (`scripts/import_corpus.py`)
  and therefore in CI, and standalone as `python3 scripts/record_checks.py`.
- It checks the 198 spaces computed by `cohomology-tables` (the 194 catalogue
  records and 4 catalogue-derived records). The 14 derived projective spaces
  remain covered by the projective-rule test in `tests/test_projective.py`.
- No schema, corpus or D1 data changes.

The runner reports 23 named checks over 14,170 passing instances; the complete
definitions, scope and limits live in `docs/architecture/record-checks.md`,
and `CHECK_NAMES` plus a unit test keep that table and the registry in sync:

- 19 ring/homology/Steenrod checks (13,528 instances): graded commutativity,
  associativity, torsion annihilation (over Z), presentations relations and
  Hilbert function, Poincaré duality, Euler characteristic against the
  f-vector, universal coefficients over fields and Z, Künneth Betti numbers and
  cup-rank profiles, connected-sum Betti numbers and cup ranks below the top,
  intersection forms symmetric and unimodular, even form iff v₂ = 0, Rokhlin
  σ ≡ 0 mod 16, van der Blij c·c ≡ σ mod 8, Z/Q signature agreement, and the
  literature (b₂, |σ|, parity) values for nine 4-manifolds.
- The p = 5 lens linking-form square-class check (4 instances). The upstream
  script also asserts the top cocycle is supported on one facet with
  coefficient ±1; the projected corpus drops cocycle representatives, so this
  gate checks the stored β and product coefficients instead.
- Three homotopy checks (638 instances): mod-C Hurewicz vanishing below the
  p-connectivity, mod-C Hurewicz at the p-connectivity, and rational πₙ ranks of
  simply connected closed 4-manifolds with b₂ ≥ 2.

The memo's prose says “18 record-level checks”, but its table and runner have 19
named ring/homology/Steenrod checks; adding the 4 lens instances gives exactly
the 13,532 instances the memo quotes. The gate's counts reproduce the research
runner's numbers.

These are consistency checks on stored records. They do not recompute from the
facets, certify correctness, or claim human review.

## Budget

The two modules and their test add about 970 lines across three files, and were
split to keep every file at or below 500 lines. The total budget becomes
11,500 lines; the per-file 500-line limit is unchanged. The budget counts only
shared source code: the 212 space JSON files and the 241 exported pages are
outside it, and the space UI is the single dynamic route plus its shared
components, counted once as before.
