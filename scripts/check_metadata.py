"""Human-readable metadata for the 23 record checks.

Kept beside `record_checks.py` so that module stays within the per-file line
budget; `record_checks.CHECK_METADATA` re-exports the mapping.
"""

from __future__ import annotations

_SCOPE_ALL = (
    "Stored records of the 198 spaces computed by cohomology-tables (194 catalogue records and "
    "4 catalogue-derived records); excludes the 14 derived projective spaces, which are checked "
    "by the projective-rule test."
)
CHECK_METADATA = {
    "graded_commutativity": {
        "group": "ring",
        "description": "Checks a·b = (−1)^{|a||b|} b·a on basis pairs of each complete stored ring over Z or p/Q arithmetic.",
        "scope": "Every complete ring record in the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Stored multiplication tables only, not recomputation; incomplete tables are skipped.",
    },
    "associativity": {
        "group": "ring",
        "description": "Checks (a·b)·c = a·(b·c) on positive-degree basis triples within the top degree.",
        "scope": "Every complete ring record in the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Stored multiplication tables only; stops after 3 failures per record; incomplete tables are skipped.",
    },
    "torsion_annihilation": {
        "group": "ring",
        "description": "Over Z, checks that a basis class e of order m satisfies m(e·f) = 0 and m(f·e) = 0 for every basis class f.",
        "scope": "Every complete integral (Z) ring record in the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Stored multiplication tables only; incomplete tables are skipped.",
    },
    "relations_hold": {
        "group": "ring",
        "description": "Checks that every stored presentation relation evaluates to zero in the multiplication table.",
        "scope": "Complete ring records that carry structured generators or relations among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Only checks stored relations where a presentation is present; incomplete tables are skipped.",
    },
    "presentation_hilbert_function": {
        "group": "ring",
        "description": "Over Q or F_p, checks that the Hilbert function of the free graded-commutative algebra modulo stored relations equals the stored cohomology dimensions in every degree.",
        "scope": "Complete non-integral ring records with a presentation among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Integral (Z) rings are skipped; depends on the stored presentation and dimensions, not recomputation.",
    },
    "poincare_duality_pairing": {
        "group": "ring",
        "description": "Checks that the pairing H^k × H^{D−k} → H^D is perfect for closed manifolds with 1-dimensional top cohomology.",
        "scope": "Complete ring records for closed manifolds with 1-dimensional top cohomology among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Free-part determinant ±1 over Z and full rank modulo p over fields; stored tables only, not a geometric proof.",
    },
    "euler_char_vs_f_vector": {
        "group": "topology",
        "description": "Checks that the alternating sum of stored cohomology dimensions equals the alternating sum of the upstream complex's f-vector.",
        "scope": "Each theory coefficient record paired with its upstream f-vector among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Compares stored cohomology counts to the stored f-vector; does not recompute from facets.",
    },
    "uct_cohomology_dims": {
        "group": "topology",
        "description": "Checks universal coefficients over Q and each F_p: dim H^k = free(H_k) + p-torsion(H_k) + p-torsion(H_{k−1}).",
        "scope": "Non-integral cohomology records for coefficients Q and F_p across the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Q uses only the free rank; relies on stored homology and cohomology tables.",
    },
    "uct_integral": {
        "group": "topology",
        "description": "Checks universal coefficients over Z: torsion orders of H^k equal the free part of H_k together with the torsion of H_{k−1}.",
        "scope": "Integral cohomology and homology records across the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Compares stored torsion orders only, not recomputation.",
    },
    "kunneth_betti": {
        "group": "topology",
        "description": "For catalogued product spaces over Q and F_p, checks that Betti numbers equal the convolution of the factor Betti numbers.",
        "scope": "Catalogued product spaces over Q and F_p among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Restricted to the listed catalogued products; stored factor and product Betti numbers only.",
    },
    "kunneth_cup_rank_profile": {
        "group": "topology",
        "description": "For catalogued products, checks that the multiplication rank profile equals the tensor-product rank profile of the factor rings with Koszul signs.",
        "scope": "Catalogued product spaces over Q and F_p with complete rings among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Restricted to the listed catalogued products; stored multiplication ranks only.",
    },
    "connected_sum_betti": {
        "group": "topology",
        "description": "For catalogued connected sums over Q and F_p, checks Betti numbers against the summand formula, including top degree by orientability.",
        "scope": "Catalogued connected sums over Q and F_p among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Restricted to the listed catalogued connected sums; stored tables only.",
    },
    "connected_sum_cup_ranks_below_top": {
        "group": "topology",
        "description": "For orientable connected sums with complete rings, checks that the cup-rank profile below the top degree equals the sum of the summands' profiles below the top degree.",
        "scope": "Orientable catalogued connected sums with complete rings over Q and F_p among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Covers degrees below the top only; stored cup-rank profiles only.",
    },
    "intersection_form_symmetric_unimodular": {
        "group": "4-manifold",
        "description": "For closed orientable 4-manifolds over Z, checks that the intersection matrix on the free part of H^2 is symmetric with determinant ±1.",
        "scope": "Closed orientable 4-manifolds with complete integral rings and 1-dimensional top H^4 among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Checks the stored intersection matrix only, not a computation from the triangulation.",
    },
    "even_form_iff_wu_v2_zero (Z ring vs FpKernel)": {
        "group": "4-manifold",
        "description": "Checks that the Z intersection form is even if and only if the mod-2 Wu class v2 from the FpKernel Steenrod record has zero coefficients.",
        "scope": "Closed orientable 4-manifolds with stored Steenrod and integral intersection data among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Compares stored records only; requires the Steenrod record to be present.",
    },
    "rokhlin_sigma_0_mod_16": {
        "group": "4-manifold",
        "description": "Checks that an even intersection form has signature divisible by 16.",
        "scope": "Closed orientable 4-manifolds with even stored intersection forms among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Uses stored intersection data and signature; only applies to even forms.",
    },
    "van_der_blij_cc_eq_sigma_mod_8": {
        "group": "4-manifold",
        "description": "Checks that a characteristic vector c solving M c ≡ diag(M) (mod 2) satisfies c·c ≡ σ (mod 8).",
        "scope": "Closed orientable 4-manifolds with non-degenerate stored intersection forms among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Checks one computed characteristic vector against the stored signature; stored matrix only.",
    },
    "signature_Z_vs_Q_records": {
        "group": "4-manifold",
        "description": "Checks that the signature computed from the Q ring equals the signature of the free Z intersection form.",
        "scope": "Closed orientable 4-manifolds with complete Z and Q rings among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Cross-checks two stored rings only, not recomputation.",
    },
    "literature_b2_signature_parity": {
        "group": "4-manifold",
        "description": "Checks that (b2, |σ|, even) matches fixed literature values for nine named 4-manifolds.",
        "scope": "Nine named 4-manifolds (CP^2, S^2×S^2, CP^2#CP^2, CP^2#−CP^2, CP^2#(S^2×S^2), (S^2×S^2)#(S^2×S^2), K3, S^3×S^1, S^4) among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Only the nine named spaces; fixed literature reference values, stored tables only.",
    },
    "lens_linking_form_p5": {
        "group": "lens",
        "description": "For lens spaces L(n,q) with 5 | n, checks that the stored F_5 coefficients of βx1 and x1x2 give a linking value in the same square class as (n/5)q modulo 5.",
        "scope": "Lens spaces L(n,q) with 5 | n and stored F_5 Steenrod and cohomology records among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Stored coefficients only; cannot recover the upstream cocycle normalisation that a top class is represented on one facet with coefficient ±1.",
    },
    "modC_vanishing_below_connectivity": {
        "group": "homotopy",
        "description": "For simply connected homotopy records, checks that vanishing reduced mod-p homology below degree m implies π_i has no p-torsion below m (free rank 0 for Q).",
        "scope": "Simply connected, one-component records with stored homotopy groups and homology; p in {2,3,5,7,11,13} plus Q. " + _SCOPE_ALL,
        "limits": "Simple-connected homotopy records only; other spaces and non-simply-connected records are not checked.",
    },
    "modC_hurewicz_at_connectivity": {
        "group": "homotopy",
        "description": "At the first nonzero mod-p degree m, checks π_m ⊗ Z_(p) ≅ H_m ⊗ Z_(p) by comparing free rank and p-primary torsion.",
        "scope": "Simply connected, one-component records with stored homotopy groups and homology; p in {2,3,5,7,11,13} plus Q. " + _SCOPE_ALL,
        "limits": "Simple-connected homotopy records only; stored groups and homology only.",
    },
    "rational_rank_4manifold": {
        "group": "homotopy",
        "description": "For simply connected closed 4-manifolds with b2 ≥ 2, checks that the free rank of π_n equals dim L_{n−1} for the Lie algebra with Poincare series 1/(1 − b2 t + t^2).",
        "scope": "Simply connected closed 4-manifolds with b2 ≥ 2 and stored homotopy groups among the 198 computed spaces. " + _SCOPE_ALL,
        "limits": "Simply connected homotopy records only; applies only in dimension 4 with b2 ≥ 2 and stored groups.",
    },
}
