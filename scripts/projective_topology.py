"""Groups and rings of the standard cell structure for RP^n and CP^n.

Pure: no corpus reads, no writes. The conventions are the producer's, not ours:
labels `x{degree}`, the HZ presentation with `x2` (and the top class when n is
odd), and the field presentation in a single generator. The infinite real space
uses the degree-1 generator, because its odd-degree classes have nowhere else to
live.
"""

from __future__ import annotations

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
