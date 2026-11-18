-- Homology DB v0.1 schema.
-- Target: Cloudflare D1 (SQLite).
--
-- Provisional location pending the repo-layout decision (#25).
-- Rationale and rejected alternatives: docs/adr/0008-v0.1-relational-schema.md
--
-- Design rules encoded here:
--   * degrees are rows, never columns (D1 allows 100 columns per table);
--   * a coefficient system is a theory, and every group is qualified by it;
--   * an integral group and a field group are discriminated, never inferred;
--   * a missing row is never zero - coverage says what the rows can be trusted to say;
--   * provenance attaches to a computation, not to each group.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------- theories

-- A theory replaces the old "coefficient system" column. Ordinary theories are
-- HZ, HQ and HF_p; generalised theories are any other ring spectrum. Adding a new
-- prime is a row insert, not a schema change.
CREATE TABLE theories (
  id          TEXT PRIMARY KEY,              -- 'HZ', 'HQ', 'HF_2', 'KU'
  name        TEXT NOT NULL,                 -- 'Integral homology and cohomology'
  kind        TEXT NOT NULL CHECK (kind IN ('ordinary', 'generalised')),
  params      TEXT                           -- JSON, e.g. '{"p": 2}'
);

-- ---------------------------------------------------------------- spaces

CREATE TABLE spaces (
  id          TEXT PRIMARY KEY,              -- 'torus:2'
  name        TEXT NOT NULL,                 -- '2-torus'
  kind        TEXT NOT NULL CHECK (kind IN ('finite', 'infinite')),
  dimension   INTEGER CHECK (dimension IS NULL OR dimension >= 0),
  CHECK (kind <> 'infinite' OR dimension IS NULL)
);

-- ---------------------------------------------------------------- groups

-- One row per degree of one invariant of one space under one theory.
-- `variant` is explicit: H_n(X) and H^n(X) are different data, not one datum at
-- two signs.
--
-- Homology is stored UNREDUCED ONLY. The source carries both reduced and
-- unreduced rows (every slot twice, differing only at degree 0), and reduced
-- homology is derivable: H~_k = H_k for k > 0, and H~_0 = ker(H_0 -> Z). The
-- loader keeps the unreduced row and discards the duplicate. Storing both
-- doubled the row count for no information.
CREATE TABLE groups (
  space_id         TEXT    NOT NULL REFERENCES spaces(id),
  theory_id        TEXT    NOT NULL REFERENCES theories(id),
  variant          TEXT    NOT NULL CHECK (variant IN ('homology', 'cohomology')),
  degree           INTEGER NOT NULL,
  encoding         TEXT    NOT NULL CHECK (encoding IN ('integral', 'field')),
  free_rank        INTEGER,
  dimension        INTEGER,
  knowledge_state  TEXT    NOT NULL
                     CHECK (knowledge_state IN ('exact', 'bounded', 'conjectural', 'unknown')),
  PRIMARY KEY (space_id, theory_id, variant, degree),
  -- An integral group must carry a rank and no dimension...
  CHECK (encoding <> 'integral' OR (free_rank IS NOT NULL AND dimension IS NULL)),
  -- ...and a field group must carry a dimension and no rank.
  CHECK (encoding <> 'field'    OR (dimension IS NOT NULL AND free_rank IS NULL)),
  CHECK (free_rank IS NULL OR free_rank >= 0),
  CHECK (dimension IS NULL OR dimension >= 0)
);

-- Torsion summands of an integral group. Rows because the count varies.
CREATE TABLE torsion (
  space_id     TEXT    NOT NULL,
  theory_id    TEXT    NOT NULL,
  variant      TEXT    NOT NULL,
  degree       INTEGER NOT NULL,
  position     INTEGER NOT NULL,             -- stable ordering for display
  order_value  INTEGER NOT NULL CHECK (order_value > 1),
  multiplicity INTEGER NOT NULL CHECK (multiplicity >= 1),
  PRIMARY KEY (space_id, theory_id, variant, degree, position),
  FOREIGN KEY (space_id, theory_id, variant, degree)
    REFERENCES groups(space_id, theory_id, variant, degree)
    ON DELETE CASCADE
);

-- ---------------------------------------------------------------- rings

-- Cohomology ring records. The algebra stays as JSON because nothing in v0.1
-- filters on product structure; at 1,374 rings a scan is microseconds, and the
-- parts can be exploded into rows later without losing anything.
CREATE TABLE rings (
  space_id                TEXT    NOT NULL REFERENCES spaces(id),
  theory_id               TEXT    NOT NULL REFERENCES theories(id),
  algebra                 TEXT    NOT NULL,   -- JSON: basis, generators, products, relations
  multiplication_complete INTEGER NOT NULL CHECK (multiplication_complete IN (0, 1)),
  omitted_products        TEXT    CHECK (omitted_products IN ('zero', 'unknown')),
  review_state            TEXT    NOT NULL
                            CHECK (review_state IN ('imported_unreviewed',
                                                    'human_review_pending',
                                                    'human_reviewed')),
  PRIMARY KEY (space_id, theory_id),
  CHECK (multiplication_complete = 0 OR omitted_products IS NOT NULL)
);

-- ---------------------------------------------------------------- coverage

-- What the rows can be trusted to say, per (space, theory, variant, aspect).
-- `aspect` lets a new kind of mathematical data arrive without altering this
-- table: add a value, add a table, done.
CREATE TABLE coverage (
  space_id        TEXT    NOT NULL REFERENCES spaces(id),
  theory_id       TEXT    NOT NULL REFERENCES theories(id),
  variant         TEXT    NOT NULL CHECK (variant IN ('homology', 'cohomology')),
  aspect          TEXT    NOT NULL
                    CHECK (aspect IN ('groups', 'ring', 'steenrod_module')),
  kind            TEXT    NOT NULL
                    CHECK (kind IN ('complete', 'window', 'vanishes_above',
                                    'periodic', 'unknown')),
  through_degree  INTEGER,
  vanishes_above  INTEGER,
  period          INTEGER,
  detail          TEXT,
  PRIMARY KEY (space_id, theory_id, variant, aspect),
  CHECK (aspect <> 'ring'            OR variant = 'cohomology'),
  CHECK (aspect <> 'steenrod_module' OR variant = 'cohomology'),
  CHECK (kind <> 'window'         OR through_degree IS NOT NULL),
  CHECK (kind <> 'vanishes_above' OR (through_degree IS NOT NULL AND vanishes_above IS NOT NULL)),
  CHECK (kind <> 'periodic'       OR (through_degree IS NOT NULL AND period IS NOT NULL)),
  CHECK (period IS NULL OR period > 0)
);

-- ---------------------------------------------------------------- provenance

CREATE TABLE citations (
  id          TEXT PRIMARY KEY,              -- 'hatcher-at'
  title       TEXT NOT NULL,
  authors     TEXT,                          -- JSON array
  year        INTEGER,
  url         TEXT,
  source_kind TEXT
);

-- One row per computation. This is the provenance unit: "who computed this
-- space, with what, under what convention".
CREATE TABLE computations (
  id               TEXT PRIMARY KEY,
  space_id         TEXT NOT NULL REFERENCES spaces(id),
  algorithm_id     TEXT,
  software         TEXT,
  software_version TEXT,
  citation_id      TEXT REFERENCES citations(id),
  detail           TEXT
);

-- Citations that attach to a space rather than to a computation.
CREATE TABLE space_citations (
  space_id    TEXT NOT NULL REFERENCES spaces(id),
  citation_id TEXT NOT NULL REFERENCES citations(id),
  role        TEXT NOT NULL DEFAULT 'model_and_homology',
  locator     TEXT,
  PRIMARY KEY (space_id, citation_id, role)
);

-- ---------------------------------------------------------------- indexes

CREATE INDEX groups_by_degree ON groups(theory_id, variant, degree);
CREATE INDEX groups_by_rank   ON groups(encoding, free_rank);
CREATE INDEX torsion_by_order ON torsion(order_value);
CREATE INDEX coverage_lookup  ON coverage(variant, aspect, kind);
CREATE INDEX computations_by_space ON computations(space_id);
