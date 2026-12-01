"""The reviewed name table for the classical spaces.

The 49 classical spaces in Gabriel Ong's corpus are the same spaces as the
atlas's, but presented differently — a CW model here, a triangulation there — so
their `facets_sha256` cannot match and identity has to be asserted by name. This
table is that assertion: each left side is our atlas id, each right side is the
name the producer uses. It was reviewed entry by entry when the corpus was
projected, and is recorded by hash in the corpus manifest.

Kept apart from `project_cohomology_tables.py` so the projector stays the
mechanics of the join and this file stays a reviewable list of claims.
"""

from __future__ import annotations

NAME_MAP = {
    "point": "point",
    "sphere:0": "S^0",
    "sphere:1": "S^1",
    "sphere:2": "S^2",
    "sphere:3": "S^3",
    "sphere:4": "S^4",
    "sphere:5": "S^5",
    "sphere:6": "S^6",
    "poincare_homology_sphere:3": "Poincare sphere",
    "torus:2": "T^2",
    "orientable_surface:2": "Sigma_2",
    "orientable_surface:3": "Sigma_3",
    "orientable_surface:4": "Sigma_4",
    "orientable_surface:5": "Sigma_5",
    "orientable_surface:6": "Sigma_6",
    "orientable_surface:15": "Sigma_15",
    "orientable_surface:26": "Sigma_26",
    "klein_bottle": "Klein bottle",
    "nonorientable_surface:3": "N_3",
    "nonorientable_surface:4": "N_4",
    "nonorientable_surface:5": "N_5",
    "nonorientable_surface:6": "N_6",
    "real_projective_space:2": "RP^2",
    "real_projective_space:3": "RP^3",
    "real_projective_space:4": "RP^4",
    "real_projective_space:5": "RP^5",
    "complex_projective_space:2": "CP^2",
    "complex_projective_space:3": "CP^3",
    "quaternionic_projective_space:2": "HP^2",
    "moore:3:1": "M(Z/3,1)",
    "moore:4:1": "M(Z/4,1)",
    "moore:5:2": "M(Z/5,2)",
    "moore:7:3": "M(Z/7,3)",
    "moore:8:4": "M(Z/8,4)",
    "moore:9:2": "M(Z/9,2)",
    "moore:11:2": "M(Z/11,2)",
    "lens:3:3:1-1": "L(3,1)",
    "lens:4:3:1-1": "L(4,1)",
    "lens:5:3:1-1": "L(5,1)",
    "lens:5:3:1-2": "L(5,2)",
    "lens:6:3:1-1": "L(6,1)",
    "lens:7:3:1-1": "L(7,1)",
    "lens:7:3:1-2": "L(7,2)",
    "lens:8:3:1-1": "L(8,1)",
    "lens:8:3:1-3": "L(8,3)",
    "lens:9:3:1-1": "L(9,1)",
    "lens:9:3:1-2": "L(9,2)",
    "lens:10:3:1-1": "L(10,1)",
    "lens:10:3:1-3": "L(10,3)",
}
