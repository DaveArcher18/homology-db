-- Homology DB v0.2 schema.
-- Target: Cloudflare D1 (SQLite).
--
-- v0.2 adds the homotopy tables; every v0.1 table and view is unchanged.
-- Rationale: docs/adr/0008-v0.1-relational-schema.md and the homotopy plan at
-- docs/architecture/homotopy-v1.1-schema-plan.md.
--
-- Design rules encoded here:
--   * degrees are rows, never columns (D1 allows 100 columns per table);
--   * a coefficient system is a theory, and every group is qualified by it;
--   * an integral group and a field group are discriminated, never inferred;
--   * a missing row is never zero - coverage says what the rows can be trusted to say;
--   * provenance attaches to a computation, not to each group;
--   * the chosen classes are rows, because every coordinate vector names one;
--   * a Steenrod image is a row per class, and a zero image still has a row;
--   * the store records which corpus it holds, so drift is detectable, not silent;
--   * a homotopy status is never a group: not computed, over budget and not
--     finitely generated have no group columns, and a theorem-zero carries one.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------- meta

-- What the canonical store is holding, in one row per fact. The database has no
-- other way to say which corpus it was built from, so a D1 load and a `corpus/`
-- checkout could drift apart with nothing to compare. `corpus_sha256` is the
-- identity of the import source; `schema_version`, `loaded_at` and `spaces` say
-- which build of it this store carries and how much of it arrived.
--
-- A value is NOT NULL because an empty string is not a claim: a key that is
-- present always says something, and a key that is absent is absent.
CREATE TABLE meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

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

-- A row is a HOMOTOPY TYPE, not a particular presentation of one. Two
-- presentations of the same type are one row; models and triangulations are not
-- stored. Every invariant in this schema (homology, cohomology, cup products,
-- Steenrod operations) is homotopy invariant, which is why the type is the right
-- unit.
--
-- No dimension column: the dimension of a CW model is not a homotopy invariant,
-- so it cannot be a property of the type. "Nothing above degree n" is a coverage
-- claim, not a subject property.
CREATE TABLE spaces (
  id    TEXT PRIMARY KEY,                    -- 'torus:2'
  name  TEXT NOT NULL,                       -- '2-torus'
  -- finite   = homotopy equivalent to a finite CW complex
  -- infinite = not; RP^inf, CP^inf, Eilenberg-MacLane spaces
  kind  TEXT NOT NULL CHECK (kind IN ('finite', 'infinite'))
);

-- ---------------------------------------------------------------- groups

-- One row per degree of one invariant of one space under one theory.
--
-- `variant` is explicit: H_n(X) and H^n(X) are different data, not one datum at
-- two signs.
--
-- `rank` covers both cases. Over a field, rank IS the dimension (F_2^3 has rank 3).
-- Over Z, rank is the free rank (Z^2 + Z/4 has rank 2, plus one torsion row).
-- The theory says which ring we are over, so no encoding column is needed.
--
-- Homology is stored UNREDUCED ONLY. Reduced homology is derivable
-- (H~_k = H_k for k > 0, H~_0 = ker(H_0 -> Z)), and the source duplicates every
-- slot; the loader keeps one row and discards the other.
CREATE TABLE groups (
  space_id   TEXT    NOT NULL REFERENCES spaces(id),
  theory_id  TEXT    NOT NULL REFERENCES theories(id),
  variant    TEXT    NOT NULL CHECK (variant IN ('homology', 'cohomology')),
  degree     INTEGER NOT NULL,
  rank       INTEGER NOT NULL CHECK (rank >= 0),
  -- The lcm of this group's torsion orders, or 0 when it has none. "Has an
  -- element of order n" is exactly "n divides the exponent", which a per-summand
  -- divisibility test gets wrong for composite n.
  exponent   INTEGER NOT NULL DEFAULT 0 CHECK (exponent >= 0),
  -- The invariant factors, ascending and comma-joined: '2,4'. Empty when there is
  -- none. Exact group matching is one equality against this.
  torsion_key TEXT   NOT NULL DEFAULT '',
  PRIMARY KEY (space_id, theory_id, variant, degree)
);

-- Torsion summands of an integral group. Rows because the count varies.
CREATE TABLE group_torsion (
  space_id     TEXT    NOT NULL,
  theory_id    TEXT    NOT NULL,
  variant      TEXT    NOT NULL,
  degree       INTEGER NOT NULL,
  position     INTEGER NOT NULL,             -- ordinal of this summand
  order_value  INTEGER NOT NULL CHECK (order_value > 1),
  PRIMARY KEY (space_id, theory_id, variant, degree, position),
  FOREIGN KEY (space_id, theory_id, variant, degree)
    REFERENCES groups(space_id, theory_id, variant, degree)
    ON DELETE CASCADE
);

-- The reading shape: one row per group, torsion rendered as an ordered list.
-- Use this for display and export; use `groups` + `group_torsion` for queries.
CREATE VIEW group_values AS
SELECT
  g.space_id,
  g.theory_id,
  g.variant,
  g.degree,
  g.rank,
  g.exponent,
  g.torsion_key,
  COALESCE((
    SELECT group_concat(order_value, ',')
    FROM (SELECT order_value
          FROM group_torsion t
          WHERE t.space_id = g.space_id
            AND t.theory_id = g.theory_id
            AND t.variant = g.variant
            AND t.degree = g.degree
          ORDER BY t.position)
  ), '') AS torsion_orders
FROM groups g;

-- ---------------------------------------------------------------- rings

-- Cohomology ring records. The chosen classes moved to cohomology_generators (below);
-- the algebra holds generators, products and relations, by class position.
-- Products stay inside this JSON for now because no v0.1 query filters on them;
-- the row-per-product form is priced in #36 and would arrive with it.
CREATE TABLE rings (
  space_id                TEXT    NOT NULL REFERENCES spaces(id),
  theory_id               TEXT    NOT NULL REFERENCES theories(id),
  algebra                 TEXT    NOT NULL,   -- JSON: generators, products, relations, unit
  multiplication_complete INTEGER NOT NULL CHECK (multiplication_complete IN (0, 1)),
  omitted_products        TEXT    CHECK (omitted_products IN ('zero', 'unknown')),
  review_state            TEXT    NOT NULL
                            CHECK (review_state IN ('imported_unreviewed',
                                                    'human_review_pending',
                                                    'human_reviewed')),
  PRIMARY KEY (space_id, theory_id),
  -- "omitted means zero" only when the record is complete AND says so.
  CHECK (
    (multiplication_complete = 1 AND omitted_products = 'zero') OR
    (multiplication_complete = 0 AND (omitted_products IS NULL OR omitted_products = 'unknown'))
  )
);

-- ---------------------------------------------------------------- generators

-- The chosen homogeneous classes of H^*(space; theory), one row per class. They
-- are a table because every Steenrod coordinate and every ring structure constant
-- is written in them, so a coordinate vector is meaningless without them.
--
-- Over a field these are a basis. Over Z they are a generating set and may include
-- torsion classes: RP^2 has a class in degree 2 whose group is Z/2, of rank 0.
-- Position is 1-based, in the producer's canonical order.
--
-- One set per (space, theory): the ring record is the header and defines it.
CREATE TABLE cohomology_generators (
  space_id  TEXT    NOT NULL,
  theory_id TEXT    NOT NULL,
  degree    INTEGER NOT NULL CHECK (degree >= 0),
  position  INTEGER NOT NULL CHECK (position >= 1),
  label     TEXT    NOT NULL,               -- '1', 'x', 'x^2'
  PRIMARY KEY (space_id, theory_id, degree, position),
  UNIQUE (space_id, theory_id, degree, label),
  FOREIGN KEY (space_id, theory_id) REFERENCES rings(space_id, theory_id)
    ON DELETE CASCADE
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

-- ---------------------------------------------------------------- steenrod

-- One module per (space, theory). The row exists even when nothing was computed:
-- a stub is a state, not an absence.
--
-- The completeness claim is NOT here. It is the coverage row with
-- aspect = 'steenrod_module', using the same vocabulary as groups ('complete' or
-- 'vanishes_above' with through_degree). What makes that claim checkable is
-- slot_rule: the enumeration the importer reconciled the producer's ledger
-- against. The per-slot states of that ledger are derived, not stored, because
-- zero-by-degree is the instability theorem (k > n) and "not computed" is a stub.
CREATE TABLE steenrod_modules (
  space_id       TEXT NOT NULL REFERENCES spaces(id),
  theory_id      TEXT NOT NULL REFERENCES theories(id),
  computation_id TEXT REFERENCES computations(id),
  slot_rule      TEXT NOT NULL,             -- 'steenrod-slots/1'
  generators_sha256   TEXT,                      -- null for a stub: no classes yet
  review_state   TEXT NOT NULL
                   CHECK (review_state IN ('imported_unreviewed',
                                           'human_review_pending',
                                           'human_reviewed')),
  PRIMARY KEY (space_id, theory_id)
);

-- One row per (operation, power, source class) that was computed. In the shipped
-- corpus that is about 8,400 rows.
--
-- terms is a JSON array of [target_position, coefficient] pairs in the basis at
-- target_degree; '[]' means the image is zero. The row still exists when the
-- image is zero, because "computed and zero" must stay distinguishable from
-- "not computed" - and "not computed" is only ever a stub, which coverage names.
--
-- target_degree is one value, not one per term: a linear map sends a homogeneous
-- class to a homogeneous class. It is a column so that "which spaces have an
-- operation landing in degree m" is a filter rather than a parse.
--
-- Implicitly variant = 'cohomology'; coverage already forces that.
CREATE TABLE steenrod_actions (
  space_id        TEXT    NOT NULL,
  theory_id       TEXT    NOT NULL,
  op              TEXT    NOT NULL CHECK (op IN ('Sq', 'P', 'beta')),
  power           INTEGER NOT NULL CHECK (power >= 0),
  source_degree   INTEGER NOT NULL CHECK (source_degree >= 0),
  source_position INTEGER NOT NULL CHECK (source_position >= 1),
  target_degree   INTEGER NOT NULL,
  terms           TEXT    NOT NULL
                    CHECK (json_valid(terms) AND json_type(terms) = 'array'),
  PRIMARY KEY (space_id, theory_id, op, power, source_degree, source_position),
  -- beta has no power; every other operation has a positive one.
  CHECK ((op = 'beta' AND power = 0) OR (op <> 'beta' AND power >= 1)),
  -- Every operation raises degree.
  CHECK (target_degree > source_degree),
  FOREIGN KEY (space_id, theory_id)
    REFERENCES steenrod_modules(space_id, theory_id) ON DELETE CASCADE,
  FOREIGN KEY (space_id, theory_id, source_degree, source_position)
    REFERENCES cohomology_generators(space_id, theory_id, degree, position)
);

-- Wu classes v_k and Stiefel-Whitney classes w_k, both in degree k. They are
-- elements of the ring, not operations, so they hang off the ring record; the
-- producer emits them only alongside a mod-2 module on a closed manifold.
CREATE TABLE characteristic_classes (
  space_id  TEXT    NOT NULL,
  theory_id TEXT    NOT NULL,
  kind      TEXT    NOT NULL CHECK (kind IN ('wu', 'stiefel_whitney')),
  degree    INTEGER NOT NULL CHECK (degree >= 0),
  terms     TEXT    NOT NULL
              CHECK (json_valid(terms) AND json_type(terms) = 'array'),
  PRIMARY KEY (space_id, theory_id, kind, degree),
  FOREIGN KEY (space_id, theory_id) REFERENCES rings(space_id, theory_id)
    ON DELETE CASCADE
);

-- What produced a run: the input, the code, the tools. Kept out of computations
-- so that table stays narrow; only the fields worth filtering on are columns.
CREATE TABLE computation_provenance (
  computation_id TEXT PRIMARY KEY REFERENCES computations(id) ON DELETE CASCADE,
  input_sha256   TEXT,
  git_commit     TEXT,
  git_dirty      INTEGER CHECK (git_dirty IN (0, 1)),
  run_date       TEXT,
  tool_versions  TEXT CHECK (tool_versions IS NULL OR json_valid(tool_versions))
);

-- Every coordinate in terms must name a class that exists. A vector's positions
-- live inside JSON, so a foreign key cannot see them; this view is the check
-- instead. Empty means no dangling coordinate. The importer runs it before
-- commit and the test suite runs it after.
CREATE VIEW steenrod_dangling_coordinates AS
SELECT a.space_id, a.theory_id, a.op, a.power,
       a.source_degree, a.source_position, a.target_degree,
       json_extract(j.value, '$[0]') AS target_position
  FROM steenrod_actions AS a, json_each(a.terms) AS j
 WHERE NOT EXISTS (
   SELECT 1 FROM cohomology_generators AS b
    WHERE b.space_id  = a.space_id
      AND b.theory_id = a.theory_id
      AND b.degree    = a.target_degree
      AND b.position  = json_extract(j.value, '$[0]')
 );

-- Ring products carry the same exposure, one level further in. `rings.algebra`
-- stores products as [[a_degree, a_index, b_degree, b_index, coefficients], ...],
-- and a coefficient position names a class in degree a_degree + b_degree. A
-- foreign key cannot see inside that JSON any more than it can see inside
-- `terms`, so this view is the check, exactly as for Steenrod coordinates.
-- Positions are 1-based, the convention of `cohomology_generators.position` and
-- of `terms_from_coefficients`. A zero coefficient names no class and is skipped:
-- "omitted means zero" is a claim about the product, not a dangling reference.
-- `product_shape` is deliberately not consulted: it is documentation, and a check
-- that read its own documentation could be fooled along with it.
CREATE VIEW ring_dangling_products AS
SELECT r.space_id,
       r.theory_id,
       json_extract(p.value, '$[0]') AS a_degree,
       json_extract(p.value, '$[1]') AS a_index,
       json_extract(p.value, '$[2]') AS b_degree,
       json_extract(p.value, '$[3]') AS b_index,
       json_extract(p.value, '$[0]') + json_extract(p.value, '$[2]') AS target_degree,
       c.key + 1 AS target_position
  FROM rings AS r,
       json_each(json_extract(r.algebra, '$.products')) AS p,
       json_each(json_extract(p.value, '$[4]')) AS c
 WHERE CAST(c.value AS TEXT) NOT IN ('0', '-0', '')
   AND NOT EXISTS (
     SELECT 1 FROM cohomology_generators AS g
      WHERE g.space_id  = r.space_id
        AND g.theory_id = r.theory_id
        AND g.degree    = json_extract(p.value, '$[0]') + json_extract(p.value, '$[2]')
        AND g.position  = c.key + 1
   );

-- ---------------------------------------------------------------- indexes

CREATE INDEX groups_by_degree ON groups(theory_id, variant, degree);
CREATE INDEX groups_by_rank   ON groups(rank);
CREATE INDEX torsion_by_order ON group_torsion(order_value);
CREATE INDEX coverage_lookup  ON coverage(variant, aspect, kind);
CREATE INDEX computations_by_space ON computations(space_id);
CREATE INDEX generators_by_degree ON cohomology_generators(theory_id, degree);
CREATE INDEX steenrod_by_slot ON steenrod_actions(op, power, source_degree);
CREATE INDEX steenrod_by_target ON steenrod_actions(target_degree);

-- ================================================================ homotopy
-- v0.2: one record per space the producer supplies homotopy data for.

CREATE TABLE theorems (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, statement TEXT NOT NULL,
  citation TEXT, citation_id TEXT REFERENCES citations(id), locator TEXT
);

CREATE TABLE homotopy_records (
  space_id TEXT PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
  schema_version TEXT NOT NULL, degree_min INTEGER NOT NULL CHECK (degree_min >= 1),
  degree_max INTEGER NOT NULL CHECK (degree_max >= degree_min),
  route_kind TEXT NOT NULL, route_name TEXT, theorem_id TEXT REFERENCES theorems(id),
  computation_id TEXT REFERENCES computations(id)
);

CREATE TABLE homotopy_components (
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  component_index INTEGER NOT NULL CHECK (component_index >= 1),
  PRIMARY KEY (space_id, component_index)
);

-- Canonical groups: abelian, a named presentation, or an ordered free product.
CREATE TABLE homotopy_groups (
  id TEXT PRIMARY KEY, name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('abelian','presentation','free_product')),
  free_rank INTEGER,
  torsion TEXT CHECK (torsion IS NULL OR (json_valid(torsion) AND json_type(torsion)='array')),
  generators TEXT CHECK (generators IS NULL OR json_valid(generators)),
  relations TEXT CHECK (relations IS NULL OR json_valid(relations)),
  factors TEXT CHECK (factors IS NULL OR json_valid(factors)),
  citation TEXT, citation_id TEXT REFERENCES citations(id), locator TEXT, note TEXT,
  CHECK ((kind='abelian' AND free_rank IS NOT NULL AND torsion IS NOT NULL
          AND generators IS NULL AND factors IS NULL)
      OR (kind='presentation' AND generators IS NOT NULL AND free_rank IS NULL
          AND torsion IS NULL AND factors IS NULL)
      OR (kind='free_product' AND factors IS NOT NULL AND free_rank IS NULL
          AND torsion IS NULL AND generators IS NULL))
);

-- Status decides which value columns exist. The CHECK is the anti-collapse rule.
CREATE TABLE homotopy_degrees (
  space_id TEXT NOT NULL, component_index INTEGER NOT NULL,
  degree INTEGER NOT NULL CHECK (degree >= 1),
  status TEXT NOT NULL CHECK (status IN ('computed','known_by_theorem',
    'vanishing_by_theorem','not_finitely_generated','over_budget','not_computed')),
  free_rank INTEGER,
  torsion TEXT CHECK (torsion IS NULL OR (json_valid(torsion) AND json_type(torsion)='array')),
  group_id TEXT REFERENCES homotopy_groups(id), reason TEXT,
  cost TEXT CHECK (cost IS NULL OR json_valid(cost)), limit_reason TEXT,
  detail TEXT CHECK (detail IS NULL OR json_valid(detail)),
  PRIMARY KEY (space_id, component_index, degree),
  FOREIGN KEY (space_id, component_index)
    REFERENCES homotopy_components(space_id, component_index) ON DELETE CASCADE,
  CHECK ((status IN ('computed','known_by_theorem','vanishing_by_theorem') AND (
            (group_id IS NOT NULL AND free_rank IS NULL AND torsion IS NULL)
         OR (group_id IS NULL AND free_rank IS NOT NULL AND torsion IS NOT NULL)))
      OR (status IN ('not_finitely_generated','over_budget','not_computed')
          AND free_rank IS NULL AND torsion IS NULL AND group_id IS NULL))
);

-- A carried value names its source.
CREATE TABLE homotopy_degree_sources (
  space_id TEXT NOT NULL, component_index INTEGER NOT NULL, degree INTEGER NOT NULL,
  source_space_id TEXT NOT NULL REFERENCES spaces(id),
  source_component_index INTEGER NOT NULL, source_degree INTEGER NOT NULL,
  degree_shift INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (space_id, component_index, degree, source_space_id,
               source_component_index, source_degree),
  FOREIGN KEY (space_id, component_index, degree)
    REFERENCES homotopy_degrees(space_id, component_index, degree) ON DELETE CASCADE
);

-- Theorem statements about a range; to_degree NULL means all above from_degree.
CREATE TABLE homotopy_claims (
  space_id TEXT NOT NULL, component_index INTEGER NOT NULL,
  theorem_id TEXT NOT NULL REFERENCES theorems(id),
  claim TEXT NOT NULL CHECK (claim IN ('zero','not_finitely_generated','isomorphic_to')),
  from_degree INTEGER NOT NULL CHECK (from_degree >= 1),
  to_degree INTEGER CHECK (to_degree IS NULL OR to_degree >= from_degree),
  detail TEXT CHECK (detail IS NULL OR json_valid(detail)),
  PRIMARY KEY (space_id, component_index, theorem_id, claim, from_degree),
  FOREIGN KEY (space_id, component_index)
    REFERENCES homotopy_components(space_id, component_index) ON DELETE CASCADE
);

-- The pi1 gate: outcome and evidence, not a group. group_id is a transcription.
CREATE TABLE homotopy_pi1 (
  space_id TEXT NOT NULL, component_index INTEGER NOT NULL,
  outcome TEXT NOT NULL CHECK (outcome IN ('trivial','nontrivial','unknown')),
  abelianization_free_rank INTEGER,
  abelianization_torsion TEXT CHECK (abelianization_torsion IS NULL OR
    (json_valid(abelianization_torsion) AND json_type(abelianization_torsion)='array')),
  certificate_sha256 TEXT,
  certificate TEXT CHECK (certificate IS NULL OR json_valid(certificate)),
  group_id TEXT REFERENCES homotopy_groups(id),
  PRIMARY KEY (space_id, component_index),
  FOREIGN KEY (space_id, component_index)
    REFERENCES homotopy_components(space_id, component_index) ON DELETE CASCADE
);

CREATE TABLE homotopy_models (
  space_id TEXT PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
  r INTEGER NOT NULL, q INTEGER NOT NULL, facets_sha256 TEXT NOT NULL,
  model_degrees TEXT CHECK (model_degrees IS NULL OR json_valid(model_degrees))
);

CREATE INDEX homotopy_degrees_by_status ON homotopy_degrees(status, degree);
CREATE INDEX homotopy_degrees_by_group ON homotopy_degrees(group_id);
CREATE INDEX homotopy_claims_by_theorem ON homotopy_claims(theorem_id);
CREATE INDEX homotopy_pi1_by_group ON homotopy_pi1(group_id);
