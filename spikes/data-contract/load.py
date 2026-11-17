#!/usr/bin/env python3
"""Load the validated fixture into a scratch SQLite database.

The loader refuses to write a database when the contract has hard errors. It
does not repair records and it does not turn a failed parse into a row.

Usage:
    python3 spikes/data-contract/load.py \
        spikes/fixture/atlas-fixture.json \
        --db /tmp/homology-contract.sqlite3
"""

from __future__ import annotations

import argparse
import json
import sqlite3
import sys
from collections import Counter
from pathlib import Path

from contract import GroupEncoding, ValidationResult, validate_fixture

HERE = Path(__file__).resolve().parent
SCHEMA = HERE / "schema.sql"


def _insert_reference_data(connection: sqlite3.Connection, spaces) -> None:
    for space in spaces:
        connection.execute(
            """
            INSERT INTO spaces (
                space_id, label, summary, kind, primary_atlas_eligible,
                infinite_finite_type, classical_core, data_quality_state,
                taxonomy_json, aliases_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                space.space_id,
                space.label,
                space.summary,
                space.kind,
                int(space.primary_atlas_eligible),
                space.infinite_finite_type,
                int(space.classical_core),
                space.data_quality_state,
                json.dumps(space.taxonomy, sort_keys=True),
                json.dumps(list(space.aliases)),
            ),
        )
        connection.executemany(
            "INSERT INTO space_aliases (space_id, alias) VALUES (?, ?)",
            [(space.space_id, alias) for alias in space.aliases],
        )
        if space.coverage is not None:
            connection.execute(
                """
                INSERT INTO coverage (
                    space_id, kind, computed_through_degree,
                    upper_vanishing_starts_at, detail
                ) VALUES (?, ?, ?, ?, ?)
                """,
                (
                    space.coverage.space_id,
                    space.coverage.kind,
                    space.coverage.computed_through_degree,
                    space.coverage.upper_vanishing_starts_at,
                    space.coverage.detail,
                ),
            )
        connection.executemany(
            """
            INSERT INTO models (model_id, space_id, kind, construction, chain_sha256)
            VALUES (?, ?, ?, ?, ?)
            """,
            [
                (model.model_id, model.space_id, model.kind, model.construction, model.chain_sha256)
                for model in space.models
            ],
        )
        connection.executemany(
            """
            INSERT INTO evidence (
                evidence_id, space_id, algorithm_id, chain_sha256,
                computation_sketch, review_state, release_status, reliability
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            [
                (
                    evidence.evidence_id,
                    evidence.space_id,
                    evidence.algorithm_id,
                    evidence.chain_sha256,
                    evidence.computation_sketch,
                    evidence.review_state.value,
                    evidence.release_status,
                    evidence.reliability,
                )
                for evidence in space.evidence
            ],
        )


def _insert_homology(connection: sqlite3.Connection, spaces) -> None:
    for space in spaces:
        for group in space.homology:
            connection.execute(
                """
                INSERT INTO homology_assertions (
                    assertion_id, space_id, degree, coefficient_ring, encoding,
                    reduced, knowledge_state, value_scope, convention_state,
                    theory, free_rank, dimension, plain
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    group.assertion_id,
                    group.space_id,
                    group.degree,
                    group.coefficient,
                    group.encoding.value,
                    int(group.reduced),
                    group.knowledge_state.value,
                    group.value_scope,
                    group.convention_state,
                    group.theory,
                    group.free_rank,
                    group.dimension,
                    group.plain,
                ),
            )
            connection.executemany(
                """
                INSERT OR IGNORE INTO homology_assertion_evidence (assertion_id, evidence_id)
                VALUES (?, ?)
                """,
                [(group.assertion_id, evidence_id) for evidence_id in group.evidence_ids],
            )
            if group.encoding is GroupEncoding.INTEGRAL and group.torsion_orders:
                for order_value, multiplicity in Counter(group.torsion_orders).items():
                    connection.execute(
                        """
                        INSERT INTO homology_torsion (assertion_id, order_value, multiplicity)
                        VALUES (?, ?, ?)
                        """,
                        (group.assertion_id, order_value, multiplicity),
                    )


def _insert_cohomology(connection: sqlite3.Connection, spaces) -> None:
    for space in spaces:
        for ring in space.cohomology:
            connection.execute(
                """
                INSERT INTO cohomology_rings (
                    record_id, space_id, coefficient, theory, convention,
                    knowledge_state, coverage_kind, coverage_through_degree,
                    review_state, multiplication_complete, omitted_products,
                    sources_json, provenance_json, algebra_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    ring.record_id,
                    ring.space_id,
                    ring.coefficient,
                    ring.theory,
                    ring.convention,
                    ring.knowledge_state.value,
                    ring.coverage_kind,
                    ring.coverage_through_degree,
                    ring.review_state.value,
                    int(ring.multiplication_complete),
                    ring.omitted_products,
                    json.dumps(list(ring.sources), sort_keys=True),
                    json.dumps(ring.provenance, sort_keys=True),
                    json.dumps(ring.algebra, sort_keys=True),
                ),
            )
            for group in ring.groups:
                connection.execute(
                    """
                    INSERT INTO cohomology_groups (
                        record_id, degree, coefficient, encoding, free_rank,
                        dimension, knowledge_state, convention
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        ring.record_id,
                        group.degree,
                        group.coefficient,
                        group.encoding.value,
                        group.free_rank,
                        group.dimension,
                        group.knowledge_state.value,
                        group.convention,
                    ),
                )
                if group.encoding is GroupEncoding.INTEGRAL and group.torsion_orders:
                    for order_value, multiplicity in Counter(group.torsion_orders).items():
                        connection.execute(
                            """
                            INSERT INTO cohomology_torsion (
                                record_id, degree, order_value, multiplicity
                            ) VALUES (?, ?, ?, ?)
                            """,
                            (ring.record_id, group.degree, order_value, multiplicity),
                        )

            basis = ring.algebra.get("basis", [])
            connection.executemany(
                "INSERT INTO ring_basis (record_id, basis_id, degree) VALUES (?, ?, ?)",
                [
                    (ring.record_id, item["id"], item["degree"])
                    for item in basis
                    if isinstance(item, dict) and isinstance(item.get("id"), str) and type(item.get("degree")) is int
                ],
            )
            terms: list[tuple] = []
            for product in ring.algebra.get("products", []) or []:
                if not isinstance(product, dict):
                    continue
                left = product.get("left")
                right = product.get("right")
                result = product.get("result")
                if not isinstance(left, str) or not isinstance(right, str) or not isinstance(result, list):
                    continue
                for term_index, term in enumerate(result):
                    if not isinstance(term, dict):
                        continue
                    basis_id = term.get("basis")
                    coefficient = term.get("coefficient")
                    if isinstance(basis_id, str) and type(coefficient) is int:
                        terms.append((ring.record_id, left, right, term_index, basis_id, coefficient))
            connection.executemany(
                """
                INSERT INTO ring_product_terms (
                    record_id, left_basis_id, right_basis_id, term_index,
                    result_basis_id, coefficient
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                terms,
            )


def load(fixture_path: Path, database: Path, replace: bool = False) -> ValidationResult:
    fixture = json.loads(fixture_path.read_text())
    result = validate_fixture(fixture)
    if result.errors:
        return result
    if database.exists():
        if not replace:
            raise SystemExit(f"{database} already exists; pass --replace to rebuild it")
        database.unlink()
    schema = SCHEMA.read_text()
    with sqlite3.connect(database) as connection:
        connection.executescript(schema)
        _insert_reference_data(connection, result.spaces)
        _insert_homology(connection, result.spaces)
        _insert_cohomology(connection, result.spaces)
        connection.commit()
    return result


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fixture", type=Path)
    parser.add_argument("--db", type=Path, default=HERE / "atlas-contract.sqlite3")
    parser.add_argument("--replace", action="store_true")
    args = parser.parse_args(argv)

    result = load(args.fixture, args.db, replace=args.replace)
    if result.errors:
        print(json.dumps([issue.as_dict() for issue in result.errors], indent=2))
        return 1
    with sqlite3.connect(args.db) as connection:
        counts = connection.execute("SELECT * FROM space_counts").fetchone()
    print(
        json.dumps(
            {
                "database": str(args.db),
                "spaces": counts[0],
                "homology_assertions": counts[1],
                "cohomology_rings": counts[2],
                "cohomology_groups": counts[3],
                "models": counts[4],
                "evidence": counts[5],
                "warnings": len(result.warnings),
            },
            indent=2,
        )
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
