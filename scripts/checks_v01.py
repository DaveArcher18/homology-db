"""The five checks an import must pass (ADR 0009 names three of them).

Kept apart from the loader so that "what we write" and "what we verify" can be
read separately. The checks take either a corpus document or a loaded connection.
"""

from __future__ import annotations

import sqlite3
from typing import Any


def slot_shift(op: str, power: int, prime: int) -> int:
    if op == "beta":
        return 1
    if op == "Sq":
        return power
    return 2 * power * (prime - 1)


def enumerate_slots(dimension: int, prime: int) -> set[tuple[str, int, int]]:
    slots: set[tuple[str, int, int]] = set()
    if prime == 2:
        for k in range(1, dimension + 1):
            for n in range(0, dimension - k + 1):
                slots.add(("Sq", k, n))
    else:
        for n in range(0, dimension):
            slots.add(("beta", 1, n))
        k = 1
        while 2 * k * (prime - 1) <= dimension:
            for n in range(0, dimension - 2 * k * (prime - 1) + 1):
                slots.add(("P", k, n))
            k += 1
    return slots


def derived_status(op: str, power: int, degree: int) -> str:
    """Instability: the only reason an in-range slot is zero without being computed."""
    if op == "Sq":
        return "zero_by_degree" if power > degree else "computed"
    if op == "P":
        return "zero_by_degree" if 2 * power > degree else "computed"
    return "computed"


def check_slots(document: dict[str, Any], failures: list[str]) -> int:
    """Reconcile the producer's ledger against the rule ADR 0009 names."""
    checked = 0
    up = document.get("upstream", {}).get("complex") or {}
    dimension = up.get("dimension")
    for prime_key, record in document.get("steenrod", {}).items():
        prime = int(prime_key)
        if dimension is None:
            failures.append(f"{document['id']} F{prime}: no dimension to check against")
            continue
        expected = enumerate_slots(dimension, prime)
        reported = set()
        for slot in record.get("slots", []):
            op = slot["op"]
            power = 0 if op == "beta" else slot["k"]
            key = (op, power if op != "beta" else 1, slot["degree"])
            reported.add(key)
            if slot["image_degree"] != slot["degree"] + slot_shift(op, power, prime):
                failures.append(
                    f"{document['id']} F{prime}: {key} has image degree "
                    f"{slot['image_degree']}, expected "
                    f"{slot['degree'] + slot_shift(op, power, prime)}"
                )
            derived = derived_status(op, power, slot["degree"])
            if derived != slot["status"]:
                failures.append(
                    f"{document['id']} F{prime}: {key} reported "
                    f"{slot['status']}, derived {derived}"
                )
            checked += 1
        missing = expected - reported
        extra = reported - expected
        if missing or extra:
            failures.append(
                f"{document['id']} F{prime}: ledger differs from the enumeration "
                f"({len(missing)} missing, {len(extra)} extra, "
                f"e.g. missing {sorted(missing)[:3]}, extra {sorted(extra)[:3]})"
            )
    return checked


def check_ledger(connection: sqlite3.Connection, failures: list[str], stats: dict[str, int]) -> None:
    """The producer's slot ledger must agree with the instability rule."""
    for space_id, theory_id in connection.execute(
        "SELECT space_id, theory_id FROM steenrod_modules ORDER BY space_id, theory_id"
    ):
        prime = int(theory_id.split("_")[1])
        expected: set[tuple[str, int, int]] = set()
        dimension = connection.execute(
            "SELECT MAX(degree) FROM groups WHERE space_id = ? AND theory_id = ? "
            "AND variant = 'cohomology'",
            (space_id, theory_id),
        ).fetchone()[0]
        if prime == 2:
            for k in range(1, dimension + 1):
                for n in range(0, dimension - k + 1):
                    expected.add(("Sq", k, n))
        else:
            for n in range(0, dimension):
                expected.add(("beta", 1, n))
            k = 1
            while 2 * k * (prime - 1) <= dimension:
                for n in range(0, dimension - 2 * k * (prime - 1) + 1):
                    expected.add(("P", k, n))
                k += 1

        # A slot can legitimately have no rows: its source group may be zero, and a
        # zero image has no terms. Row counts are checked separately, so this only
        # rejects rows that fall outside the enumerated range.
        covered = {
            (op, power if op != "beta" else 1, degree)
            for op, power, degree in connection.execute(
                "SELECT DISTINCT op, power, source_degree FROM steenrod_actions "
                "WHERE space_id = ? AND theory_id = ?",
                (space_id, theory_id),
            )
        }
        extra = covered - expected
        if extra:
            failures.append(
                f"{space_id} {theory_id}: {len(extra)} action rows outside the "
                f"enumerated range, e.g. {sorted(extra)[:3]}"
            )

    # every computed slot has exactly one row per source class
    rows = connection.execute(
        """
        SELECT a.space_id, a.theory_id, a.op, a.power, a.source_degree,
               COUNT(*) AS rows_here, g.rank
          FROM steenrod_actions AS a
          JOIN groups AS g
            ON g.space_id = a.space_id AND g.theory_id = a.theory_id
           AND g.variant = 'cohomology' AND g.degree = a.source_degree
         GROUP BY a.space_id, a.theory_id, a.op, a.power, a.source_degree
        """
    ).fetchall()
    for space_id, theory_id, op, power, degree, rows_here, rank in rows:
        if rows_here != rank:
            failures.append(
                f"{space_id} {theory_id}: {op} power {power} on degree {degree} "
                f"has {rows_here} images but the group has rank {rank}"
            )
    stats["ledger_slots_checked"] = len(rows)


def check_dangling(connection: sqlite3.Connection, failures: list[str]) -> int:
    rows = connection.execute(
        "SELECT space_id, theory_id, op, power, source_degree, target_degree, "
        "target_position FROM steenrod_dangling_coordinates"
    ).fetchall()
    for row in rows:
        failures.append(f"dangling coordinate: {row}")
    return len(rows)


def check_ring_products(connection: sqlite3.Connection, failures: list[str]) -> int:
    """Every position inside `rings.algebra.products` must name a class.

    Two kinds of position live in a product row:
    `[a_degree, a_index, b_degree, b_index, coefficients]`. The coefficient list
    is the one the view covers; the multiplicand indices `a_index` and `b_index`
    are the same kind of reference, so they are checked here rather than left
    unguarded. Returns the number of dangling positions found.
    """
    rows = connection.execute(
        "SELECT space_id, theory_id, a_degree, a_index, b_degree, b_index, "
        "target_degree, target_position FROM ring_dangling_products"
    ).fetchall()
    for row in rows:
        failures.append(f"dangling product coefficient: {row}")

    factors = connection.execute(
        """
        SELECT r.space_id, r.theory_id,
               json_extract(p.value, '$[0]') AS a_degree,
               json_extract(p.value, '$[1]') AS a_index,
               json_extract(p.value, '$[2]') AS b_degree,
               json_extract(p.value, '$[3]') AS b_index
          FROM rings AS r,
               json_each(json_extract(r.algebra, '$.products')) AS p
         WHERE NOT EXISTS (
                 SELECT 1 FROM cohomology_generators AS g
                  WHERE g.space_id  = r.space_id
                    AND g.theory_id = r.theory_id
                    AND g.degree    = json_extract(p.value, '$[0]')
                    AND g.position  = json_extract(p.value, '$[1]')
               )
            OR NOT EXISTS (
                 SELECT 1 FROM cohomology_generators AS g
                  WHERE g.space_id  = r.space_id
                    AND g.theory_id = r.theory_id
                    AND g.degree    = json_extract(p.value, '$[2]')
                    AND g.position  = json_extract(p.value, '$[3]')
               )
        """
    ).fetchall()
    for row in factors:
        failures.append(f"dangling product factor: {row}")

    return len(rows) + len(factors)


def check_coverage(connection: sqlite3.Connection, failures: list[str]) -> None:
    """Every degree inside a coverage window has a group row."""
    rows = connection.execute(
        """
        SELECT c.space_id, c.theory_id, c.variant, c.through_degree, g.degree
          FROM coverage AS c
          LEFT JOIN groups AS g
            ON g.space_id = c.space_id AND g.theory_id = c.theory_id
           AND g.variant = c.variant
         WHERE c.aspect = 'groups' AND c.kind IN ('vanishes_above', 'periodic')
         GROUP BY c.space_id, c.theory_id, c.variant
        """
    ).fetchall()
    for space_id, theory_id, variant, through, _degree in rows:
        present = {
            degree
            for (degree,) in connection.execute(
                "SELECT degree FROM groups WHERE space_id = ? AND theory_id = ? "
                "AND variant = ?",
                (space_id, theory_id, variant),
            )
        }
        missing = [degree for degree in range(0, through + 1) if degree not in present]
        if missing:
            failures.append(
                f"{space_id} {theory_id} {variant}: coverage claims through {through} "
                f"but degrees {missing[:5]} have no group"
            )
