"""Steenrod operations and characteristic classes on the standard cell structure.

Every slot comes from the shared slot enumeration in `checks_v01`, so the derived
records and the imported ones speak the same language. `_sq_coefficient` is used
twice: once for the `Sq` images and once for the Wu recurrence, which is why the
Wu classes are computed here rather than beside the ring.
"""

from __future__ import annotations

from math import comb

from checks_v01 import derived_status, enumerate_slots, slot_shift

from projective_topology import WINDOW, basis_by_degree, top_dimension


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
        "computation": {
            "engine": "derived:projective",
            "algorithm_id": "projective-rule/1",
            "model_source": "standard cell structure",
            "citation": "hatcher-at",
            "date": "2026-12-01",
            "version": None,
            "generator": "scripts/derive_projective.py",
        },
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
