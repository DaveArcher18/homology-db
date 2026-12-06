"""The complete corpus document for a derived projective space.

The mathematics lives in two siblings: `projective_topology.py` holds the groups
and the ring, `projective_steenrod.py` holds the operations and the
characteristic classes. This module assembles the document, its names and its
provenance. `derive_projective.py` writes the files; `tests/test_projective.py`
checks the rule against the six computed projective records, so a mistake in any
of these three modules cannot silently become data.
"""

from __future__ import annotations

from projective_steenrod import steenrod_record
from projective_topology import (
    PRIMES,
    THEORIES,
    WINDOW,
    cohomology,
    homology,
    ring,
    top_dimension,
)

__all__ = ["PRIMES", "THEORIES", "WINDOW", "build_space"]


def build_space(
    family: str, n: int | None, *, finite: bool = True
) -> dict:
    """A complete corpus document for the projective space."""
    dimension = top_dimension(family, n) if finite else None
    window = dimension if finite else WINDOW[family]
    theory_ids = list(THEORIES)

    theories = {}
    for theory in theory_ids:
        theories[theory] = {
            "provenance": "derived:projective",
            "computation": {
                "engine": "derived:projective",
                "algorithm_id": "projective-rule/1",
                "model_source": "standard cell structure",
                "citation": "hatcher-at",
                "date": "2026-12-01",
                "version": None,
            },
            "homology": {
                "euler_characteristic": (
                    (n + 1) if family == "cp" else (1 if n is not None and n % 2 == 0 else 0)
                )
                if finite
                else None,
                "degrees": homology(family, theory, None if not finite else n),
            },
            "cohomology": {
                "complete": True,
                "degrees": cohomology(family, theory, None if not finite else n),
            },
            "ring": ring(family, theory, None if not finite else n),
        }

    steenrod = {
        str(prime): steenrod_record(
            family,
            prime,
            f"HF_{prime}",
            None if not finite else n,
            finite,
        )
        for prime in PRIMES
    }

    name = _name(family, n, finite)
    identifier = _identifier(family, n, finite)
    coverage = (
        {
            "kind": "complete_finite_cw",
            "computed_through_degree": window,
            "upper_vanishing_starts_at": window + 1,
            "detail": f"Derived from the standard cell structure; complete through degree {window}.",
        }
        if finite
        else {
            "kind": "periodic",
            "computed_through_degree": window,
            "period": 2,
            "detail": f"Derived from the standard cell structure; periodic with period 2 after degree {window}.",
        }
    )

    document = {
        "schema_version": "homology-db.corpus-space/1",
        "id": identifier,
        "slug": _slug(family, n, finite),
        "name": name,
        "name_tex": _name_tex(family, n, finite),
        "aliases": _aliases(family, n, finite),
        "catalogue_source": "derived:projective",
        "dimension": dimension,
        "family": "real_projective_space" if family == "rp" else "complex_projective_space",
        "family_label": "Real projective spaces" if family == "rp" else "Complex projective spaces",
        "kind": "finite" if finite else "infinite",
        "summary": (
            "Derived from the standard cell structure; one cell in every degree."
            if family == "rp"
            else "Derived from the standard cell structure; one cell in every even degree."
        ),
        "tags": (
            ["derived", "finite_cw", "projective", "torsion"]
            if family == "rp" and finite
            else ["derived", "complex", "finite_cw", "projective", "torsion_free"]
            if finite
            else ["derived", "infinite_cw", "projective"]
        ),
        "topological_type": _topological_type(family, n, finite),
        "coverage": coverage,
        "citations": [
            {
                "authors": ["Allen Hatcher"],
                "id": "hatcher-at",
                "locator": "Example 0.4; Section 4.2",
                "role": "model_and_homology",
                "source_kind": "author_owned_text",
                "title": "Algebraic Topology",
                "url": "https://pi.math.cornell.edu/~hatcher/AT/AT.pdf",
                "year": 2002,
            }
        ],
        "upstream": {
            "label": (
                f"derived:{'RP' if family == 'rp' else 'CP'}{n}"
                if finite
                else f"derived:{'RP' if family == 'rp' else 'CP'}^∞"
            ),
            "match": "rule",
            "complex": {"dimension": window, "facets_sha256": None},
            "source": {
                "kind": "derived",
                "rule": "standard cell structure",
                "citation": "hatcher-at",
            },
        },
        "theories": theories,
        "steenrod": steenrod,
    }
    if finite:
        document["family_parameter"] = n
    return document


def _name(family: str, n: int | None, finite: bool) -> str:
    base = "Real projective space" if family == "rp" else "Complex projective space"
    return f"{base} {'RP' if family == 'rp' else 'CP'}^{n}" if finite else f"{base} {'RP' if family == 'rp' else 'CP'}^∞"


def _name_tex(family: str, n: int | None, finite: bool) -> str:
    letter = "R" if family == "rp" else "C"
    exponent = str(n) if finite else "\\infty"
    return f"\\mathbb{{{letter}}}P^{{{exponent}}}"


def _slug(family: str, n: int | None, finite: bool) -> str:
    base = "real-projective-space" if family == "rp" else "complex-projective-space"
    return f"{base}-{n}" if finite else f"{base}-infinity"


def _identifier(family: str, n: int | None, finite: bool) -> str:
    base = "real_projective_space" if family == "rp" else "complex_projective_space"
    return f"{base}:{n if finite else 'infinity'}"


def _aliases(family: str, n: int | None, finite: bool) -> list[str]:
    base = "RP" if family == "rp" else "CP"
    return [f"{base}{n}"] if finite else [f"{base}^∞", f"{base}^inf"]


def _topological_type(family: str, n: int | None, finite: bool) -> str:
    if not finite:
        return "infinite real projective space" if family == "rp" else "infinite complex projective space"
    return (
        f"real projective {n}-space" if family == "rp" else f"complex projective {n}-space"
    )
