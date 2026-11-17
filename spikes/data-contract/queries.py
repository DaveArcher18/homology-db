#!/usr/bin/env python3
"""Five representative topologist queries against the spike database.

Each query prints its SQL, its parameter values, and its rows under a named
``result_shape``. The point is to test whether the contract can answer real
questions without parsing display strings.

Usage:
    python3 spikes/data-contract/queries.py --db /tmp/homology-contract.sqlite3
"""

from __future__ import annotations

import argparse
import json
import sqlite3
from pathlib import Path
from typing import Any, Callable

Query = tuple[str, str, tuple[Any, ...], str]


def query_two_primary_torsion_in_cohomology(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Spaces with 2-primary torsion in H^2 with integral coefficients.

    ``order_value % 2 = 0`` means a torsion summand of even order, so both Z/2
    and the 2-primary part of Z/4 count. This is deliberately broader than
    ``order_value = 2``.
    """

    sql = """
        SELECT s.space_id, s.label, c.record_id, cg.degree, t.order_value, t.multiplicity
        FROM spaces s
        JOIN cohomology_rings c ON c.space_id = s.space_id
        JOIN cohomology_groups cg ON cg.record_id = c.record_id
        JOIN cohomology_torsion t
          ON t.record_id = cg.record_id AND t.degree = cg.degree
        WHERE c.coefficient = 'Z'
          AND cg.degree = 2
          AND t.order_value % 2 = 0
        ORDER BY s.space_id, t.order_value
    """
    rows = connection.execute(sql).fetchall()
    return [
        {
            "space_id": row[0],
            "label": row[1],
            "record_id": row[2],
            "degree": row[3],
            "torsion_order": row[4],
            "multiplicity": row[5],
        }
        for row in rows
    ]


def query_prescribed_homology(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Spaces with H_1 = Z^2 and H_2 = Z (the 2-torus and any lookalikes)."""

    sql = """
        SELECT s.space_id, s.label, h1.plain AS h1_plain, h2.plain AS h2_plain
        FROM spaces s
        JOIN homology_assertions h1
          ON h1.space_id = s.space_id
         AND h1.theory = 'ordinary_homology'
         AND h1.reduced = 0
         AND h1.coefficient_ring = 'Z'
         AND h1.degree = 1
         AND h1.encoding = 'integral'
         AND h1.free_rank = 2
         AND NOT EXISTS (
             SELECT 1 FROM homology_torsion t WHERE t.assertion_id = h1.assertion_id
         )
        JOIN homology_assertions h2
          ON h2.space_id = s.space_id
         AND h2.theory = 'ordinary_homology'
         AND h2.reduced = 0
         AND h2.coefficient_ring = 'Z'
         AND h2.degree = 2
         AND h2.encoding = 'integral'
         AND h2.free_rank = 1
         AND NOT EXISTS (
             SELECT 1 FROM homology_torsion t WHERE t.assertion_id = h2.assertion_id
         )
        ORDER BY s.space_id
    """
    rows = connection.execute(sql).fetchall()
    return [
        {"space_id": row[0], "label": row[1], "H_1": row[2], "H_2": row[3]}
        for row in rows
    ]


def query_nontrivial_cup_product(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Spaces with a nonzero cup product from degree 1 x degree 1 into degree 2.

    One row per space and coefficient, with the number of nonzero structure
    constants and one example product. The full term list stays available in
    ``ring_product_terms``.
    """

    sql = """
        SELECT
            s.space_id,
            s.label,
            c.coefficient,
            COUNT(*) AS nonzero_terms,
            MIN(lb.basis_id || ' * ' || rb.basis_id || ' = ' ||
                p.coefficient || ' * ' || pb.basis_id) AS example_product
        FROM ring_product_terms p
        JOIN cohomology_rings c ON c.record_id = p.record_id
        JOIN spaces s ON s.space_id = c.space_id
        JOIN ring_basis lb ON lb.record_id = p.record_id AND lb.basis_id = p.left_basis_id
        JOIN ring_basis rb ON rb.record_id = p.record_id AND rb.basis_id = p.right_basis_id
        JOIN ring_basis pb ON pb.record_id = p.record_id AND pb.basis_id = p.result_basis_id
        WHERE lb.degree = 1
          AND rb.degree = 1
          AND pb.degree = 2
          AND p.coefficient <> 0
        GROUP BY s.space_id, s.label, c.coefficient
        ORDER BY s.space_id, c.coefficient
    """
    rows = connection.execute(sql).fetchall()
    return [
        {
            "space_id": row[0],
            "label": row[1],
            "coefficient": row[2],
            "nonzero_terms": row[3],
            "example_product": row[4],
        }
        for row in rows
    ]


def query_complete_through_degree(connection: sqlite3.Connection, degree: int = 2) -> list[dict[str, Any]]:
    """Spaces whose homology is known through a requested degree.

    A finite CW space can be complete through degree n in two ways: the
    materialization reaches n, or it stops earlier and an explicit vanishing
    bound says every higher group is zero. The two are different evidence and
    are labelled separately. Filtering only on ``computed_through_degree``
    silently drops the point and S^1, which are fully known.
    """

    sql = """
        SELECT s.space_id, s.label, c.kind, c.computed_through_degree,
               c.upper_vanishing_starts_at, c.detail,
               CASE
                   WHEN c.computed_through_degree >= :degree THEN 'materialized'
                   ELSE 'vanishing_bound'
               END AS completeness_basis
        FROM spaces s
        JOIN coverage c ON c.space_id = s.space_id
        WHERE c.kind LIKE 'complete%'
          AND (
              c.computed_through_degree >= :degree
              OR (
                  c.upper_vanishing_starts_at IS NOT NULL
                  AND c.upper_vanishing_starts_at <= :degree
              )
          )
        ORDER BY c.computed_through_degree DESC, s.space_id
    """
    rows = connection.execute(sql, {"degree": degree}).fetchall()
    return [
        {
            "space_id": row[0],
            "label": row[1],
            "coverage_kind": row[2],
            "materialized_through_degree": row[3],
            "upper_vanishing_starts_at": row[4],
            "completeness_through_degree": degree,
            "completeness_basis": row[6],
            "detail": row[5],
        }
        for row in rows
    ]


def query_single_system_no_cross_check(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Spaces with exactly one computation algorithm and no second check."""

    sql = """
        SELECT r.space_id, r.algorithm_count, r.cross_check_state,
               GROUP_CONCAT(DISTINCT e.algorithm_id) AS algorithms
        FROM space_reliability r
        JOIN evidence e ON e.space_id = r.space_id
        WHERE r.cross_check_state = 'single_system'
        GROUP BY r.space_id
        ORDER BY r.space_id
    """
    rows = connection.execute(sql).fetchall()
    return [
        {
            "space_id": row[0],
            "algorithm_count": row[1],
            "cross_check_state": row[2],
            "algorithms": row[3],
        }
        for row in rows
    ]


def query_homology_encoding_summary(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Evidence that the two group encodings are both real and widely used."""

    sql = """
        SELECT coefficient_ring, encoding, COUNT(*) AS assertions
        FROM homology_assertions
        GROUP BY coefficient_ring, encoding
        ORDER BY coefficient_ring, encoding
    """
    rows = connection.execute(sql).fetchall()
    return [
        {"coefficient_ring": row[0], "encoding": row[1], "assertions": row[2]}
        for row in rows
    ]


QUERIES: list[tuple[str, Callable[..., list[dict[str, Any]]], str]] = [
    (
        "two_primary_torsion_in_H2",
        query_two_primary_torsion_in_cohomology,
        "spaces with a 2-power torsion summand in integral H^2",
    ),
    (
        "prescribed_H1_and_H2",
        query_prescribed_homology,
        "spaces with H_1 = Z^2 and H_2 = Z",
    ),
    (
        "nontrivial_cup_product_1_1_2",
        query_nontrivial_cup_product,
        "nonzero products H^1 x H^1 -> H^2",
    ),
    (
        "complete_through_degree_2",
        lambda connection: query_complete_through_degree(connection, 2),
        "spaces whose coverage is complete through degree 2",
    ),
    (
        "single_system_no_cross_check",
        query_single_system_no_cross_check,
        "spaces computed by one algorithm with no cross-check",
    ),
    (
        "homology_encoding_summary",
        query_homology_encoding_summary,
        "integral and field encodings actually present in the fixture",
    ),
]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", type=Path, default=Path("/tmp/homology-contract.sqlite3"))
    parser.add_argument("--query", action="append", choices=[name for name, _, _ in QUERIES])
    args = parser.parse_args(argv)

    if not args.db.exists():
        parser.error(f"database not found: {args.db}; run load.py first")

    selected = QUERIES if not args.query else [item for item in QUERIES if item[0] in args.query]
    report = []
    with sqlite3.connect(args.db) as connection:
        for name, function, description in selected:
            rows = function(connection)
            report.append(
                {
                    "name": name,
                    "description": description,
                    "row_count": len(rows),
                    "result_shape": list(rows[0]) if rows else [],
                    "rows": rows,
                }
            )
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
