PRAGMA foreign_keys = ON;

-- Browse groups: corpus/D1 field names use "family"; these are browse groups.
CREATE TABLE families (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  position INTEGER NOT NULL UNIQUE CHECK (position >= 1),
  space_count INTEGER NOT NULL CHECK (space_count >= 0)
);

CREATE TABLE space_metadata (
  space_id TEXT PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name_tex TEXT,
  normalized_name TEXT NOT NULL,
  summary TEXT,
  family TEXT REFERENCES families(id),
  family_label TEXT,
  family_parameter INTEGER,
  topological_type TEXT,
  dimension INTEGER CHECK (dimension IS NULL OR dimension >= 0),
  catalogue_source TEXT NOT NULL,
  CHECK (family IS NULL OR family_label IS NOT NULL)
);
CREATE INDEX space_metadata_by_normalized_name ON space_metadata(normalized_name);
CREATE INDEX space_metadata_by_family ON space_metadata(family);

CREATE TABLE space_aliases (
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 1),
  alias TEXT NOT NULL,
  normalized_alias TEXT NOT NULL,
  PRIMARY KEY (space_id, position),
  UNIQUE (space_id, normalized_alias)
);
CREATE INDEX space_aliases_by_normalized ON space_aliases(normalized_alias);

CREATE TABLE space_tags (
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 1),
  tag TEXT NOT NULL,
  PRIMARY KEY (space_id, position),
  UNIQUE (space_id, tag)
);
CREATE INDEX space_tags_by_tag ON space_tags(tag);

-- Per-group derivation method from the corpus (e.g. uct, dual, derived_rule).
CREATE TABLE group_derivations (
  space_id TEXT NOT NULL,
  theory_id TEXT NOT NULL,
  variant TEXT NOT NULL CHECK (variant IN ('homology', 'cohomology')),
  degree INTEGER NOT NULL,
  derivation TEXT NOT NULL,
  PRIMARY KEY (space_id, theory_id, variant, degree),
  FOREIGN KEY (space_id, theory_id, variant, degree)
    REFERENCES groups(space_id, theory_id, variant, degree) ON DELETE CASCADE
);

-- The producer's per-slot ledger, absent from canonical D1.
CREATE TABLE steenrod_slots (
  space_id TEXT NOT NULL,
  theory_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('Sq', 'P', 'beta')),
  power INTEGER NOT NULL CHECK (power >= 0),
  source_degree INTEGER NOT NULL CHECK (source_degree >= 0),
  target_degree INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('computed', 'zero_by_degree')),
  reason TEXT,
  PRIMARY KEY (space_id, theory_id, op, power, source_degree),
  CHECK ((op = 'beta' AND power = 0) OR (op <> 'beta' AND power >= 1)),
  CHECK (target_degree > source_degree),
  FOREIGN KEY (space_id, theory_id)
    REFERENCES steenrod_modules(space_id, theory_id) ON DELETE CASCADE
);

-- Curated theorem metadata and applications, absent from canonical D1.
CREATE TABLE theorem_metadata (
  theorem_id TEXT PRIMARY KEY REFERENCES theorems(id) ON DELETE CASCADE,
  checked_by_us INTEGER NOT NULL CHECK (checked_by_us IN (0, 1)),
  scope TEXT,
  corollary TEXT
);

CREATE TABLE theorem_applications (
  theorem_id TEXT NOT NULL REFERENCES theorems(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  relation TEXT NOT NULL CHECK (relation IN ('governing', 'supporting', 'derived_rule')),
  PRIMARY KEY (theorem_id, space_id, relation)
);
CREATE INDEX theorem_applications_by_space ON theorem_applications(space_id);

-- Homotopy provenance/source/route blocks, absent from canonical D1.
CREATE TABLE homotopy_evidence (
  space_id TEXT PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
  provenance TEXT CHECK (provenance IS NULL OR json_valid(provenance)),
  source TEXT CHECK (source IS NULL OR json_valid(source)),
  route TEXT CHECK (route IS NULL OR json_valid(route))
);

-- The record-check registry and counts from the import gate.
CREATE TABLE trust_checks (
  check_name TEXT PRIMARY KEY,
  group_name TEXT NOT NULL,
  description TEXT NOT NULL,
  scope_note TEXT NOT NULL,
  limits_note TEXT NOT NULL,
  instances_passed INTEGER NOT NULL CHECK (instances_passed >= 0),
  instances_failed INTEGER NOT NULL CHECK (instances_failed >= 0),
  instances_skipped INTEGER NOT NULL CHECK (instances_skipped >= 0)
);

-- Read-budget index for the shipped homotopy condition.
CREATE INDEX homotopy_degrees_by_space_degree ON homotopy_degrees(space_id, degree);
