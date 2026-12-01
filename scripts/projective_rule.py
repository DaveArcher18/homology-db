"""The standard cell structure for real and complex projective spaces.

Pure: no corpus reads, no writes. `derive_projective.py` writes the documents;
the test suite compares this rule with the six computed projective records, so a
mistake here cannot silently become data.

Conventions are the producer's, not ours: labels `x{degree}`, the HZ presentation
with `x2` (and the top class when n is odd), and the field presentation in a
single generator. The infinite real space uses the degree-1 generator, because
its odd-degree classes have nowhere else to live.
"""

from __future__ import annotations

from math import comb

from checks_v01 import derived_status, enumerate_slots, slot_shift

FAMILIES = ("rp", "cp")
THEORIES = ("HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11")
PRIMES = (2, 3, 5, 7, 11)
WINDOW = {"rp": 10, "cp": 20}


def is_field(theory: str) -> bool:
    return theory.startswith("HF_")


def field_name(theory: str) -> str:
    return "Q" if theory == "HQ" else f"F_{theory.split('_')[1]}"


def top_dimension(family: str, n: int) -> int:
    return n if family == "rp" else 2 * n


def cohomology(family: str, theory: str, n: int | None) -> list[dict]:
    """One row per degree, with the chosen basis label where the group is non-zero."""
    if n is None:
        window = WINDOW[family]
        degrees = range(0, window + 1)
    else:
        degrees = range(0, top_dimension(family, n) + 1)

    rows = []
    for degree in degrees:
        rank, torsion, label = _cohomology_entry(family, theory, n, degree)
        rows.append(
            {
                "degree": degree,
                "rank": rank,
                "torsion": torsion,
                "classes": [label] if label else [],
                "derivation": "derived_rule",
            }
        )
    return rows


def _cohomology_entry(
    family: str, theory: str, n: int | None, degree: int
) -> tuple[int, list[str], str | None]:
    if family == "cp":
        if degree == 0:
            return 1, [], "1"
        if degree % 2 == 0:
            return 1, [], f"x{degree}"
        return 0, [], None

    if theory == "HZ":
        if degree == 0:
            return 1, [], "1"
        if n is None:
            return 0, ["2"], f"x{degree}"
        if degree == n:
            if n % 2 == 1:
                return 1, [], f"x{degree}"
            return 0, ["2"], f"x{degree}"
        if degree % 2 == 0:
            return 0, ["2"], f"x{degree}"
        return 0, [], None

    if theory == "HQ":
        if degree == 0:
            return 1, [], "1"
        if n is not None and degree == n and n % 2 == 1:
            return 1, [], f"x{degree}"
        return 0, [], None

    # HF_p
    if theory == "HF_2":
        if degree == 0:
            return 1, [], "1"
        return 1, [], f"x{degree}"
    if degree == 0:
        return 1, [], "1"
    if n is not None and degree == n and n % 2 == 1:
        return 1, [], f"x{degree}"
    return 0, [], None


def homology(family: str, theory: str, n: int | None) -> list[dict]:
    if n is None:
        window = WINDOW[family]
        degrees = range(0, window + 1)
    else:
        degrees = range(0, top_dimension(family, n) + 1)

    rows = []
    for degree in degrees:
        rank, torsion = _homology_entry(family, theory, n, degree)
        rows.append({"degree": degree, "rank": rank, "torsion": torsion})
    return rows


def _homology_entry(
    family: str, theory: str, n: int | None, degree: int
) -> tuple[int, list[str]]:
    if family == "cp":
        return (1, []) if degree % 2 == 0 else (0, [])

    if theory == "HZ":
        if degree == 0:
            return 1, []
        if n is None:
            return (0, ["2"]) if degree % 2 == 1 else (0, [])
        if degree == n:
            return (1, []) if n % 2 == 1 else (0, [])
        return (0, ["2"]) if degree % 2 == 1 else (0, [])

    if theory == "HQ":
        if degree == 0:
            return 1, []
        if n is not None and degree == n and n % 2 == 1:
            return 1, []
        return 0, []

    if theory == "HF_2":
        return 1, []
    if degree == 0:
        return 1, []
    if n is not None and degree == n and n % 2 == 1:
        return 1, []
    return 0, []


def basis_by_degree(family: str, theory: str, n: int | None) -> dict[int, list[str]]:
    return {
        row["degree"]: row["classes"]
        for row in cohomology(family, theory, n)
        if row["classes"]
    }


def _presentation(family: str, theory: str, n: int | None) -> tuple[str, list[dict], list[str]]:
    coefficient = "Z" if theory == "HZ" else field_name(theory)
    finite = n is not None

    if family == "rp":
        if theory == "HZ":
            if n is None:
                return (
                    "Z[x1]/(2*x1),  |x1| = 1",
                    [{"degree": 1, "label": "x1", "order": "2"}],
                    ["2*x1"],
                )
            if n % 2 == 0:
                power = n // 2 + 1
                return (
                    f"Z[x2]/(2*x2, x2^{power}),  |x2| = 2",
                    [{"degree": 2, "label": "x2", "order": "2"}],
                    ["2*x2", f"x2^{power}"],
                )
            power = (n + 1) // 2
            return (
                f"Z[x2,x{n}]/(2*x2, x2^{power}, x2*x{n}, x{n}^2),  "
                f"|x2| = 2, |x{n}| = {n}",
                [
                    {"degree": 2, "label": "x2", "order": "2"},
                    {"degree": n, "label": f"x{n}", "order": "0"},
                ],
                ["2*x2", f"x2^{power}", f"x2*x{n}", f"x{n}^2"],
            )
        if theory == "HQ":
            if n is not None and n % 2 == 1:
                return (
                    f"Q[x{n}]/(x{n}^2),  |x{n}| = {n}",
                    [{"degree": n, "label": f"x{n}", "order": "0"}],
                    [],
                )
            return "Q", [], []
        if theory == "HF_2":
            if n is None:
                return (
                    "F_2[x1],  |x1| = 1",
                    [{"degree": 1, "label": "x1", "order": "0"}],
                    [],
                )
            return (
                f"F_2[x1]/(x1^{n + 1}),  |x1| = 1",
                [{"degree": 1, "label": "x1", "order": "0"}],
                [f"x1^{n + 1}"],
            )
        # odd primary field
        if n is not None and n % 2 == 1:
            return (
                f"{coefficient}[x{n}]/(x{n}^2),  |x{n}| = {n}",
                [{"degree": n, "label": f"x{n}", "order": "0"}],
                [],
            )
        return coefficient, [], []

    # complex projective spaces
    if n is None:
        return (
            f"{coefficient}[x2],  |x2| = 2",
            [{"degree": 2, "label": "x2", "order": "0"}],
            [],
        )
    return (
        f"{coefficient}[x2]/(x2^{n + 1}),  |x2| = 2",
        [{"degree": 2, "label": "x2", "order": "0"}],
        [f"x2^{n + 1}"],
    )


def _product_degree(family: str, theory: str, n: int | None, a: int, b: int) -> int | None:
    if a == 0:
        return b
    if b == 0:
        return a
    bound = WINDOW[family] if n is None else top_dimension(family, n)

    if family == "cp":
        return a + b if a + b <= bound else None

    if theory in ("HZ", "HQ", "HF_2"):
        if theory == "HZ" and n is not None and n % 2 == 1 and (a == n or b == n):
            return None
        return a + b if a + b <= bound else None

    # odd primary field: the only positive class is the top class
    return None


def ring(family: str, theory: str, n: int | None) -> dict:
    presentation, generators, relations = _presentation(family, theory, n)
    basis = basis_by_degree(family, theory, n)
    degrees = sorted(basis)
    products = []
    for a in degrees:
        for b in degrees:
            target = _product_degree(family, theory, n, a, b)
            if target is None or target not in basis:
                continue
            products.append([a, 1, b, 1, ["1"]])
    return {
        "presentation": presentation,
        "algebra_generators": generators,
        "relations": relations,
        "product_shape": ["a_degree", "a_index", "b_degree", "b_index", "coefficients"],
        "products": sorted(products),
    }


def _sq_coefficient(family: str, source: int, power: int, n: int | None) -> int:
    """The coefficient of Sq^power on the degree-`source` basis class, over F_2."""
    if family == "rp":
        return comb(source, power) % 2 if power <= source else 0
    if power % 2 == 1 or source % 2 == 1:
        return 0
    a, j = source // 2, power // 2
    if j > a:
        return 0
    if n is not None and a + j > n:
        return 0
    return comb(a, j) % 2


def _p_coefficient(family: str, source: int, power: int, prime: int, n: int | None) -> int:
    if family == "cp" and source % 2 == 0:
        a = source // 2
        if n is not None and a + power * (prime - 1) > n:
            return 0
        return comb(a, power) % prime
    return 0


def _image(
    family: str, prime: int, op: str, power: int, source: int, n: int | None
) -> list[str]:
    target = source + slot_shift(op, power, prime)
    bound = WINDOW[family] if n is None else top_dimension(family, n)
    if target > bound:
        return []
    if op == "beta":
        return []
    if op == "Sq":
        coefficient = _sq_coefficient(family, source, power, n)
    else:
        coefficient = _p_coefficient(family, source, power, prime, n)
    # The target is odd exactly when the field cohomology there is zero.
    if family == "cp" and target % 2 == 1:
        return []
    return [str(coefficient)]


def steenrod_record(
    family: str,
    prime: int,
    theory: str,
    n: int | None,
    finite: bool,
) -> dict:
    window = WINDOW[family] if n is None else top_dimension(family, n)
    basis = basis_by_degree(family, theory, n)
    slots = []
    operations = []
    for op, power, degree in sorted(enumerate_slots(window, prime)):
        status = derived_status(op, power, degree)
        slot = {
            "op": op,
            "k": None if op == "beta" else power,
            "degree": degree,
            "image_degree": degree + slot_shift(op, power, prime),
            "status": status,
        }
        if status == "zero_by_degree":
            reason = (
                "instability: Sq^k x = 0 for k > |x|"
                if op == "Sq"
                else "instability: P^k x = 0 for 2k > |x|"
            )
            slot["reason"] = reason
            slots.append(slot)
            continue
        slots.append(slot)
        for index, _label in enumerate(basis.get(degree, []), start=1):
            coefficients = _image(family, prime, op, power, degree, n)
            operations.append(
                [
                    op,
                    None if op == "beta" else power,
                    degree,
                    index,
                    degree + slot_shift(op, power, prime),
                    coefficients,
                ]
            )

    record = {
        "status": "derived",
        "closed_manifold": finite,
        "method_sha256": None,
        "criterion_sha256": None,
        "checks": {"pass": 0, "fail": 0, "not_applicable": 0},
        "slots": slots,
        "operations": operations,
        "provenance": {"generator": "scripts/derive_projective.py", "date": "2026-12-01"},
    }
    if prime == 2 and finite:
        record["wu"], record["stiefel_whitney"] = characteristic_classes(family, n)
    else:
        record["wu"] = "not_applicable"
        record["stiefel_whitney"] = "not_applicable"
    return record


def characteristic_classes(family: str, n: int) -> tuple[list[dict], list[dict]]:
    """Total Wu and Stiefel–Whitney classes, degree by degree, over F_2."""
    bound = top_dimension(family, n)
    w = [0] * (bound + 1)
    v = [0] * (bound + 1)
    for degree in range(0, bound + 1):
        if family == "rp":
            w[degree] = comb(n + 1, degree) % 2 if degree <= n else 0
        elif degree % 2 == 0:
            j = degree // 2
            w[degree] = comb(n + 1, j) % 2 if j <= n else 0

    for degree in range(0, bound + 1):
        value = w[degree]
        for power in range(1, degree + 1):
            previous = degree - power
            value ^= v[previous] * _sq_coefficient(family, previous, power, n)
        v[degree] = value % 2

    basis = basis_by_degree(family, "HF_2", n)

    def entries(values: list[int]) -> list[dict]:
        return [
            {
                "degree": degree,
                "coefficients": [str(values[degree])] if basis.get(degree) else [],
            }
            for degree in range(0, bound + 1)
        ]

    return entries(v), entries(w)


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
