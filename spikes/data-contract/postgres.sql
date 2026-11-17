-- Postgres DDL sketch for the Homology DB v0.1 data contract.
--
-- This mirrors schema.sql but uses Postgres types and constraints. It is a
-- sketch, not a migration: no data movement, no production roles, no
-- partitioning, and no decision about whether the production store is
-- Postgres, SQLite, or a static read model.
--
-- Differences from the SQLite spike:
--   * booleans are real BOOLEAN values, not 0/1 integers;
--   * structured provenance is JSONB, not TEXT containing JSON;
--   * check constraints on encodings stay explicit rather than using enums, so
--     adding a new encoding is a migration instead of a type change;
--   * GROUP_CONCAT becomes string_agg(..., ',' ORDER BY ...);
--   * Postgres can enforce the composite foreign key from ring_product_terms
--     to ring_basis directly, as SQLite does with foreign_keys=ON.

BEGIN;

CREATE TABLE spaces (
    space_id                TEXT PRIMARY KEY,
    label                   TEXT NOT NULL,
    summary                 TEXT NOT NULL,
    kind                    TEXT NOT NULL,
    primary_atlas_eligible  BOOLEAN NOT NULL,
    infinite_finite_type    TEXT NOT NULL,
    classical_core          BOOLEAN NOT NULL,
    data_quality_state      TEXT NOT NULL,
    taxonomy                JSONB NOT NULL DEFAULT '{}'::jsonb,
    aliases                 TEXT[] NOT NULL DEFAULT '{}'::text[]
);

CREATE INDEX spaces_kind_idx ON spaces(kind);

CREATE TABLE coverage (
    space_id                    TEXT PRIMARY KEY REFERENCES spaces(space_id) ON DELETE CASCADE,
    kind                        TEXT NOT NULL,
    computed_through_degree     INTEGER NOT NULL CHECK (computed_through_degree >= 0),
    upper_vanishing_starts_at   INTEGER CHECK (upper_vanishing_starts_at IS NULL OR upper_vanishing_starts_at >= 0),
    detail                      TEXT NOT NULL DEFAULT ''
);

CREATE TABLE models (
    model_id       TEXT PRIMARY KEY,
    space_id       TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    kind           TEXT NOT NULL,
    construction   TEXT NOT NULL,
    chain_sha256   TEXT NOT NULL CHECK (chain_sha256 ~ '^[0-9a-f]{64}$')
);

CREATE INDEX models_space_idx ON models(space_id);

CREATE TABLE evidence (
    evidence_id          TEXT PRIMARY KEY,
    space_id             TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    algorithm_id         TEXT NOT NULL,
    chain_sha256         TEXT NOT NULL CHECK (chain_sha256 ~ '^[0-9a-f]{64}$'),
    computation_sketch   TEXT NOT NULL,
    review_state         TEXT NOT NULL,
    release_status       TEXT NOT NULL,
    reliability          TEXT NOT NULL
);

CREATE INDEX evidence_space_idx ON evidence(space_id);
CREATE INDEX evidence_algorithm_idx ON evidence(algorithm_id);

CREATE TABLE homology_assertions (
    assertion_id        TEXT PRIMARY KEY,
    space_id            TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    degree              INTEGER NOT NULL CHECK (degree >= 0),
    coefficient_ring    TEXT NOT NULL,
    encoding            TEXT NOT NULL CHECK (encoding IN ('integral', 'field_dimension')),
    reduced             BOOLEAN NOT NULL,
    knowledge_state     TEXT NOT NULL CHECK (knowledge_state IN (
                            'exact', 'bounded', 'conjectural',
                            'unknown', 'not_computed', 'not_applicable'
                        )),
    value_scope         TEXT NOT NULL,
    convention_state    TEXT NOT NULL,
    theory              TEXT NOT NULL,
    free_rank           INTEGER CHECK (free_rank IS NULL OR free_rank >= 0),
    dimension           INTEGER CHECK (dimension IS NULL OR dimension >= 0),
    plain               TEXT NOT NULL DEFAULT '',
    CONSTRAINT homology_encoding_shape CHECK (
        (encoding = 'integral' AND dimension IS NULL
         AND (free_rank IS NOT NULL OR knowledge_state IN ('unknown', 'not_computed')))
        OR
        (encoding = 'field_dimension' AND free_rank IS NULL
         AND (dimension IS NOT NULL OR knowledge_state IN ('unknown', 'not_computed')))
    ),
    CONSTRAINT homology_slot_unique
        UNIQUE (space_id, theory, degree, coefficient_ring, reduced, convention_state)
);

CREATE INDEX homology_degree_coefficient_idx
    ON homology_assertions(degree, coefficient_ring);
CREATE INDEX homology_space_idx ON homology_assertions(space_id);

CREATE TABLE homology_assertion_evidence (
    assertion_id  TEXT NOT NULL REFERENCES homology_assertions(assertion_id) ON DELETE CASCADE,
    evidence_id   TEXT NOT NULL REFERENCES evidence(evidence_id) ON DELETE CASCADE,
    PRIMARY KEY (assertion_id, evidence_id)
);

CREATE INDEX homology_assertion_evidence_evidence_idx
    ON homology_assertion_evidence(evidence_id);

CREATE TABLE homology_torsion (
    assertion_id  TEXT NOT NULL REFERENCES homology_assertions(assertion_id) ON DELETE CASCADE,
    order_value   INTEGER NOT NULL CHECK (order_value >= 2),
    multiplicity  INTEGER NOT NULL DEFAULT 1 CHECK (multiplicity >= 1),
    PRIMARY KEY (assertion_id, order_value)
);

CREATE INDEX homology_torsion_order_idx ON homology_torsion(order_value);

CREATE TABLE cohomology_rings (
    record_id                  TEXT PRIMARY KEY,
    space_id                   TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    coefficient                TEXT NOT NULL,
    theory                     TEXT NOT NULL,
    convention                 TEXT NOT NULL,
    knowledge_state            TEXT NOT NULL,
    coverage_kind              TEXT NOT NULL,
    coverage_through_degree    INTEGER NOT NULL CHECK (coverage_through_degree >= 0),
    review_state               TEXT NOT NULL,
    review_note                TEXT,
    multiplication_complete    BOOLEAN NOT NULL,
    omitted_products           TEXT NOT NULL,
    sources                    JSONB NOT NULL DEFAULT '[]'::jsonb,
    provenance                 JSONB NOT NULL DEFAULT '{}'::jsonb,
    algebra                    JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX cohomology_rings_space_idx ON cohomology_rings(space_id);
CREATE INDEX cohomology_rings_coefficient_idx ON cohomology_rings(coefficient);
CREATE INDEX cohomology_rings_space_coefficient_idx
    ON cohomology_rings(space_id, theory, coefficient, convention);

CREATE TABLE cohomology_groups (
    record_id    TEXT NOT NULL REFERENCES cohomology_rings(record_id) ON DELETE CASCADE,
    degree       INTEGER NOT NULL CHECK (degree >= 0),
    coefficient  TEXT NOT NULL,
    encoding     TEXT NOT NULL CHECK (encoding IN ('integral', 'field_dimension')),
    free_rank    INTEGER CHECK (free_rank IS NULL OR free_rank >= 0),
    dimension    INTEGER CHECK (dimension IS NULL OR dimension >= 0),
    knowledge_state TEXT NOT NULL,
    convention   TEXT NOT NULL,
    CONSTRAINT cohomology_encoding_shape CHECK (
        (encoding = 'integral' AND dimension IS NULL
         AND (free_rank IS NOT NULL OR knowledge_state IN ('unknown', 'not_computed')))
        OR
        (encoding = 'field_dimension' AND free_rank IS NULL
         AND (dimension IS NOT NULL OR knowledge_state IN ('unknown', 'not_computed')))
    ),
    PRIMARY KEY (record_id, degree)
);

CREATE INDEX cohomology_groups_degree_coefficient_idx
    ON cohomology_groups(degree, coefficient);

CREATE TABLE cohomology_torsion (
    record_id    TEXT NOT NULL,
    degree       INTEGER NOT NULL,
    order_value  INTEGER NOT NULL CHECK (order_value >= 2),
    multiplicity INTEGER NOT NULL DEFAULT 1 CHECK (multiplicity >= 1),
    FOREIGN KEY (record_id, degree)
        REFERENCES cohomology_groups(record_id, degree) ON DELETE CASCADE,
    PRIMARY KEY (record_id, degree, order_value)
);

CREATE INDEX cohomology_torsion_order_idx ON cohomology_torsion(order_value);

CREATE TABLE ring_basis (
    record_id  TEXT NOT NULL REFERENCES cohomology_rings(record_id) ON DELETE CASCADE,
    basis_id   TEXT NOT NULL,
    degree     INTEGER NOT NULL CHECK (degree >= 0),
    PRIMARY KEY (record_id, basis_id)
);

CREATE INDEX ring_basis_degree_idx ON ring_basis(record_id, degree);

CREATE TABLE ring_product_terms (
    record_id        TEXT NOT NULL REFERENCES cohomology_rings(record_id) ON DELETE CASCADE,
    left_basis_id    TEXT NOT NULL,
    right_basis_id   TEXT NOT NULL,
    term_index       INTEGER NOT NULL CHECK (term_index >= 0),
    result_basis_id  TEXT NOT NULL,
    coefficient      INTEGER NOT NULL,
    PRIMARY KEY (record_id, left_basis_id, right_basis_id, term_index),
    FOREIGN KEY (record_id, left_basis_id)
        REFERENCES ring_basis(record_id, basis_id),
    FOREIGN KEY (record_id, right_basis_id)
        REFERENCES ring_basis(record_id, basis_id),
    FOREIGN KEY (record_id, result_basis_id)
        REFERENCES ring_basis(record_id, basis_id)
);

CREATE INDEX ring_product_terms_left_idx
    ON ring_product_terms(record_id, left_basis_id, right_basis_id);

CREATE VIEW space_reliability AS
SELECT
    s.space_id,
    COUNT(DISTINCT e.algorithm_id)::INTEGER AS algorithm_count,
    CASE
        WHEN COUNT(DISTINCT e.algorithm_id) = 0 THEN 'no_computation_record'
        WHEN COUNT(DISTINCT e.algorithm_id) = 1 THEN 'single_system'
        ELSE 'multiple_systems'
    END AS cross_check_state
FROM spaces s
LEFT JOIN evidence e ON e.space_id = s.space_id
GROUP BY s.space_id;

CREATE VIEW homology_integral_groups AS
SELECT
    h.assertion_id,
    h.space_id,
    h.degree,
    h.coefficient_ring,
    h.free_rank,
    COALESCE(string_agg(t.order_value::text, ',' ORDER BY t.order_value), '') AS torsion_orders,
    h.plain,
    h.knowledge_state
FROM homology_assertions h
LEFT JOIN homology_torsion t ON t.assertion_id = h.assertion_id
WHERE h.encoding = 'integral'
GROUP BY h.assertion_id;

COMMIT;
