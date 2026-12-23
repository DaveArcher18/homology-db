# Spectral sequence corpus inventory

Date: 2026-12-23. Branch: `research/bockstein-ext-rs`.

Status: measured inventory for the first Bockstein and `ext-rs` spikes. This note
reads the shipped corpus only. It makes no D1 writes, no schema decision, and
claims no Adams `E_2` or differential results.

## Method and reproducibility

From the repository root:

```sh
python3 prototype/spectral-inventory/inventory.py
```

The script is [prototype/spectral-inventory/inventory.py](../../prototype/spectral-inventory/inventory.py).
It uses only Python 3 standard library modules, reads
`corpus/cohomology-tables-v1/spaces/*.json` in sorted filename order, and writes
nothing. Every number below comes from that run.

Definitions used by the script:

- **Complete action data** means every expected slot is present with status
  `computed` or `zero_by_degree`; every `computed` slot has one coordinate
  vector per source class; every coordinate vector has the target degree rank;
  no extra operation entries exist. `zero_by_degree` is a known zero and carries
  no entries.
- **Complete beta/Sq^1 matrix** applies the same check to `Sq^1` at `p = 2` and
  `beta` at odd `p`. Missing records, missing slots, unknown statuses, unknown
  ranks and mismatched coordinates are counted as incomplete/unknown, never as
  zero. This is completeness of the *recorded slots and bases* only.
- **Bounded first-Bockstein `E_2` completeness** adds coverage to that raw
  matrix check. Every outgoing `beta` on the recorded basis must either land in
  a recorded target basis or be provably zero because the space has
  `coverage.kind == complete_finite_cw` and `coverage.upper_vanishing_starts_at`
  bounds the target degree. A periodic or `missing_coverage` top outgoing beta
  with no recorded target stays unknown/partial. Missing/skipped records are not
  complete.
- **Nonzero** means at least one coordinate string is not `"0"`. Empty
  coefficients mean the target group is zero, which is a recorded zero rather
  than an unknown.
- **Module rank** is the sum of reported cohomology ranks in the degrees present
  in the record. Periodic/truncated records count only the reported window.

## Corpus summary

- Space files: **212**.
- Space-level Steenrod provenance: **198 `upstream_computed`**, **14
  `derived_projective`**.
- Catalogue source: **194 `dist/atlas.html`**, **4 `derived_from_upstream`**,
  **14 `derived:projective`**.
- Coverage kinds: **206 `complete_finite_cw`**, **2 `periodic`**, **4
  `missing_coverage`**.
- Every one of the 212 spaces has all 5 prime records present: **1060** Steenrod
  records. Status is **990 `computed`** (engine `FpKernel`) and **70 `derived`**
  (engine `derived:projective`). No record is missing or unknown.
- Raw recorded beta/Sq^1 matrices are **212/212** complete at every prime, but
  coverage-aware bounded first-Bockstein `E_2` completeness is **206 complete,
  6 partial, 0 skipped** at every prime (complete: 194 upstream, 12 derived;
  partial: 4 upstream, 2 derived).

## Per-prime inventory

Raw `Complete beta/Sq^1` includes both upstream and derived records; the split
is the same at every prime: 198 upstream plus 14 derived. Coverage-aware
bounded `E_2` completeness is separately 206 complete (194 upstream / 12
derived) and 6 partial (4 upstream / 2 derived) at every prime.

| p | Records present | Raw complete beta/Sq^1 | Bounded E_2 complete (upstream/derived) | Bounded E_2 partial (upstream/derived) | Spaces with nonzero beta/Sq^1 (upstream/derived) | Nonzero beta/Sq^1 entries / total | Module rank median / mean / max | Operation entries |
|---:|---:|---:|---:|---:|---:|---:|---:|---|
| 2 | 212 | 212 | 206 (194/12) | 6 (4/2) | 87 (81/6) | 341 / 1751 | 6 / 12.80 / 476 | Sq=2151 (nonzero 462) |
| 3 | 212 | 212 | 206 (194/12) | 6 (4/2) | 23 (23/0) | 27 / 1734 | 4 / 11.22 / 476 | P=70 (nonzero 48), beta=1734 (nonzero 27) |
| 5 | 212 | 212 | 206 (194/12) | 6 (4/2) | 17 (17/0) | 22 / 1718 | 4 / 11.13 / 476 | P=29 (nonzero 26), beta=1718 (nonzero 22) |
| 7 | 212 | 212 | 206 (194/12) | 6 (4/2) | 9 (9/0) | 9 / 1694 | 4 / 11.02 / 476 | P=14 (nonzero 14), beta=1694 (nonzero 9) |
| 11 | 212 | 212 | 206 (194/12) | 6 (4/2) | 1 (1/0) | 1 / 1678 | 4 / 10.94 / 476 | beta=1678 (nonzero 1) |

At every prime, raw `present-but-incomplete=0` and `missing=0` for the
beta/Sq^1 matrix, and all 212 cohomology theory sections are present. That raw
212/212 count covers recorded slots and bases; it is not a statement that every
space has known `E_2` in every degree. The coverage-aware count is 206 complete
and 6 partial because these spaces have an outgoing beta on their top recorded
class whose target lies outside the recorded basis with no upper-vanishing
bound:

- `complex-projective-space-infinity` (`periodic`)
- `real-projective-space-infinity` (`periodic`)
- `n7-xs1`, `n8-xs1`, `n9-xs1`, `n10-xs1` (`missing_coverage`)

Those top-degree `E_2` entries remain unknown, not zero. Module rank minimum is
1 at every prime. The largest single-degree rank is **475 at degree 2 in
`random-2-complex-25`**; that space is the rank-476 outlier for every prime.

p = 2 slot statuses are **1029 `computed`** and **1489 `zero_by_degree`**. The
corresponding odd-prime counts are:

| p | computed slots | zero_by_degree slots |
|---:|---:|---:|
| 3 | 912 | 144 |
| 5 | 818 | 35 |
| 7 | 790 | 11 |
| 11 | 767 | 2 |

No `not computed` or unknown slot status occurs in the current corpus.

### p = 2 operation power breakdown

`Sq^k=total(nonzero)` from the script:

- Sq^1=1751(341), Sq^2=235(60), Sq^3=56(8), Sq^4=45(32), Sq^5=22(2),
  Sq^6=20(8), Sq^7=9(0), Sq^8=9(9), Sq^9=2(0), Sq^10=2(2).

### Odd-prime P power breakdown

- p = 3: P^1=45(34), P^2=20(9), P^3=5(5), beta=1734(27).
- p = 5: P^1=27(24), P^2=2(2), beta=1718(22).
- p = 7: P^1=14(14), beta=1694(9).
- p = 11: beta=1678(1); no P entries.

### p = 2 top module ranks

`rank, top degree, slug, provenance`:

- 476, 2, `random-2-complex-25`, upstream_computed
- 63, 2, `hadamard-torsion-complex-32`, upstream_computed
- 60, 4, `hom-complex-c6-compl-k5-small`, upstream_computed
- 54, 2, `orientable-surface-26`, upstream_computed
- 42, 3, `connected-sum-s2xs1-sum-20`, upstream_computed
- 42, 3, `connected-sum-s2-twist-s1-sum-20`, upstream_computed
- 40, 3, `connected-sum-s2xs1-sum-19`, upstream_computed
- 40, 3, `connected-sum-s2-twist-s1-sum-19`, upstream_computed
- 38, 3, `connected-sum-s2xs1-sum-18`, upstream_computed
- 38, 3, `connected-sum-s2-twist-s1-sum-18`, upstream_computed

The largest p = 2 modules are extreme outliers against a median of 6.

## p = 2 generator action availability

Generators are `Sq^{2^n}`, with `top < k` meaning the reported top degree is too
low for the generator slots to exist.

| generator | applicable | available | available upstream | available derived | partial/missing | not applicable (top < k) | missing record | entries | nonzero entries | spaces nonzero |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sq^1 | 210 | 210 | 196 | 14 | 0 | 2 | 0 | 1751 | 341 | 87 |
| Sq^2 | 208 | 208 | 194 | 14 | 0 | 4 | 0 | 235 | 60 | 24 |
| Sq^4 | 39 | 39 | 25 | 14 | 0 | 173 | 0 | 45 | 32 | 13 |
| Sq^8 | 13 | 13 | 1 | 12 | 0 | 199 | 0 | 9 | 9 | 4 |
| Sq^16 | 4 | 4 | 0 | 4 | 0 | 208 | 0 | 0 | 0 | 0 |
| Sq^32 | 0 | 0 | 0 | 0 | 0 | 212 | 0 | 0 | 0 | 0 |

All applicable generator actions are available as complete recorded actions
(including known `zero_by_degree` images). `Sq^16` has no operation entries
because every applicable slot is unstable, not because data is missing.

## p = 2 nontrivial low operations

"Recorded complete" counts applicable spaces whose full `Sq^k` matrix is
complete. "All-zero spaces" are complete recorded matrices with no nonzero
coordinate.

| operation | applicable | recorded complete | nonzero spaces | nonzero upstream | nonzero derived | all-zero spaces | not applicable | partial/missing | entries nonzero/total |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sq^1 | 210 | 210 | 87 | 81 | 6 | 123 | 2 | 0 | 341/1751 |
| Sq^2 | 208 | 208 | 24 | 10 | 14 | 184 | 4 | 0 | 60/235 |
| Sq^4 | 39 | 39 | 13 | 1 | 12 | 26 | 173 | 0 | 32/45 |

Derived projective records account for much of the nonzero `Sq^2`/`Sq^4`
coverage (14 and 12 nonzero spaces respectively); they must stay labelled as
derived.

## Candidate modules

### 10 smallest p = 2 modules with complete action data

These are ordered by total rank, then top degree, then slug. They are all
`upstream_computed` with `complete_finite_cw` coverage.

| # | slug | total rank | top degree | max degree rank | op entries | nonzero Sq^1 entries |
|---:|---|---:|---:|---:|---:|---:|
| 1 | `point` | 1 | 0 | 1 | 0 | 0 |
| 2 | `moore-3-1` | 1 | 2 | 1 | 0 | 0 |
| 3 | `sum-complex-5-0-1-3` | 1 | 2 | 1 | 0 | 0 |
| 4 | `moore-11-2` | 1 | 3 | 1 | 0 | 0 |
| 5 | `moore-5-2` | 1 | 3 | 1 | 0 | 0 |
| 6 | `moore-9-2` | 1 | 3 | 1 | 0 | 0 |
| 7 | `moore-7-3` | 1 | 4 | 1 | 0 | 0 |
| 8 | `sphere-0` | 2 | 0 | 2 | 0 | 0 |
| 9 | `sphere-1` | 2 | 1 | 1 | 0 | 0 |
| 10 | `sphere-2` | 2 | 2 | 1 | 0 | 0 |

These are useful zero-action controls, but none has a nonzero Steenrod action.

### 10 smallest p = 2 modules with complete action data and nonzero Sq^1

| # | slug | total rank | top degree | max degree rank | op entries | nonzero Sq^1 entries | provenance | coverage |
|---:|---|---:|---:|---:|---:|---:|---|---|
| 1 | `real-projective-space-2` | 3 | 2 | 1 | 1 | 1 | upstream_computed | complete_finite_cw |
| 2 | `klein-bottle` | 4 | 2 | 2 | 2 | 2 | upstream_computed | complete_finite_cw |
| 3 | `connected-sum-s2-twist-s1-sum-l31` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 4 | `hyperbolic-vol-1-01494161` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 5 | `hyperbolic-vol-1-28448530` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 6 | `hyperbolic-vol-1-41406104-a` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 7 | `hyperbolic-vol-1-41406104-b` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 8 | `hyperbolic-vol-1-58864664-a` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 9 | `hyperbolic-vol-1-58864664-b` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |
| 10 | `lens-10-3-1-1` | 4 | 3 | 1 | 2 | 1 | upstream_computed | complete_finite_cw |

## Suggested first spikes

### Bockstein spike

Start at `p = 2`, where `beta = Sq^1` and nonzero examples are thick.

- `real-projective-space-2` is the smallest module with a nonzero `Sq^1`
  (rank 3, top degree 2, one nonzero entry).
- `klein-bottle` is the next control with two nonzero `Sq^1` entries at rank 4,
  top degree 2.
- `sphere-2` and the rank-1 Moore entries are zero-action controls for checking
  `E_2 = ker(beta) / im(beta)` and `beta^2 = 0` without conflating a known zero
  with missing data.

Odd-primary `beta` matrices are complete for all 212 spaces, but nonzero
examples are thinner: 23 spaces at `p = 3`, 17 at `p = 5`, 9 at `p = 7` and 1 at
`p = 11`. Run those after the `p = 2` path, using the same missing/unknown
accounting. Higher Bockstein coefficient lifts are not stored in these records;
this inventory supports only the `E_1`/`E_2` first-Bockstein question.

### ext-rs spike

Use `p = 2` first, with upstream-computed finite spaces and complete action data:

- `sphere-2` (rank 2, top degree 2) as a zero-positive-action baseline.
- `real-projective-space-2` (rank 3, top degree 2) as the smallest nontrivial
  action module.
- `klein-bottle` (rank 4, top degree 2, two nonzero `Sq^1` entries) as the next
  nontrivial module.

All 13 `Sq^{2^n}`-generator action requirements above are satisfied for these
spaces where applicable. Keep derived projective records (14 spaces, engine
`derived:projective`) out of the first `ext-rs` comparison until the upstream
computed path is checked; if used later, label them separately. Stable and
unstable resolutions remain separate objects, and an `Ext_A` computation must
not be reported as an Adams differential.

## Caveats

- **Cohort and provenance.** The corpus is 212 space files, not the 198
  catalogue-computed spaces. Fourteen spaces are derived projective records
  (`complex-projective-space-4` through `-10` and `-infinity`,
  `real-projective-space-6` through `-10` and `-infinity`), including both
  periodic `-infinity` records. Those 14 contribute all 70 `derived` Steenrod
  records. Four additional `derived_from_upstream` catalogue-source spaces
  (`n7-xs1`, `n8-xs1`, `n9-xs1`, `n10-xs1`) have `FpKernel` computed Steenrod
  records but no coverage block; they are counted as upstream computed, and
  their ranks use only reported degrees.
- **Derived status.** Projective derived records have complete recorded action
  data in their windows, but they are not `FpKernel` computations. They dominate
  nonzero low operations at `p = 2` (`Sq^2`: 14 of 24 nonzero spaces; `Sq^4`:
  12 of 13). Never merge their provenance with upstream computed records.
- **Odd-primary thinness.** All odd-prime beta matrices are complete, but
  nonzero beta spaces drop from 23 (`p = 3`) to 1 (`p = 11`), and `P` operation
  entries are 70, 29, 14 and 0 for `p = 3, 5, 7, 11`. All nonzero odd-prime beta
  examples are upstream computed; derived records add none.
- **Missing versus zero.** Current corpus records contain no missing records,
  missing slots, `not computed` statuses, or coordinate mismatches; the script
  still counts them separately. `zero_by_degree` slots are known zeros by
  instability, and empty coefficient vectors are recorded zeros because the
  target group is zero. Neither is treated as an unknown. Raw recorded beta/Sq^1
  matrix completeness is 212/212 per prime, while bounded first-Bockstein `E_2`
  completeness is 206 complete and 6 partial: the two periodic spaces plus the
  four `missing_coverage` spaces above have a top outgoing beta outside the
  recorded basis with no upper-vanishing bound. Their raw slots/bases are
  complete; the missing piece is coverage, so that `E_2` degree is unknown.
- **Truncation and outliers.** Two periodic records only cover their reported
  window; four finite records have no coverage block. Ranks are window sums in
  those cases. The rank-476 `random-2-complex-25` dominates the mean; medians and
  candidate ordering by total rank avoid selecting it accidentally.
- **No Adams claims.** The corpus stores cohomology rings and Steenrod
  operations only. This inventory does not establish `Ext_A` groups, Adams
  differentials, or unstable homotopy groups. Stable and unstable computations
  must be labelled separately.
