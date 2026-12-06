# `homotopy-v1.1`: what it adds, and the schema/import plan

Status: plan, not applied. Studied `homotopy-v1.1` at
`5c0da405529399c25db0f7594f165a0d0774602c` (2026-12-06), the tip as cloned.
The atlas currently pins `4b3f8074ea03681627e048f43a5bcd3f6478ba51`; the branch
is five commits ahead of that pin. The upstream pin is a commit, not a moving
branch, and must stay a commit when this lands.

Uncertainties are marked `[uncertain]`. Nothing below changes the repository;
the SQL is a sketch.

## 1. What the branch contains

Release 1.1 is an additive data release. It adds 204
`records/<stem>.homotopy.json` files (2,788,773 bytes; schema
`cohomology-tables/homotopy-record/1`) holding `π_2 … π_16` for every catalogue
entry, one record per entry and one degree entry per component. Every record
gives each degree exactly one status — `computed`, `known_by_theorem`,
`vanishing_by_theorem`, `not_finitely_generated`, `over_budget` or
`not_computed` — and never makes a degree zero by default. The values come from
Teocalli.jl's Whitehead tower on the entry, from a cited carry-over theorem
(universal cover, fibration, product or model), from an aspherical/contractible
vanishing theorem, or from a statement that the group is not finitely generated;
Toda's table and Kenzo are checks only. Each record also carries the `π_1` gate's
outcome and certificate (28 trivial, 170 nontrivial, 198 matching certificates),
per-degree machine checks, the route theorem/citation, and the Teocalli run
provenance (commit `4e67d5a…`, Julia 1.12.7, package versions, budget, machine).

The branch adds no new mathematical subjects: the upstream catalogue is still
204 entries, and all 3,792 pre-existing JSON records are byte-identical. The only
existing file that changes is `records/MANIFEST.tsv`, by two added columns,
`homotopy_route` and `homotopy`. The atlas's 212 spaces are 198 upstream
computable entries plus 14 locally derived projective spaces; the six upstream
`heavy` entries have no ring or homology records and are not atlas spaces. Of
the 204 homotopy records, **198 map to atlas spaces**. The other six are
`heavy` stubs with 15 `not_computed` degrees each and no complex, `π_1` or
source; they correspond to spaces the atlas does not carry. The 14 derived
projective spaces have no homotopy record at all. There are no new spaces, no
new theories, no new cohomology operations, no Postnikov data, no rational
homotopy, no loop-space homology and no ring spectra in this branch.

### What changed, precisely

| item | change |
|---|---|
| `records/*.homotopy.json` | **new**, 204 files, 2,788,773 bytes |
| `records/MANIFEST.tsv` | two columns added: `homotopy_route`, `homotopy` |
| ring, homology, Steenrod records | **byte-identical** to the pinned checkout |
| `docs/HOMOTOPY.md` | new; authoritative description of the records |
| `data/homotopy/sphere-groups.json`, `kenzo-references.json` | new; checks only |
| `homotopy/`, `scripts/homotopy_*.jl` | new generator/reproduction code |
| `README.md`, `CITATION.cff`, `docs/PROVENANCE.md`, `docs/STEENROD.md` | updated prose/citation; not data |
| catalogue size | still 204 upstream entries; still 198 atlas-mapped upstream spaces |

### Counts

`all` is the 204 upstream records; `atlas` is the 198 that join to a corpus
space. The six `heavy` stubs are exactly the difference.

| quantity | all | atlas | note |
|---|---:|---:|---|
| homotopy records | 204 | 198 | six `heavy` stubs excluded |
| bytes | 2,788,773 | 2,776,771 | 12,002 bytes are the six stubs |
| components | 205 | 199 | `S^0` has two; every other record has one |
| degree rows | 3,075 | 2,985 | 15 degrees × components |
| groups present | 1,478 | 1,478 | `computed` + `known_by_theorem` + `vanishing_by_theorem` |
| torsion summands | 263 | 263 | one row per finite summand |
| direct carry sources | 596 | 596 | `sources[]` entries |
| ultimate origins | 239 | 239 | `origin[]` entries |
| degree checks | 312 | 312 | plus 136 entry-level `label` checks = 448 |
| `π_1` certificates | 198 | 198 | 429,057 bytes total; largest 20,461 |
| model records | 3 | 3 | `M(Z/3,1)`, `M(Z/4,1)`, `Matching(7)` |

Status counts:

| status | all | atlas | meaning |
|---|---:|---:|---|
| `computed` | 135 | 135 | Teocalli on this entry |
| `known_by_theorem` | 233 | 233 | carried from another record or a model |
| `vanishing_by_theorem` | 1,110 | 1,110 | group present and zero |
| `not_finitely_generated` | 810 | 810 | no group; a positive theorem |
| `over_budget` | 58 | 58 | no group; a run limit |
| `not_computed` | 729 | 639 | no group; not reached or no route |

Route counts for the 198 atlas records: 26 `computed`, 36 `carry`, 3 `model`,
73 `vanishing`, 54 `nfg`, 6 `not_computed`.

### Representative shapes

The six degree statuses, in one place:

```json
{"status": "computed", "group": {"free_rank": 1, "torsion": []}, "group_text": "Z",
 "method": "Whitehead tower, Teocalli.jl homotopy_groups ...", "stage": 1,
 "stage_homology": [{"free_rank": 0, "torsion": []},
                    {"free_rank": 1, "torsion": []}],
 "cost": {"seconds": 0.21, "cumulative_seconds": 0.46,
          "peak_rss_bytes": 810369024},
 "checks": {"hurewicz": {"result": "pass", "...": "..."}}}

{"status": "known_by_theorem", "group": {"free_rank": 1, "torsion": []},
 "sources": [{"source_degree": 3, "source_record": "S_3_1e95f725.homotopy.json",
              "source_status": "computed"}],
 "origin": [{"degree": 3, "record": "S_3_1e95f725.homotopy.json"}]}

{"status": "vanishing_by_theorem", "group": {"free_rank": 0, "torsion": []},
 "group_text": "0"}                         // T^2: a claimed zero

{"status": "not_finitely_generated"}         // (S^2xS^1)#2: not zero

{"status": "over_budget", "limit": "memory",
 "sources": [{"source_degree": 8, "source_record": "S_3_1e95f725.homotopy.json",
              "source_status": "over_budget"}],
 "reason": "carried over from π_8 of S^3, which is over_budget: ..."}

{"status": "not_computed", "reason": "not reached: degree 9 is over budget"}
```

The `π_1` block and the model route:

```json
"pi1": {"outcome": "trivial", "method": "...", "certificate_sha256": "...",
        "certificate": {"components": [{"abelianization": {"free_rank": 0,
                        "torsion": []}, "outcome": "trivial", "...": "..."}]},
        "stage1a_comparison": {"verdict": "match",
                               "stage1a_teocalli_commit": "95cd68e"}}

"route": {"kind": "model", "name": "universal cover ∨_2 S^2",
          "theorem": "π_1 = Z/3 ...", "citation": "Whitehead's theorem ...",
          "carry_over": {"degree_shift": 0, "degrees": [2, 16],
                         "sources": ["model"], "theorem": "...", "citation": "..."}},
"model": {"description": "∨_2 S^2: 2 copies of the boundary of the 3-simplex ...",
          "r": 2, "q": 3, "facets_sha256": "db5b628e...",
          "facets": [[0,1,2], [0,1,3], "..."]}      // upstream only
```

The three model records store model facets (8, 12 and 248 facets); their
`facets_sha256` all verify. These are facets of a synthetic wedge model, not the
input triangulation. `facets_text` is a one-line description, not facet data.
`group_text` and `summary.statuses` are derived display values; 30 zero degrees
on `S^0` omit `group_text`, which is not a data gap. Every one of the 198 atlas
records has a `complex.facets_sha256` equal to the space's upstream homology
complex hash; that should be a hard import check.

## 2. Why this is not a `groups` insert

The new data cannot go into `groups` as it stands:

- `groups` is keyed by `(space, theory, variant, degree)` and requires a
  `theory_id`; homotopy groups are not coefficients and have no theory.
  Inventing a `PI` theory would make homotopy show up as a coefficient choice in
  `/api/query` and in the UI's theory picker, which is a category error.
- `groups.rank` is `NOT NULL`. `not_finitely_generated`, `over_budget` and
  `not_computed` have no rank. Writing `0` would turn "not known" or "not
  finitely generated" into a mathematical zero, which is the project's first
  prohibition.
- `groups` has no component. `S^0` has two components and the upstream record
  is per component; collapsing them would lose information and invite a false
  product/zero reading.
- `groups` has no status. A per-space `computations` row would erase the fact
  that one degree was computed, the next carried by a theorem, the next is a
  zero theorem, and the next is `over_budget`.
- `coverage` is keyed by `(space, theory, variant, aspect)` and its `variant`
  is `homology`/`cohomology` only. Homotopy has no theory and no such variant;
  extending `coverage` with sentinel values would weaken its constraints for
  every existing row.

So homotopy gets its own family: a header per space, a component list, a
status-bearing degree table, torsion rows, carry-source rows, model rows, and a
separate coverage table. `spaces` remains the unit: every value is still a
homotopy invariant of the space.

`π_1` deserves a separate note. The record stores only a gate outcome and a
certificate (trivial/nontrivial), not the group. `H_1` is `π_1`'s
abelianization, so the existing homology row is a check on a connected entry's
`π_1`, not a substitute for it. The schema must not turn `H_1` into `π_1`, and
must not turn "nontrivial" into a group.

## 3. Schema diff (SQL sketch, not applied)

Append to a new `schema/v0.2.sql` that contains the whole v0.1 DDL unchanged plus
the objects below. Existing tables and columns are untouched.

```sql
-- ---------------------------------------------------------------- homotopy

-- One header per space. Route, π_1 gate and release provenance are properties
-- of the whole record; the groups are below, per component and degree.
CREATE TABLE homotopy_records (
  space_id              TEXT PRIMARY KEY REFERENCES spaces(id),
  record_schema         TEXT NOT NULL,       -- 'cohomology-tables/homotopy-record/1'
  degrees_from          INTEGER NOT NULL CHECK (degrees_from >= 0),
  degrees_to            INTEGER NOT NULL CHECK (degrees_to >= degrees_from),
  component_count       INTEGER NOT NULL CHECK (component_count >= 1),
  route_kind            TEXT NOT NULL CHECK (route_kind IN
                          ('computed', 'carry', 'model', 'vanishing',
                           'nfg', 'not_computed', 'heavy')),
  route_name            TEXT NOT NULL,
  -- theorem, citation text, reason, carry_over (sources, degree_shift,
  -- degrees, applies). Kept verbatim: the producer's provenance is load-bearing.
  route_detail          TEXT NOT NULL CHECK (json_valid(route_detail)),
  route_citation_id     TEXT REFERENCES citations(id),
  -- NULL only for a `heavy` stub, which has no π_1 gate.
  pi1_outcome           TEXT CHECK (pi1_outcome IS NULL OR pi1_outcome IN
                          ('trivial', 'nontrivial', 'unknown')),
  pi1_method            TEXT,
  pi1_certificate_sha256 TEXT,
  -- Optional: see "certificate storage" below. NULL means the corpus holds it.
  pi1_certificate       TEXT CHECK (pi1_certificate IS NULL
                                    OR json_valid(pi1_certificate)),
  pi1_stage1a_verdict   TEXT,
  complex_facets_sha256 TEXT,
  upstream_stem         TEXT NOT NULL,
  upstream_record_sha256 TEXT,
  computation_id        TEXT REFERENCES computations(id),
  review_state          TEXT NOT NULL
                          CHECK (review_state IN ('imported_unreviewed',
                                                  'human_review_pending',
                                                  'human_reviewed')),
  provenance            TEXT NOT NULL CHECK (json_valid(provenance)),
  CHECK (route_kind <> 'computed' OR computation_id IS NOT NULL),
  CHECK (route_kind <> 'model'    OR computation_id IS NOT NULL)
);

-- A space is a homotopy type, but a disconnected type has path components.
-- π_n is recorded per component; S^0 is the only two-component case here.
CREATE TABLE homotopy_components (
  space_id  TEXT NOT NULL REFERENCES homotopy_records(space_id) ON DELETE CASCADE,
  component INTEGER NOT NULL CHECK (component >= 1),
  PRIMARY KEY (space_id, component)
);

-- The coverage claim is per component. `window` means every degree in
-- [from_degree, through_degree] has a status row — not that every degree has a
-- group. `complete` means the route theorem covers all degrees from
-- `from_degree`; it is used only where the producer's theorem says so.
CREATE TABLE homotopy_coverage (
  space_id       TEXT NOT NULL,
  component      INTEGER NOT NULL,
  from_degree    INTEGER NOT NULL CHECK (from_degree >= 0),
  through_degree INTEGER,
  kind           TEXT NOT NULL CHECK (kind IN ('window', 'complete', 'unknown')),
  detail         TEXT,
  PRIMARY KEY (space_id, component),
  FOREIGN KEY (space_id, component)
    REFERENCES homotopy_components(space_id, component) ON DELETE CASCADE,
  CHECK (kind <> 'window'   OR through_degree IS NOT NULL),
  CHECK (kind <> 'complete' OR through_degree IS NULL),
  CHECK (through_degree IS NULL OR through_degree >= from_degree)
);

-- One row per component and degree. A group is present exactly for the three
-- statuses that state one; the other three keep rank/torsion NULL, never zero.
CREATE TABLE homotopy_groups (
  space_id      TEXT    NOT NULL,
  component     INTEGER NOT NULL,
  degree        INTEGER NOT NULL CHECK (degree >= 2),
  status        TEXT    NOT NULL CHECK (status IN
                    ('computed', 'known_by_theorem', 'vanishing_by_theorem',
                     'not_finitely_generated', 'over_budget', 'not_computed')),
  rank          INTEGER CHECK (rank IS NULL OR rank >= 0),
  exponent      INTEGER CHECK (exponent IS NULL OR exponent >= 0),
  torsion_key   TEXT,
  reason        TEXT,
  limit_kind    TEXT CHECK (limit_kind IN ('time', 'memory')),
  method        TEXT,
  stage         INTEGER CHECK (stage IS NULL OR stage >= 1),
  stage_homology TEXT CHECK (stage_homology IS NULL
                             OR (json_valid(stage_homology)
                                 AND json_type(stage_homology) = 'array')),
  cost          TEXT CHECK (cost IS NULL OR json_valid(cost)),
  -- The ultimate computed degrees a carried value comes from.
  origin        TEXT CHECK (origin IS NULL
                            OR (json_valid(origin) AND json_type(origin) = 'array')),
  -- The entry's own run at a degree where a carried value was preferred.
  own           TEXT CHECK (own IS NULL OR json_valid(own)),
  -- Per-degree machine checks. `pass` is not a human review.
  checks        TEXT CHECK (checks IS NULL OR json_valid(checks)),
  computation_id TEXT REFERENCES computations(id),
  PRIMARY KEY (space_id, component, degree),
  FOREIGN KEY (space_id, component)
    REFERENCES homotopy_components(space_id, component) ON DELETE CASCADE,
  CHECK (
    (status IN ('computed', 'known_by_theorem', 'vanishing_by_theorem')
       AND rank IS NOT NULL AND exponent IS NOT NULL AND torsion_key IS NOT NULL)
    OR
    (status IN ('not_finitely_generated', 'over_budget', 'not_computed')
       AND rank IS NULL AND exponent IS NULL AND torsion_key IS NULL)
  ),
  -- A vanishing theorem is a claimed zero, and only a vanishing theorem is.
  CHECK (status <> 'vanishing_by_theorem'
         OR (rank = 0 AND exponent = 0 AND torsion_key = '')),
  CHECK (status <> 'over_budget'   OR limit_kind IS NOT NULL),
  -- `not_computed` may carry its reason per degree, or the whole-entry route
  -- reason; both are preserved, so the column is nullable.
  CHECK (status <> 'known_by_theorem' OR origin IS NOT NULL),
  CHECK (computation_id IS NULL OR status = 'computed')
);

CREATE TABLE homotopy_group_torsion (
  space_id    TEXT    NOT NULL,
  component   INTEGER NOT NULL,
  degree      INTEGER NOT NULL,
  position    INTEGER NOT NULL CHECK (position >= 1),
  order_value INTEGER NOT NULL CHECK (order_value > 1),
  PRIMARY KEY (space_id, component, degree, position),
  FOREIGN KEY (space_id, component, degree)
    REFERENCES homotopy_groups(space_id, component, degree) ON DELETE CASCADE
);

-- Direct carry sources, one row per source reference. `source_space_id` is the
-- resolved atlas space; it is NULL only for the synthetic model route.
CREATE TABLE homotopy_degree_sources (
  space_id       TEXT    NOT NULL,
  component      INTEGER NOT NULL,
  degree         INTEGER NOT NULL,
  position       INTEGER NOT NULL CHECK (position >= 1),
  source_kind    TEXT    NOT NULL CHECK (source_kind IN ('record', 'model')),
  source_record  TEXT,
  source_space_id TEXT REFERENCES spaces(id),
  source_degree  INTEGER NOT NULL CHECK (source_degree >= 2),
  source_status  TEXT    NOT NULL CHECK (source_status IN
                    ('computed', 'known_by_theorem', 'vanishing_by_theorem',
                     'not_finitely_generated', 'over_budget', 'not_computed')),
  PRIMARY KEY (space_id, component, degree, position),
  FOREIGN KEY (space_id, component, degree)
    REFERENCES homotopy_groups(space_id, component, degree) ON DELETE CASCADE,
  CHECK ((source_kind = 'model'
          AND source_record = 'model' AND source_space_id IS NULL)
      OR (source_kind = 'record'
          AND source_record IS NOT NULL AND source_space_id IS NOT NULL))
);

-- The three model-route records. Facets are deliberately NOT stored: v0.1
-- stores no presentations. The hash, r, q and the model's own run are enough
-- provenance; the facets remain in the upstream record.
CREATE TABLE homotopy_models (
  space_id        TEXT PRIMARY KEY REFERENCES homotopy_records(space_id)
                       ON DELETE CASCADE,
  description     TEXT NOT NULL,
  r               INTEGER NOT NULL CHECK (r >= 0),
  q               INTEGER NOT NULL CHECK (q > 0),
  facets_sha256   TEXT NOT NULL,
  model_degrees   TEXT NOT NULL CHECK (json_valid(model_degrees)),
  run             TEXT CHECK (run IS NULL OR json_valid(run))
);

-- Reading shape. A NULL group stays NULL; it is never rendered as '0'.
CREATE VIEW homotopy_group_values AS
SELECT
  g.space_id,
  g.component,
  g.degree,
  g.status,
  g.rank,
  g.exponent,
  g.torsion_key,
  CASE WHEN g.rank IS NULL THEN NULL ELSE COALESCE((
    SELECT group_concat(order_value, ',')
    FROM (SELECT order_value
          FROM homotopy_group_torsion t
          WHERE t.space_id = g.space_id
            AND t.component = g.component
            AND t.degree = g.degree
          ORDER BY t.position)
  ), '') END AS torsion_orders,
  g.reason,
  g.limit_kind
FROM homotopy_groups g;

CREATE INDEX homotopy_by_degree    ON homotopy_groups(status, degree);
CREATE INDEX homotopy_by_rank      ON homotopy_groups(rank);
CREATE INDEX homotopy_torsion_by_order ON homotopy_group_torsion(order_value);
CREATE INDEX homotopy_sources_by_space ON homotopy_degree_sources(source_space_id);
CREATE INDEX homotopy_records_by_route ON homotopy_records(route_kind);
CREATE INDEX homotopy_coverage_by_kind ON homotopy_coverage(kind);
```

### Provenance this schema must carry

The existing `computations`/`computation_provenance` pair is reused for the
runs that produced values, but it is not enough on its own:

- **Computed entry.** One `computations` row per entry: `software =
  'Teocalli.jl'`, `software_version = '0.1.0'`,
  `algorithm_id = 'whitehead-tower/teocalli-0.1.0'`, `detail` = route name.
  `computation_provenance.input_sha256 = complex.facets_sha256`;
  `git_commit = 4e67d5a0…` (Teocalli's pin); `tool_versions` JSON carries Julia,
  Teocalli/AbstractAlgebra/Nemo/FLINT/JSON3 versions, threads, GC threads,
  machine, heap/RSS/time budget and model. The upstream corpus commit belongs in
  `meta`/the corpus manifest, not in the Teocalli `git_commit` slot.
- **Carried degree.** No computation row for the carrying space. Its
  `homotopy_degree_sources` rows name the source record, source degree and
  source status; `origin` names the ultimate computed degrees. The route's
  theorem/citation is in `route_detail` and `route_citation_id`.
- **Vanishing / not finitely generated.** No computation row. The assertion is
  the route theorem; the citation is the provenance. A vanishing group is stored
  as rank 0; an nfg degree has no group.
- **Model route.** A computation row for the model run, with
  `input_sha256 = model.facets_sha256`; the entry's carried degrees point at
  `source_kind = 'model'`. The model's facets are not stored; the hash, `r`,
  `q`, model degrees and run provenance are.
- **`over_budget` / `not_computed`.** A run may exist, but it produced no group;
  it must not be represented as a computation that produced values. Keep the
  reason, `limit_kind`, and the run provenance; leave the group columns NULL.
- **`π_1`.** Store `outcome` (trivial/nontrivial/unknown), method, certificate
  hash (and, optionally, the certificate) and the `stage1a` verdict. Do not store
  a `π_1` group. `H_1` remains the abelianization check.
- **Checks.** Store `checks` per degree and `label` checks at the entry level;
  preserve `kenzo_corrected: hurewicz_last_stage` where present. They are
  machine checks, not `review_state`. Import `review_state =
  'imported_unreviewed'` for every homotopy record.

`route_detail` is JSON because the theorem/citation text is per route and the
carry shape varies (`sources`, `degree_shift`, `applies`). If structured
route citations become a product requirement, split them into a
`homotopy_route_citations` join; do not pretend the upstream citation string is
a single citation.

### Coverage vocabulary

`homotopy_groups.status` is a per-assertion knowledge state, not a coverage
kind. `homotopy_coverage` is the range claim:

- `window`: every degree in `[from_degree, through_degree]` has a status row;
  groups exist only for the three group-bearing statuses. This is the safe
  default for every record (2–16).
- `complete`: the route theorem covers every degree from `from_degree` upward.
  Candidate for `vanishing` (aspherical/contractible) and `nfg` routes, whose
  summaries say “for `n ≥ 2`”.
- `unknown`: no status rows.

The all-degree reading is `[uncertain]`: the record's `degrees` field is
`[2,16]`, while the route theorem and `summary.manifest` say “for `n ≥ 2`”. I
would import the 15 rows and a `window` 2–16 by default, and only write
`complete` after Gabriel confirms that the theorem, not a display shorthand, is
the claim. If confirmed, `vanishing` and `nfg` spaces get a `complete` claim from
degree 2; `computed`, `carry`, `model`, `not_computed` and `over_budget` stay
`window` 2–16.

## 4. Import plan

### Projection (`scripts/project_cohomology_tables.py`)

1. Read `records/*.homotopy.json` alongside the ring/homology/Steenrod records;
   index by `record["space"]`. The two `MANIFEST.tsv` summary columns are not
   read; the JSON record is authoritative and the manifest is a cross-check.
2. Join by the same label used for ring/homology. Verify
   `complex.facets_sha256` equals the space's `upstream.complex.facets_sha256`
   (all 198 do). A mismatch is a hard failure, not a fallback.
3. Attach a `homotopy` block to the space document. Suggested shape:

   ```json
   "homotopy": {
     "schema": "cohomology-tables/homotopy-record/1",
     "degrees": [2, 16],
     "route": { "...": "..." },
     "pi1": { "...": "..." },
     "components": [ { "index": 1, "degrees": { "2": { "...": "..." } } } ],
     "model": { "r": 2, "q": 3, "facets_sha256": "...", "model_degrees": {} },
     "checks": { "label": [] },
     "provenance": { "...": "..." },
     "computation": {
       "engine": "Teocalli.jl", "algorithm_id": "whitehead-tower/teocalli-0.1.0",
       "version": "0.1.0", "git_commit": "4e67d5a...", "git_dirty": null,
       "date": "...", "citation": "teocalli-kenzo", "tools": { "...": "..." }
     }
   }
   ```

   The `computation` block mirrors the per-computation provenance now carried
   by `theories[*].computation` and `steenrod[*].computation`; the homotopy
   loader should read it rather than re-deriving a `computations` row.

   Drop `group_text`, `summary.statuses` and `summary.manifest` (derived);
   drop `model.facets` and `model.facets_text` (presentations; keep the hash).
   Keep `π_1.certificate` in the corpus; decide separately whether D1 needs the
   full certificate or only its hash (see risks).
4. Do **not** attach a `homotopy` block to a derived projective space, and do
   not synthesize one. Absence is the claim “not supplied”.
5. In the manifest:
   - move `source.commit` to the pinned `homotopy-v1.1` commit and record the
     branch name for readability;
   - add `source.homotopy = {commit, schema, records: 204, projected: 198}`;
   - add `counts.homotopy_records = 198`, `counts.homotopy_degrees = 2985`,
     `counts.homotopy_groups = 1478` (and status counts if useful);
   - add `unmatched_homotopy`: the six `heavy` labels/stems with the reason
     “heavy: no ring/homology record, no atlas space”. Do not silently drop
     them;
   - add `shapes.homotopy` documenting the block.
6. Bump the corpus space/manifest schema to `homology-db.corpus-space/2` and
   `homology-db.corpus-manifest/2`. The change is additive, but the corpus
   identity (`corpus_sha256`) changes because every space file grows a block.

### Import (`scripts/import_v01.py` → `scripts/import_v02.py`)

Keep `import_v01.py` as the v0.1 loader. Add a v0.2 loader (or a `--schema`
switch) that executes `schema/v0.2.sql`, reuses the existing space loader, and
adds `load_homotopy`. Before insert, validate:

- schema string, `degrees` range, components contiguous from 1, each component
  with exactly every degree in the range; no duplicate `(component, degree)`;
- status/group invariant: group present iff status is one of the three; a
  vanishing group is exactly rank 0; an nfg/over_budget/not_computed row has
  NULL rank and torsion; `over_budget` has a `limit`; `not_computed` has a
  reason either on the degree or on the whole-entry route (the four HMT records
  and the two 4-manifolds state it only on the route);
- `known_by_theorem` has at least one source; each source record resolves to an
  imported space (or `model`); `source_degree = degree + carry_degree_shift`
  (shifts in this release are `0` and `-1`); the source status is one of the six;
- `origin` and `sources` records/degrees exist; source references are not
  dangling;
- every `checks` result is `pass`; a `fail` blocks the import; preserve
  `kenzo_corrected`;
- `π_1`: certificate hash matches the certificate; `stage1a.verdict = match`;
  `outcome` is consistent with the route (computed needs trivial; carry/model/
  nfg/not_computed need nontrivial; vanishing may be either, because the point
  and `S^0` are contractible);
- model route: `facets_sha256` verifies against the upstream facets before the
  facets are dropped; `r`/`q` and model degrees are present;
- `label` checks pass; `H_1`/`H_2` match what the topological type implies.

The importer must not compare a carried group to each source group: a carried
value can be a product/sum of several sources or can use `degree_shift = -1`
(e.g. `HP^2` from `π_{k-1}(S^3)`). Validate the source references and the
declared check, not a guessed equality.

Add `scripts/checks_v02.py` for the SQL-level checks (group/status invariant,
dangling sources, component coverage, review state). Add a v0.2 verify script
(or a schema-version switch) because `verify_v01.py` currently hard-codes
`SCHEMA_VERSION = "0.1"` and will correctly report a v0.2 database as a
mismatch until updated.

### D1 plan and estimates

Rows below are the 198 atlas-mapped records; the six heavy stubs are excluded.
The row count is small; the write estimate uses one write plus one per secondary
index, as `docs/architecture/d1-write-budget.md` does.

| table | rows | secondary indexes | writes |
|---|---:|---:|---:|
| `homotopy_records` | 198 | 1 | 396 |
| `homotopy_components` | 199 | 0 | 199 |
| `homotopy_groups` | 2,985 | 2 | 8,955 |
| `homotopy_group_torsion` | 263 | 1 | 526 |
| `homotopy_degree_sources` | 596 | 1 | 1,192 |
| `homotopy_coverage` | 199 | 1 | 398 |
| `homotopy_models` | 3 | 0 | 3 |
| `computations` (new) | 29 | 1 | 58 |
| `computation_provenance` (new) | 29 | 0 | 29 |
| `citations` (new) | ~8 | 0 | 8 |
| `meta` (source hash/version) | 4 | 0 | 4 |
| **total** | **≈4,500** | | **≈11,800** |

That is about **12,000 writes**, roughly 13% of the 90,000/day cap used by
`d1_delta.py` and well under the 100,000 free-tier limit. The guard is
sufficient for this delta. It is **not** sufficient for a full reload: the
existing load is ~173,872 writes, so a rebuild still needs the two-phase or paid
option already documented.

Payload: the 198 records are 2.78 MB of JSON; D1 rows plus indexes should be
under ~5 MB, and the full `π_1` certificates total 429 KB (largest 20,461 bytes).
A full certificate per header row is therefore plausible, but the D1 per-row
limit is not verified here `[uncertain]`; the safe fallback is to store
`pi1_certificate_sha256` and keep the certificate in the corpus.

Implementation steps:

1. Apply the `CREATE TABLE`/`CREATE INDEX` DDL to D1 separately from the data
   delta; `d1_delta.py` diffs rows, not schema.
2. Add the new tables to `SECONDARY_INDEXES` and `TABLE_ORDER` in
   `scripts/d1_delta.py`, in foreign-key order: `homotopy_records` after
   `spaces`/`computations`/`citations`; `homotopy_components` after it;
   `homotopy_coverage`, `homotopy_groups`, `homotopy_group_torsion`,
   `homotopy_degree_sources`, `homotopy_models` after their parents.
3. Build the v0.2 local SQLite, diff against the deployed v0.1 database, and
   apply only the delta. No existing rows need rewriting except `meta`:
   `schema_version = 0.2`, `corpus_sha256` = the new corpus hash, and
   `loaded_at`.
4. Re-run `verify_*` against the new corpus. A v0.1 database remains valid for
   the v0.1 corpus; a v0.2 database is a superset, not a replacement of the
   v0.1 schema file.

## 5. Backward compatibility

Unchanged and must stay unchanged:

- all 15 v0.1 tables and three views, including `groups`, `coverage`, `rings`,
  `steenrod_*`, `characteristic_classes`, `computations` and
  `computation_provenance`;
- `/api/query` and its four conditions (torsion, group, Steenrod,
  characteristic class), which read only those tables;
- the static space pages, which read `theories` and `steenrod` from the corpus;
  an unknown `homotopy` key is ignored until a page is added;
- the v0.1 importer and schema test, which can continue to load the old corpus.

Changes that are expected and must be recorded, not hidden:

- `meta.schema_version` becomes `0.2`; `meta.corpus_sha256` changes; the
  manifest source commit moves. `verify_v01.py` must learn 0.2 or a v0.2
  verifier must exist.
- `scripts/d1_delta.py` must know the new tables; otherwise a delta plan will
  omit them.
- `lib/corpus.ts` should gain an optional `homotopy?: Homotopy` type before any
  page reads it. No page is required in this change.
- `tests/test_projection.py` and `tests/test_v01_schema.py` keep their v0.1
  fixtures; new v0.2 tests cover the status/group invariant, components,
  sources, coverage and the heavy/derived exclusions.

What needs v0.2 rather than additive columns:

- the new tables and the separate coverage family;
- a status-bearing degree table, because `groups.rank NOT NULL` cannot express
  the new states;
- per-component rows, because `groups` has no component.

What could be additive columns instead (and is not recommended): a
`spaces.homotopy_summary` column, or `meta.source_commit`. Neither carries the
data; both would be a second place to be wrong.

A v0.3 would be needed only if the project later adds `π_1` groups, Postnikov
data, rational homotopy, loop-space homology, derived homotopy for the
projective spaces, or periodic homotopy claims beyond the stored window. None of
those are in this branch.

## 6. Risks

1. **Biggest risk: absence, zero and non-finite collapse into one another.**
   The data has a claimed zero (`vanishing_by_theorem`), a positive
   non-finite statement (`not_finitely_generated`), two computational gaps
   (`over_budget`, `not_computed`) and two group-bearing states. A loader that
   maps “no group” to rank 0, or a page that renders NULL as 0, breaks the
   project's central rule. The CHECK constraints and the `homotopy_group_values`
   view are the defence.
2. **Putting homotopy in `groups` via a fake theory** would make it appear in
   coefficient pickers and queries as if it were `HZ`/`HQ`/`HF_p`. Do not.
3. **`π_1` vs `H_1`.** The record has only a gate outcome and certificate.
   `H_1` is the abelianization; do not store it as `π_1`, and do not infer a
   group from “nontrivial”.
4. **Per-degree provenance loss.** One `computations` row per space would erase
   the distinction between computed, carried, theorem-zero, nfg and not
   computed. The status row, `homotopy_degree_sources`, `origin`, `checks` and
   `route_detail` are all needed to preserve the chain.
5. **The six heavy records and the 14 derived spaces.** The six `heavy` stubs
   have no atlas space. Importing them would either create spaces with no
   ring/homology or fail the foreign key. Exclude them explicitly and list them
   in `unmatched_homotopy`; do not silently drop them. The 14 derived spaces
   have no record; leaving them absent is honest, but a user may read the
   absence as “zero” unless the page says “not supplied”.
6. **Coverage beyond degree 16 `[uncertain]`.** The route theorems for
   `vanishing` and `nfg` say “for `n ≥ 2`”, while the record stores 2–16. If
   the theorem, not the display summary, is the claim, a `window` understates
   it; if the 15 rows are the claim, `complete` overstates it. This is a
   question for Gabriel, not an inference.
7. **Model facets and the no-presentations rule.** The three model records
   contain synthetic facets. Dropping them keeps v0.1's rule and the hash; it
   also means the model cannot be rebuilt from the atlas. The upstream repo has
   them, and the hash binds them, so this is a provenance trade, not a loss of
   mathematics. Confirm with Gabriel that the hash plus `r`/`q` is enough.
8. **Certificate storage `[uncertain]`.** The largest certificate is 20,461
   bytes; the total is 429 KB. Storing the full certificate in D1 is cheap in
   bytes but the D1 per-row limit was not measured here. The fallback is a hash
   in D1 and the certificate in the corpus, which weakens “D1 is the canonical
   store” slightly. Decide explicitly.
9. **Checks are not review.** All 448 checks pass, including
   `kenzo_golden` with `kenzo_corrected: hurewicz_last_stage` in some degrees.
   A pass is a machine check, not a human review. Import every record as
   `imported_unreviewed`; a failed check must block the import rather than
   become a warning.
10. **Reference values are checks only.** Toda's table and Kenzo's values in
    `data/homotopy/` must not be imported as group rows. They are expected
    values for checks; importing them would double-count and could make a
    failed check look like data.
11. **Source status inheritance.** A carried degree can inherit
    `over_budget` or `not_computed` from its source (e.g. `L(3,1)` π_8 from
    `S^3`). That is not a claim that the carried space's π_8 is unknown in the
    same sense; it is “the source did not compute it”. Preserve
    `source_status` and `reason`; do not flatten to a single “unknown”.
12. **Pin drift.** `homotopy-v1.1` is a branch. Pin the commit
    `5c0da405…`, not the branch name, and record that it is five commits after
    the old pin. If the branch moves, the corpus hash and record hashes change
    even if the old ring/homology records do not.

## 7. Open questions for Gabriel

These are questions of mathematical or provenance intent; none is inferred
above.

1. **Coverage beyond 16.** The `vanishing` and `nfg` route theorems say “for
   `n ≥ 2`”, but the records store `2 … 16`. Does the theorem license an
   all-degree coverage claim (`complete` from degree 2), or should the atlas
   state only the 15 stored degrees? This decides whether 127 spaces get a
   window or a complete claim.
2. **`π_1` scope.** The record stores only the gate outcome and a certificate,
   not the group. Is that the intended 1.1 contract, and should the atlas show
   only “trivial/nontrivial” (with `H_1` as the abelianization check)? If a
   `π_1` group is planned, the schema needs a different table, and `π_1` may be
   nonabelian.
3. **The six heavy entries and the derived projectives.** Should the six
   `heavy` entries become atlas spaces with homotopy status but no ring/homology
   records, and should the 14 derived projective spaces get homotopy values?
   If the latter, what is the intended rule/citation (e.g. `CP^∞`, `RP^∞`)?
   Otherwise both stay explicitly absent.
4. **What `not_finitely_generated` means for display.** Is it “countably
   infinitely generated” for every `n ≥ 2`, or only “not finitely generated”?
   The route says infinitely many basic products; the schema currently stores
   only the status, with no rank or cardinality. Should it store a cardinality
   or a generator count?
5. **`kenzo_corrected`.** Some `kenzo_golden` checks say
   `kenzo_corrected: hurewicz_last_stage` (Kenzo returned no group and `H_k` of
   its last stage stood in). Does a `pass` there certify raw Kenzo agreement, or
   the corrected comparison? The trust page should not describe it as an
   independent Kenzo confirmation if it is the latter.
6. **Model facets.** Is dropping the three model facet lists (keeping
   `facets_sha256`, `r`, `q` and the model run) acceptable for reproducing the
   carried values, or does the model itself need to be stored? The v0.1 rule
   stores no presentations; the model is a synthetic wedge, not an input
   triangulation.
7. **Route citations.** The upstream `citation` strings often combine two or
   three works (e.g. Scott 1983 and Hatcher 2002). Should the atlas split them
   into structured `citations` rows (and if so, which locators), or preserve the
   producer's string verbatim as route provenance?
8. **Pin and release scope.** Is `5c0da405…` the release commit to pin, or will
   `homotopy-v1.1` move / acquire a tag? Are the six `heavy` entries and the six
   `not_computed` entries expected to stay `not_computed` in 1.1, or is a later
   run planned?

## 8. Recommendation

**A v0.2 schema that adds seven tables and a separate homotopy coverage family,
keeps every v0.1 table unchanged, and extends the same corpus directory with a
`homotopy` block and a `/2` corpus schema bump — not columns on `groups`, and
not a separate corpus.**
