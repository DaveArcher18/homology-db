# Record-level consistency checks

The corpus import and CI gate in `scripts/record_checks.py` and
`scripts/ring_checks.py` runs **23 named checks** over the stored JSON records
of the 198 spaces computed by `cohomology-tables` (194 catalogue records and 4
catalogue-derived records). The 14 derived projective spaces are covered by the
projective-rule test in `tests/test_projective.py`, not by this gate.

These are consistency checks on the stored records. They do not recompute from
the facets, certify correctness, or claim human review.

Run them directly:

```sh
python3 scripts/record_checks.py
```

The runner prints pass/fail counts per check and exits non-zero on any failure.
`scripts/import_corpus.py` runs the same gate on every import (with all checks
required), and therefore in CI. On the current corpus the gate reports 14,170
passing instances and 0 failures; 31 ring records with an incomplete
multiplication table are skipped for ring-internal checks (`F_2=6, Z=5, F_3=4,
F_5=4, F_7=4, F_11=4, Q=4`).

## Check table

Every check reported by the runner is listed here by its exact name. Instance
counts on the current corpus are in parentheses where useful; counts can change
with the corpus.

| Check | Group | What it checks |
| --- | --- | --- |
| `graded_commutativity` | ring | For every complete ring record, `a·b = (−1)^{|a||b|} b·a` on basis pairs, reduced modulo torsion orders over ℤ or `p`/ℚ arithmetic (1,355 records). |
| `associativity` | ring | `(a·b)·c = a·(b·c)` on positive-degree basis triples with total degree within the top degree, stopping after 3 failures (1,355 records). |
| `torsion_annihilation` | ring | Over ℤ, if a basis class `e` has order `m`, then `m(e·f) = 0` and `m(f·e) = 0` for every basis class `f` (193 records). |
| `relations_hold` | ring | Every stored presentation relation evaluates to zero in the multiplication table; run where structured generators or relations are present (1,048 records). |
| `presentation_hilbert_function` | ring | Over ℚ or 𝔽ₚ, the Hilbert function of the free graded-commutative algebra modulo the stored relations equals the stored cohomology dimension in every degree; ℤ rings are skipped (891 records). |
| `poincare_duality_pairing` | ring | For closed manifolds with 1-dimensional top cohomology, the pairing `H^k × H^{D−k} → H^D` is perfect: over ℤ the free-part matrix has determinant ±1; over a field the matrix has full rank modulo the prime (924 instances). |
| `euler_char_vs_f_vector` | topology | The alternating sum of cohomology dimensions from each theory equals the alternating sum of the upstream complex's f-vector (1,386 instances). |
| `uct_cohomology_dims` | topology | Universal coefficients over ℚ and each 𝔽ₚ: `dim H^k = free(H_k) + p-torsion(H_k) + p-torsion(H_{k−1})`; ℚ uses only the free rank (4,782 instances). |
| `uct_integral` | topology | Universal coefficients over ℤ: the torsion orders of `H^k` are the free part of `H_k` together with the torsion of `H_{k−1}` (797 instances). |
| `kunneth_betti` | topology | For the catalogued product spaces over ℚ and 𝔽ₚ, the Betti numbers equal the convolution of the factor Betti numbers (102 instances). |
| `kunneth_cup_rank_profile` | topology | For those products, the rank of multiplication `H^a ⊗ H^b → H^{a+b}` equals the tensor-product rank profile of the factor rings with Koszul signs (102 instances). |
| `connected_sum_betti` | topology | For the catalogued connected sums over ℚ and 𝔽ₚ, Betti numbers match the summand formula, including top degree by orientability (342 instances). |
| `connected_sum_cup_ranks_below_top` | topology | For orientable connected sums with complete rings, the cup-rank profile below the top degree equals the sum of the summands' profiles below the top degree (205 instances). |
| `intersection_form_symmetric_unimodular` | 4-manifold | For closed orientable 4-manifolds over ℤ, the intersection matrix on the free part of `H^2` is symmetric with determinant ±1 (9 instances). |
| `even_form_iff_wu_v2_zero (Z ring vs FpKernel)` | 4-manifold | The ℤ intersection form is even if and only if the mod-2 Wu class `v₂` from the FpKernel Steenrod record has zero coefficients (9 instances). |
| `rokhlin_sigma_0_mod_16` | 4-manifold | An even intersection form has signature divisible by 16 (5 instances). |
| `van_der_blij_cc_eq_sigma_mod_8` | 4-manifold | A characteristic vector `c` solving `M c ≡ diag(M) (mod 2)` satisfies `c·c ≡ σ (mod 8)` (7 instances). |
| `signature_Z_vs_Q_records` | 4-manifold | The signature computed from the ℚ ring equals the signature of the free ℤ intersection form (7 instances). |
| `literature_b2_signature_parity` | 4-manifold | `(b₂, |σ|, even)` matches the fixed literature values for nine named spaces: CP², S²×S², CP²#CP², CP²#−CP², CP²#(S²×S²), (S²×S²)#(S²×S²), K3, S³×S¹ and S⁴ (9 instances). |
| `lens_linking_form_p5` | lens | For lens spaces `L(n,q)` with `5 | n`, the stored 𝔽₅ coefficients of `βx₁` and `x₁x₂` give a linking value in the same square class as `(n/5)q` modulo 5 (4 instances: L(5,1), L(5,2), L(10,1), L(10,3)). |
| `modC_vanishing_below_connectivity` | homotopy | For simply connected homotopy records, if reduced mod-`p` homology vanishes below degree `m`, then `π_i` has no `p`-torsion below `m`; the ℚ variant requires free rank 0; `p ∈ {2,3,5,7,11,13}` (468 instances). |
| `modC_hurewicz_at_connectivity` | homotopy | At the first nonzero mod-`p` degree `m`, `π_m ⊗ ℤ_(p) ≅ H_m ⊗ ℤ_(p)`, comparing free rank and `p`-primary torsion (145 instances). |
| `rational_rank_4manifold` | homotopy | For simply connected closed 4-manifolds with `b₂ ≥ 2`, the free rank of `π_n` equals `dim L_{n−1}` for the Lie algebra with Poincaré series `1/(1 − b₂t + t²)` (25 instances). |

## Scope and known limits

- **Computed spaces only.** The gate runs on the 198 records whose
  `catalogue_source` is not `derived:projective`. The 14 projective-derived
  spaces are checked against the rule that generates them
  (`tests/test_projective.py`).
- **Incomplete tables.** Ring-internal checks skip the 31 records whose
  `cohomology.complete` is false; other checks use only records they apply to.
- **Lens cocycle normalisation.** The research script also asserts that the top
  lens-space cohomology class is represented on one facet with coefficient ±1.
  The projected corpus drops cocycle representatives, so this gate checks only
  the stored `βx₁` and product coefficients; it cannot recover that upstream
  normalisation.
- **Homotopy applicability.** Homotopy checks run only on simply connected
  records with one component and a recorded group; non-simply-connected records
  are not checked by these three tests.
- **Not a proof.** A passing check is consistency evidence about stored tables,
  not an independent computation from the triangulation and not human review.

## Keeping this page current

`scripts/record_checks.py` exports `CHECK_NAMES`, the canonical list of named
checks the runner reports. The rule is:

- add, rename or remove a check in `scripts/record_checks.py` **and** in
  `CHECK_NAMES`;
- update its row and any scope/limit here in the same change;
- update the Trust page summary and ADR 0016 if the kind of check or its scope
  changes;
- keep the cocycle caveat above accurate if lens-space data changes.

`tests/test_record_checks.py` extracts the backticked check names from the
table above and fails if they do not match `CHECK_NAMES` exactly, and both the
CLI and the import gate reject an unknown check name (the gate also requires
all registered checks to have run). `AGENTS.md` and `CONTRIBUTING.md` state the
same rule for contributors and agents.
