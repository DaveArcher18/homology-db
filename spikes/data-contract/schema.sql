-- Spike schema for the Homology DB v0.1 data contract.
--
-- One deliberate design rule: an abelian group is either integral
-- (free_rank + torsion rows) or a field dimension (dimension only). The
-- encoding column makes that choice explicit. An absent torsion row means
-- "no torsion recorded for this integral group"; a field group has no torsion
-- rows at all because torsion does not exist over a field.
--
-- This is not a production migration. It is a small, queryable target used to
-- test the contract against the real 20-space fixture.

PRAGMA foreign_keys = ON;

CREATE TABLE spaces (
    space_id                TEXT PRIMARY KEY,
    label                   TEXT NOT NULL,
    summary                 TEXT NOT NULL,
    kind                    TEXT NOT NULL,
    primary_atlas_eligible  INTEGER NOT NULL CHECK (primary_atlas_eligible IN (0, 1)),
    infinite_finite_type    TEXT NOT NULL,
    classical_core          INTEGER NOT NULL CHECK (classical_core IN (0, 1)),
    data_quality_state      TEXT NOT NULL,
    taxonomy_json           TEXT NOT NULL,
    aliases_json            TEXT NOT NULL
);

CREATE TABLE space_aliases (
    space_id  TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    alias     TEXT NOT NULL,
    PRIMARY KEY (space_id, alias)
);

CREATE INDEX space_aliases_alias_idx ON space_aliases(alias);

CREATE TABLE coverage (
    space_id                    TEXT PRIMARY KEY REFERENCES spaces(space_id) ON DELETE CASCADE,
    kind                        TEXT NOT NULL,
    computed_through_degree     INTEGER NOT NULL CHECK (computed_through_degree >= 0),
    upper_vanishing_starts_at   INTEGER CHECK (upper_vanishing_starts_at IS NULL OR upper_vanishing_starts_at >= 0),
    detail                      TEXT NOT NULL
);

CREATE TABLE models (
    model_id       TEXT PRIMARY KEY,
    space_id       TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    kind           TEXT NOT NULL,
    construction   TEXT NOT NULL,
    chain_sha256   TEXT NOT NULL
);

CREATE INDEX models_space_idx ON models(space_id);

CREATE TABLE evidence (
    evidence_id          TEXT PRIMARY KEY,
    space_id             TEXT NOT NULL REFERENCES spaces(space_id) ON DELETE CASCADE,
    algorithm_id         TEXT NOT NULL,
    chain_sha256         TEXT NOT NULL,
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
    reduced             INTEGER NOT NULL CHECK (reduced IN (0, 1)),
    knowledge_state     TEXT NOT NULL,
    value_scope         TEXT NOT NULL,
    convention_state    TEXT NOT NULL,
    theory              TEXT NOT NULL,
    free_rank           INTEGER CHECK (free_rank IS NULL OR free_rank >= 0),
    dimension           INTEGER CHECK (dimension IS NULL OR dimension >= 0),
    plain               TEXT NOT NULL,
    CHECK (
        (encoding = 'integral' AND dimension IS NULL
         AND (free_rank IS NOT NULL OR knowledge_state IN ('unknown', 'not_computed')))
        OR
        (encoding = 'field_dimension' AND free_rank IS NULL
         AND (dimension IS NOT NULL OR knowledge_state IN ('unknown', 'not_computed')))
    ),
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
    multiplication_complete    INTEGER NOT NULL CHECK (multiplication_complete IN (0, 1)),
    omitted_products           TEXT NOT NULL,
    sources_json               TEXT NOT NULL,
    provenance_json            TEXT NOT NULL,
    algebra_json               TEXT NOT NULL
);

CREATE INDEX cohomology_rings_space_idx ON cohomology_rings(space_id);
CREATE INDEX cohomology_rings_coefficient_idx ON cohomology_rings(coefficient);

CREATE TABLE cohomology_groups (
    record_id    TEXT NOT NULL REFERENCES cohomology_rings(record_id) ON DELETE CASCADE,
    degree       INTEGER NOT NULL CHECK (degree >= 0),
    coefficient  TEXT NOT NULL,
    encoding     TEXT NOT NULL CHECK (encoding IN ('integral', 'field_dimension')),
    free_rank    INTEGER CHECK (free_rank IS NULL OR free_rank >= 0),
    dimension    INTEGER CHECK (dimension IS NULL OR dimension >= 0),
    knowledge_state TEXT NOT NULL,
    convention   TEXT NOT NULL,
    CHECK (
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
    FOREIGN KEY (record_id, degree) REFERENCES cohomology_groups(record_id, degree) ON DELETE CASCADE,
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
    FOREIGN KEY (record_id, left_basis_id) REFERENCES ring_basis(record_id, basis_id),
    FOREIGN KEY (record_id, right_basis_id) REFERENCES ring_basis(record_id, basis_id),
    FOREIGN KEY (record_id, result_basis_id) REFERENCES ring_basis(record_id, basis_id)
);

CREATE INDEX ring_product_terms_left_idx
    ON ring_product_terms(record_id, left_basis_id, right_basis_id);

-- Reliability is derived, not stored twice. A single-system computation is one
-- distinct algorithm_id for the space and no second check.
CREATE VIEW space_reliability AS
SELECT
    s.space_id,
    COUNT(DISTINCT e.algorithm_id) AS algorithm_count,
    CASE
        WHEN COUNT(DISTINCT e.algorithm_id) = 0 THEN 'no_computation_record'
        WHEN COUNT(DISTINCT e.algorithm_id) = 1 THEN 'single_system'
        ELSE 'multiple_systems'
    END AS cross_check_state
FROM spaces s
LEFT JOIN evidence e ON e.space_id = s.space_id
GROUP BY s.space_id;

-- Integral groups with their torsion collapsed into a readable string.
CREATE VIEW homology_integral_groups AS
SELECT
    h.assertion_id,
    h.space_id,
    h.degree,
    h.coefficient_ring,
    h.free_rank,
    COALESCE(GROUP_CONCAT(t.order_value, ','), '') AS torsion_orders,
    h.plain,
    h.knowledge_state
FROM homology_assertions h
LEFT JOIN homology_torsion t ON t.assertion_id = h.assertion_id
WHERE h.encoding = 'integral'
GROUP BY h.assertion_id;

CREATE VIEW space_counts AS
SELECT
    (SELECT COUNT(*) FROM spaces) AS spaces,
    (SELECT COUNT(*) FROM homology_assertions) AS homology_assertions,
    (SELECT COUNT(*) FROM cohomology_rings) AS cohomology_rings,
    (SELECT COUNT(*) FROM cohomology_groups) AS cohomology_groups,
    (SELECT COUNT(*) FROM models) AS models,
    (SELECT COUNT(*) FROM evidence) AS evidence;
