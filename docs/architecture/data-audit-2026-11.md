# Data audit: current representation and provenance (2026-11)

Status: audit for ticket #31, the factual input to *Decide the core relational
schema shape* (#33). Not a schema proposal and not a release claim.

## 0. What was audited

| Item | Value |
|---|---|
| Artifact | `dist/atlas.html`, 20,197,769 bytes, SHA-256 `12455986a12a616826e39f34e390729312812fbf09a844aec8ccedfceee11a53` |
| Embedded bootstrap | `<script id="atlas-data">`, 19,880,739 bytes of JSON (the file is not sharded; `bootstrap.mode` is absent) |
| Snapshot | `chromatic-faa85e6395b060cc`, snapshot name `chromatic-gateway-212`, read model `homology-db.static-atlas/5` |
| Generated | `2026-10-05T14:03:00Z` from source commit `2e053fc25c723ef8345b1e72f832081c4f899c68` |
| Source tree state at build | `clean`, `source_inputs_dirty: false` |
| Corpus | 194 Conceptual spaces, 49 Conceptual spectra |
| Release status | `development_corpus_not_externally_reviewed` (spaces), `public_review_preview` (spectra) |

Method: the bootstrap was extracted from the JSON script tag and analysed
structurally. Counts below are exact counts from that document, not from
`spikes/fixture/atlas-fixture.json` (which contains only 20 spaces: 1,078
homology rows, 190 rings, 724 cohomology groups). `dist/atlas.html` was not
rebuilt.

Two limits apply throughout:

- "Field" means a named JSON key that a consumer can read. Derived display
  strings are fields too, but are marked as derived.
- A count of *instances* is not a count of *distinct values*. Citations are the
  clearest case: 612 citation objects, 8 distinct citation `id`s.

### Inventory size

The document contains **51 record/field shapes** and **361 named field slots**.
The totals are broken out in §1.19 and repeated in §3. The number counts field
slots, not bytes; `raw` alone is 5.7 MB because it duplicates other fields.

## 1. Entity and field inventory, with provenance

### 1.1 Snapshot (35 fields, 1 record)

Written by `scripts/export_static_atlas.py:build_read_model()` at lines
2360–2403, using `ChromaticTools.corpus_summary()` (`homology_db/chromatic.py:1740`)
and the source-hash helpers `source_inputs_sha256()`, `source_commit()`,
`source_tree_state()` (lines 341–402). The snapshot row itself is inserted by
`homology_db/chromatic.py:build_database()` at line 1488.

| Field | Type | Presence | Example |
|---|---|---|---|
| `snapshot_id` | string | 1 | `"chromatic-faa85e6395b060cc"` |
| `snapshot_name` | string | 1 | `"chromatic-gateway-212"` |
| `snapshot_version` | string | 1 | `"homology-db.chromatic/2"` |
| `schema_version` | string | 1 | `"homology-db.static-atlas/5"` |
| `generated_at` | RFC 3339 string | 1 | `"2026-10-05T14:03:00Z"` |
| `conceptual_space_count` | integer | 1 | `194` |
| `conceptual_spectrum_count` | integer | 1 | `49` |
| `spectrum_review_candidate` | boolean | 1 | `true` |
| `spectrum_release_status` | string | 1 | `"public_review_preview"` |
| `spectrum_source` | object | 1 | `zenodo_version: "v126.3.cw49"` |
| `evidence_count` | integer | 1 | `194` |
| `model_count` | integer | 1 | `194` |
| `citation_count` | integer | 1 | `612` |
| `relation_count` | integer | 1 | `88` |
| `computation_count` | integer | 1 | `48` |
| `homology_row_count` | integer | 1 | `10934` |
| `source_database_hash_kind` | string | 1 | `"homology-db.sqlite-logical/1"` |
| `source_database_sha256` | 64-hex string | 1 | `"e9fac7a5…f4977"` |
| `source_commit` | 40-hex string | 1 | `"2e053fc25c723ef8345b1e72f832081c4f899c68"` |
| `source_revision_inputs` | string[] | 1 (30 entries) | `"homology_db/chromatic.py"` |
| `source_inputs_sha256` | 64-hex string | 1 | `"6a7c281c…42cdf4"` |
| `source_tree_state` | string | 1 | `"clean"` |
| `source_inputs_dirty` | boolean | 1 | `false` |
| `release_status` | string | 1 | `"development_corpus_not_externally_reviewed"` |
| `manifest_sha256` | 64-hex string | 1 | `"a94784ea…ab5e5f"` |
| `scope_note` | string | 1 | `"Fifty-one named CW spaces spanning…"` |
| `materialized_through_degree` | integer | 1 | `24` |
| `supported_coefficients` | string[] | 1 | `["Z","Q","F2","F3","F5","F7","F11"]` |
| `homology_theory` | string | 1 | `"ordinary_homology"` |
| `homology_conventions` | array | 1 | `[]` |
| `homology_convention_state` | string | 1 | `"not_recorded_in_database_schema"` |
| `classical_cohomology` | object | 1 | `record_count: 65` |
| `computed_cohomology` | object | 1 | `record_count: 1309` |
| `teaching_sha256` | 64-hex string | 1 | `"0ea45597…8b7de9"` |
| `unresolved_reference_count` | integer | 1 | `0` |

The prose fields are not all reliable. `snapshot_name` says 212,
`conceptual_space_count` says 194, `scope_note` says 51, and the build constant
in code is 213. See §4.5.

### 1.2 Conceptual space (23 top-level fields, 194 records)

Written by `build_read_model()` (lines 2013–2390) from SQLite `space`, `alias`,
and `family` rows. Those rows are written by
`homology_db/chromatic.py:build_database()` from
`corpus/chromatic-v1/manifest.json` and, for imported models,
`_imported_simplicial_spec()` (line 704) reading
`corpus/computed-rings-v1/imported-models.json`. TeX names are generated by
`conceptual_space_tex()` (line 1125); slugs by `slug_from_id()` (line 427).

| Field | Type | Presence | Example (`torus:2`) |
|---|---|---|---|
| `id` | string | 194/194 | `"torus:2"` |
| `slug` | string | 194/194 | `"torus-2"` |
| `kind` | string | 194/194 | `"conceptual_space"` |
| `name` | object | 194/194 | `{"plain":"2-torus T^2","tex":"T^{2}"}` |
| `name.plain` | string | 194/194 | `"2-torus T^2"` |
| `name.tex` | string | 194/194 | `"T^{2}"` |
| `aliases` | string[] | 194/194, 0–3 | `["torus","T^2"]` |
| `summary` | string | 194/194 | `"Closed surfaces, classified by orientability…"` |
| `chromatic_relevance` | string | 194/194 | `"The genus filtration grows the rank…"` |
| `parameters` | object | 194/194 | `{"kind":"torus"}` |
| `infinite_finite_type` | boolean | 194/194 | `false` |
| `taxonomy` | object | 194/194 | `{"family":"surface","tags":[…]}` |
| `taxonomy.family` | string | 194/194, 19 distinct | `"surface"` |
| `taxonomy.tags` | string[] | 194/194 | `["chromatic_gateway","finite_cw","orientable"]` |
| `properties` | object[] | 194/194, exactly 3; see §1.11 | `[{"key":"dimension","label":"dimension","value":2},…]` |
| `homology_coverage` | object | 194/194 | see §1.5 |
| `homology` | object[] | 194/194, 14–126 | 56 rows for `torus:2` |
| `classical_core` | boolean | 194/194 | `true` |
| `primary_atlas_eligible` | boolean | 194/194, all true | `true` |
| `cohomology` | object[] | 194/194, 0–12 | 12 records for `torus:2` |
| `models` | object[] | 194/194, exactly 1 | see §1.6 |
| `relations` | object[] | 194/194, 0–2 | see §1.10 |
| `evidence` | object[] | 194/194, exactly 1 | see §1.7 |
| `citations` | object[] | 194/194, 0–4 | 1 citation |
| `computations` | object[] | 194/194, 0–1 | 1 for `torus:2` |
| `data_quality` | object | 194/194 | `{"state":"valid",…}` |
| `data_quality.state` | string | 194/194 | `"valid"` |
| `data_quality.missing_required_fields` | string[] | 194/194 | `[]` |
| `data_quality.malformed_fields` | string[] | 194/194 | `[]` |
| `raw` | object | 194/194 | see §1.15 |

Facts that matter for the schema:

- `summary` and `chromatic_relevance` are **family prose copied onto every
  space**: 19 distinct values across 194 spaces, exactly equal to the values in
  the corresponding `sections` record. They are not per-space authorship.
- `kind`, `infinite_finite_type`, `primary_atlas_eligible`, and
  `data_quality.*` are constant across all 194 shipped spaces. `classical_core`
  is true for 12 spaces (the literature core) and false for the other 182;
  `quaternionic_projective_space:2` is an extension record, not core.
- `properties` is a fixed triple. `equivalence_kind` is always
  `"homeomorphic_cw_model"`, hardcoded in `_base_spec()` (line 318), including
  for imported triangulations whose facets are not shipped. It is therefore not
  an evidence-bearing assertion.
- `aliases` is a de-duplicated list; `raw.aliases` repeats it exactly.
- The 194 shipped spaces are all finite (`infinite_finite_type: false`), all
  have `primary_atlas_eligible: true`, and all have exactly one model and one
  evidence record.

### 1.3 Homology assertion (14 fields, 10,934 records)

Stored by `homology_db/chromatic.py:_insert_homology()` (line 1407), read back
by `ChromaticTools.read_homology()` (line 1820), projected by
`group_projection()` (`scripts/export_static_atlas.py:1205`), and extended with
Q rows by `rational_homology_rows()` (line 1227). The underlying integral
groups come from `compute_integral_homology()` in `homology_db/preview.py` for
owned models, or from `integral_homology` in
`corpus/computed-rings-v1/imported-models.json` for imported models.

| Field | Type | Presence | Example |
|---|---|---|---|
| `theory` | string | 10,934, constant | `"ordinary_homology"` |
| `coefficient_ring` | string | 10,934, 7 values | `"Z"` |
| `coefficient_system` | string | 10,934, 7 values | `"constant:Z"` |
| `homology_convention` | null | 10,934, always null | `null` |
| `convention_state` | string | 10,934, constant | `"not_recorded_in_database_schema"` |
| `reduced` | boolean | 10,934, 5,467 true / 5,467 false | `false` |
| `degree` | integer | 10,934, 0–8 | `1` |
| `group` | object | 10,934, two shapes | `{"state":"exact","plain":"Z + Z","free_rank":2,"torsion_orders":[]}` |
| `knowledge_state` | string | 10,934, constant | `"exact"` |
| `value_scope` | string | 10,934, constant | `"complete_group"` |
| `evidence_ids` | string[] | 10,934, exactly 1 | `["chromatic:evidence:torus:2"]` |
| `computation_ids` | string[] | 10,934, 0 or 1 | `["chromatic:computation:torus:2"]` |
| `assertion_id` | string | 10,934, unique | `"chromatic:assertion:torus:2:Z:u:1"` |
| `derivation` | object | 1,562 (Q rows only) | `{"rule":"rational-extension-of-scalars/1","input_assertion_id":"chromatic:assertion:torus:2:Z:u:1"}` |

Group shapes:

| Group shape | Fields | Rows | Example |
|---|---|---|---|
| Integral (`coefficient_ring = "Z"`) | `state`, `plain`, `free_rank`, `torsion_orders` | 1,562 | `{"state":"exact","plain":"Z + Z/2","free_rank":1,"torsion_orders":[2]}` |
| Field (`Q`, `F2`, `F3`, `F5`, `F7`, `F11`) | `state`, `plain`, `dimension` | 9,372 | `{"state":"exact","plain":"F2^2","dimension":2}` |

Hard limits visible in this entity:

- Every row is `exact`; the corpus does not exercise `bounded`, `conjectural`,
  `unknown`, `not_computed`, or `not_applicable`.
- Every row is `complete_group`; no partial-group rows exist.
- Every row has exactly one evidence reference. Evidence is space-scoped, so
  the atlas cannot say which citation supports which degree.
- 8,678 rows have no `computation_ids`; 2,256 have one. The 1,562 Q rows never
  have a computation ID, because they are derived.
- `homology_convention` is null in all 10,934 rows. `convention_state` says why.

The 1,562 Q rows are synthetic: `rational_homology_rows()` copies a Z row,
replaces the group with a `dimension`, empties `computation_ids`, and adds a
`derivation` pointing at the integral input. They are not independently sourced.

### 1.4 Cohomology ring and group (15 shapes, 61 fields, 1,374 records / 5,546 groups)

Written by merging two independent sources in `build_read_model()`
(`scripts/export_static_atlas.py:1940–1965`):

- `homology_db/classical.py:classical_records()` (line 133) for the 65
  literature records. These are hand-authored in Python: the Hatcher locators,
  generators, relations, and products are literal code, not imported data.
  The function actually builds 75 records (15 spaces × 5 coefficients); the
  exporter ships only the 65 whose spaces are primary-eligible. The unshipped
  five-record pairs are `sphere_wedge:2:4` and `cayley_plane:2`.
- `homology_db/computed_rings.py:load_computed_rings()` (line 168) reading
  `corpus/computed-rings-v1/rings.json` and
  `corpus/computed-rings-v1/manifest.json` for the 1,309 external-engine
  records. The external engine is OSCAR 1.8.2 via the `cohomology-tables`
  producer (`engine.algorithm_id` = `"cohomology-tables/oscar-simplicial-cup/1"`).

Both are checked by `validate_cohomology_ring_record()`
(`homology_db/cohomology_rings.py:98`). Duplicate slots are reported by
`check_corroborating_records()` (line 457). The merge sorts literature records
first in each slot (comment at `export_static_atlas.py:1938`).

Ring record (14 fields, 1,374):

| Field | Type | Presence | Example (`computed:torus:2:Z:v1`) |
|---|---|---|---|
| `schema_version` | string | 1,374, constant | `"homology-db.cohomology-rings/1"` |
| `record_id` | string | 1,374, unique | `"computed:torus:2:Z:v1"` |
| `space_id` | string | 1,374 | `"torus:2"` |
| `coefficient` | string | 1,374, 7 values | `"Z"` |
| `characteristic` | integer | 1,374 | `0` |
| `theory` | string | 1,374, constant | `"ordinary_cohomology"` |
| `convention` | string | 1,374, constant | `"unreduced"` |
| `knowledge_state` | string | 1,374, constant | `"exact"` |
| `algebra` | object | 1,374 | see below |
| `groups` | object[] | 1,374, 1–9 entries | 3 groups |
| `coverage` | object | 1,374 | `{"kind":"complete_finite","through_degree":2,"upper_vanishing_starts_at":3}` |
| `sources` | object[] | 1,374, 1–3 | `[{"source_id":"cohomology-tables",…}]` |
| `provenance` | object | 1,374 | see below |
| `presentation` | object | 1,159 of 1,374 | `{"plain":"Exterior_F2(a,b)","tex":"\\Lambda_{…}","notes":[…]}` |

Cohomology coverage (3 fields): `kind` (`complete_finite` for all 1,374),
`through_degree` (0/1/2/3/4/5/6/8),
`upper_vanishing_starts_at` (`through_degree + 1` for all 1,374).

Provenance (8 fields; literature records carry only the first three):
`kind` (`literature` 65 / `external_engine_computation` 1,309), `review_state`
(`human_review_pending` 65 / `imported_unreviewed` 1,309), `derivation`, plus
`engine` (`"OSCAR"`), `engine_version` (`"1.8.2"`), `model_id`
(`"simplicial:torus:2:sage-10.3"`), `model_facets_sha256`,
`source_locator` (`"cohomology-tables:records/T^2.Z#/structure_constants"`).

Presentation (3 fields): `tex`, `plain`, `notes`. Present for all 65 literature
records and 1,094 of 1,309 computed records. The 215 computed records without a
presentation still carry a basis and multiplication table.

Source reference (3 fields): `source_id`, `locator`, `role`.

Algebra (7 fields, 1,374 records):

| Field | Type | Presence | Example |
|---|---|---|---|
| `kind` | string | 65 `graded_commutative`, 1,309 `graded_structure_constants` | `"graded_structure_constants"` |
| `unit` | string | 1,374, constant | `"1"` |
| `multiplication` | object | 1,374, identical literal | see below |
| `basis` | object[] | 1,374, 1–40 entries | 4 basis elements |
| `generators` | object[] | 1,159 records, 3,458 entries | `[{"id":"x1_1","degree":1},…]` |
| `products` | object[] | 1,374, sparse nonzero only, 27,122 entries | `[{"left":"x1_1","right":"x1_2","result":[{"basis":"x2","coefficient":-1}]},…]` |
| `relations` | object[] | 1,159 records, 12,184 entries | `[{"terms":[{"coefficient":1,"powers":{"x1_1":2}}]},…]` |

`multiplication` (4 fields) is the same object in every record:
`{"complete":true,"omitted_products":"zero","scope":"all_nonunit_ordered_basis_pairs","unit_products":"identity"}`.
An omitted product means zero only under that explicit scope. Products are
sparse: only nonzero products are listed, and unit products are implicit.

Basis element (4 fields, 11,214 rows): `id` (`"x1_1"`), `degree` (`1`),
`order` (integer; 0 for free, 179 entries have order > 0), `powers` (present on
145 literature basis elements; maps a generator to its exponent).
Two basis elements may share a display name in different records, but IDs are
unique within a record.

Generator (2 fields, 3,458): `id` (`"x1_1"`), `degree` (`1`). Generators are
named basis elements; the record does not separately assert that they generate.

Product (3 fields, 27,122): `left`, `right`, `result` (array of terms).
Product term (2 fields, 31,732): `basis`, `coefficient`. Coefficients are
integers, except 114 rational strings in Q records (`"1/2"`, `"-3/2"`, …) in
lowest terms.

Relation (1 field, 12,184): `terms` (array). 2,808 relations have more than one
term. Relation term (2 fields, 15,397): `coefficient`, `powers` (map generator
to exponent).

Cohomology groups (5 fields across two shapes, 5,546):

| Shape | Fields | Rows | Example |
|---|---|---|---|
| Integral | `degree`, `free_rank`, `torsion_orders` | 758 | `{"degree":2,"free_rank":0,"torsion_orders":[3]}` |
| Field | `degree`, `dimension` | 4,788 | `{"degree":1,"dimension":2}` |

All 758 integral groups are in `Z` ring records; all 187 `Z` records are
external-engine records. 140 integral groups carry torsion. There is no
`order` on a cohomology group; torsion orders live only in the group's
`torsion_orders` list and, for basis elements, in `algebra.basis[].order`.

### 1.5 Homology coverage (4 fields, 194 records)

Written by `_insert_homology()`'s surrounding `build_database()` insert at
lines 1655–1678 from `_base_spec()` fields, and read into the atlas by
`build_read_model()` from the `homology_coverage` table.

| Field | Type | Presence | Example (`point`) |
|---|---|---|---|
| `kind` | string | 194, constant in shipped corpus | `"complete_finite_cw"` |
| `computed_through_degree` | integer | 194, 0–8 | `0` |
| `upper_vanishing_starts_at` | integer | 194, always non-null here | `1` |
| `detail` | string | 194, derived prose | `"Complete for this finite CW space; zero above degree 0."` |

Distribution:

| `computed_through_degree` | Spaces |
|---:|---:|
| 0 | 2 |
| 1 | 2 |
| 2 | 26 |
| 3 | 139 |
| 4 | 15 |
| 5 | 6 |
| 6 | 3 |
| 8 | 1 |

Every record has `upper_vanishing_starts_at = computed_through_degree + 1`,
because every shipped space is finite. The code also supports
`bounded_through_degree` with a null vanishing bound
(`homology_db/chromatic.py:318`), but **zero** shipped records use it.

The 19 specs excluded from the 213-space build are not all infinite. Seventeen
are in the nine infinite finite-type families (the nine empty sections in
§1.12). The remaining two are the octonionic Cayley plane and the 3-weight lens
`L(3;1,1,1)`, which belong to families that still have shipped members. That
breakdown comes from comparing manifest instance counts with shipped IDs; I did
not rebuild the database to confirm the exact excluded list.

### 1.6 Model (15 fields, 194 records)

One model per space. Written by `_base_spec()` (hand-authored family recipes in
`homology_db/chromatic.py`) or `_imported_simplicial_spec()` (imported descriptor
in `corpus/computed-rings-v1/imported-models.json`), inserted by
`build_database()`, expanded by `ChromaticTools.expand_evidence()` (line 2143),
and projected by `_model_projection()` (`scripts/export_static_atlas.py:1903`).

| Field | Type | Presence | Example (`torus:2`) |
|---|---|---|---|
| `id` | string | 194, unique | `"cw:torus:2"` |
| `space_id` | string | 194 | `"torus:2"` |
| `kind` | string | 194: 47 `finite_cw`, 147 `finite_simplicial_complex` | `"finite_cw"` |
| `status` | string | 194, constant | `"qualified"` |
| `name` | string | 194, generated | `"Standard CW model for 2-torus T^2"` |
| `construction` | string | 194 | `"Attach the 2-cell to the wedge a v b…"` |
| `cell_degrees` | object[] | 194, non-empty | `[{"degree":0,"count":1},…]` |
| `cell_formula` | null | 194, always null | `null` |
| `attaching_map` | string | 194 | `"Attach the 2-cell…commutator aba^-1b^-1."` |
| `boundary_formula` | string | 194 | `"The abelianized attaching word gives d_2 = 0."` |
| `chain_sha256` | 64-hex string | 194 | `"14e0eb68…a6f894"` |
| `model_scope` | string | 194 | `"The construction and CW cells are explicit…"` |
| `artifact_path` | null or string | 194: 1 non-null | `null` |
| `artifact_sha256` | null or 64-hex | 194: 1 non-null | `null` |
| `redistribution` | string | 194: 145 `identified_only`, 48 `not_applicable`, 1 `checked_in` (Poincaré) | `"not_applicable"` |

Traps in this entity:

- Every model ID starts with `"cw:"`, including the 147 simplicial models.
  `kind`, not the ID prefix, distinguishes them.
- `redistribution` is the licence gate. 145 `space.models` entries are
  identified by facet hash but not shipped; only the Poincaré sphere model is
  `checked_in` (`corpus/chromatic-v1/poincare-sphere-facets.json`). Separately,
  `computed_rings.models` lists 11 checked-in surface triangulations under
  `corpus/computed-rings-v1/triangulations/`; those are not the `space.models`
  entry for those spaces, which remains an owned CW model with
  `redistribution: "not_applicable"`.
- For the 145 identified-only models the stored `chain_sha256` is a calculation
  certificate over the imported groups, not the simplicial boundary of the
  named triangulation. The model record says so in `boundary_formula`.
- `cell_formula` is dead in this corpus.

### 1.7 Evidence (14 fields, 194 records)

Written by `build_database()` from `_base_spec()` / `_imported_simplicial_spec()`,
expanded by `ChromaticTools.expand_evidence()` (line 2143), and projected in
`build_read_model()` at lines 2140–2185. `release_status` is copied from
`corpus_summary()`.

| Field | Type | Presence | Example (`torus:2`) |
|---|---|---|---|
| `id` | string | 194, unique | `"chromatic:evidence:torus:2"` |
| `space_id` | string | 194 | `"torus:2"` |
| `model_id` | string | 194 | `"cw:torus:2"` |
| `kind` | string | 194: 145 external, 48 owned, 1 official+cited | `"owned_computation"` |
| `citation` | string | 194, derived join of titles | `"Algebraic Topology"` |
| `citations` | object[] | 194, 1–4 | see §1.8 |
| `locator` | string | 194, derived join | `"Examples 0.8 and 2.36-2.37…"` |
| `reliability` | string | 194: 146 `exact_cited_computation_no_local_run`, 48 `exact_owned_computation_with_cited_family_cross_check` | `"exact_owned_computation_with_cited_family_cross_check"` |
| `release_status` | string | 194, constant | `"development_corpus_not_externally_reviewed"` |
| `algorithm_id` | string | 194, one distinct per space | `"owned-cellular-smith-and-modular-rank/1"` |
| `chain_sha256` | 64-hex string | 194 | `"14e0eb68…a6f894"` |
| `computation_sketch` | string | 194 | `"The zero cellular differential gives H_0=Z…"` |
| `representatives_state` | string | 194, 3 values | `"exact_or_explicit_not_computed:exact"` |
| `induced_maps_state` | string | 194, constant | `"identity_only;nonidentity_not_computed"` |

The important absence: **Evidence has no `review_state` field at all.** It
carries the corpus-wide `release_status` and nothing that says whether this
record was reviewed. `spikes/data-contract/README.md` records `not_recorded`
for this gap; the atlas does not store even that.

`citation` and `locator` are concatenations of the `citations` array and carry
no information the array does not.

### 1.8 Citation (8 fields, 612 instances, 8 distinct IDs)

Written by `_citation_projection()` (`scripts/export_static_atlas.py:1890`) from
satellite `reference` rows. The references are hand-authored in
`corpus/chromatic-v1/manifest.json` (`references`, 14 entries), in
`homology_db/computed_rings.py:COMPUTED_RING_SOURCES` (5 sources), and in
`homology_db/classical.py:CLASSICAL_SOURCES` (Hatcher). Per-space locators and
roles are hand-authored in the same manifest or module.

| Field | Type | Presence | Example |
|---|---|---|---|
| `id` | string | 612, 8 distinct | `"hatcher-at"` |
| `authors` | string[] | 612 | `["Allen Hatcher"]` |
| `title` | string | 612 | `"Algebraic Topology"` |
| `year` | integer | 612 | `2002` |
| `url` | HTTPS string | 612 | `"https://pi.math.cornell.edu/~hatcher/AT/AT.pdf"` |
| `source_kind` | string | 612, 5 values | `"author_owned_text"` |
| `role` | string | 612, 8 values | `"model_and_homology"` |
| `locator` | string | 612 | `"Examples 0.8 and 2.36-2.37…"` |

The 8 distinct IDs are: `hatcher-at` (56), `cohomology-tables` (145),
`oscar-system` (145), `lutz-manifold-page` (137),
`lutz-sulanke-swartz-3manifolds` (113), `sagemath-complexes` (8),
`ravenel-green-book` (7), `sage-poincare-source` (1). The `role` vocabulary is
prose policy, not a controlled reference to a specific assertion or degree.

### 1.9 Computation run (7 fields, 48 records)

Written by `build_database()` only when `spec["run_recorded"]` is true, i.e.
the 48 owned models. Read by `expand_evidence()` and projected in
`build_read_model()`.

| Field | Type | Presence | Example |
|---|---|---|---|
| `id` | string | 48, unique | `"chromatic:computation:torus:2"` |
| `evidence_id` | string | 48 | `"chromatic:evidence:torus:2"` |
| `algorithm_id` | string | 48, one value | `"owned-cellular-smith-and-modular-rank/1"` |
| `input_sha256` | 64-hex string | 48, equals evidence `chain_sha256` | `"14e0eb68…a6f894"` |
| `parameters` | object | 48 | `{"coefficients":[…],"computed_through_degree":2,"family_parameters":{"kind":"torus"}}` |
| `output_scope` | string | 48, constant | `"complete finite-space groups"` |
| `status` | string | 48, constant | `"succeeded"` |

146 spaces have **zero** computation runs, including all 145 external-engine
spaces and the one cited Poincaré model. `snapshot.computation_count: 48` is
therefore a count of local runs, not of computations represented.

### 1.10 Space relation (6 fields, 88 records)

Written by `homology_db/chromatic.py:materialize_relations()` (line 1359) from
`corpus/chromatic-v1/manifest.json` `relations` (100 declared), filtered in
`build_read_model()` to targets that ship. Evidence is the **source space's**
single evidence record.

| Field | Type | Presence | Example |
|---|---|---|---|
| `id` | string | 88, unique | `"relation:orientable-surface-2:connected-sum:torus"` |
| `source_id` | string | 88 | `"orientable_surface:2"` |
| `type` | string | 88, 3 values | `"connected_sum_power_of"` |
| `target_id` | string | 88, resolves to a shipped space | `"torus:2"` |
| `evidence_ids` | string[] | 88, exactly 1 | `["chromatic:evidence:orientable_surface:2"]` |
| `detail` | string | 88 | `"The classification of closed surfaces presents…"` |

Type counts: `connected_sum_power_of` 51, `connected_sum_summand` 36,
`finite_skeleton_of` 1. There are no model-to-model relations, no subdivision
relations, and no space-to-spectrum stabilization relations in the document.

### 1.11 Properties (3 fields, 582 rows = 194 × 3)

Written inline in `build_read_model()` at lines 2270–2290. Values are derived
from the SQLite `space` row, which is built by `_base_spec()`.

| Field | Type | Presence | Example |
|---|---|---|---|
| `key` | string | 582, 3 values | `"dimension"` |
| `label` | string | 582, equal to the humanised key | `"dimension"` |
| `value` | integer or string | 582 | `2` |

Distribution: `dimension` 0–8 (8 distinct), `connected_components` 1 for 193
spaces and 2 for `sphere:0`, `equivalence_kind` constant
`"homeomorphic_cw_model"`.

### 1.12 Section / family (5 fields, 28 records)

Written by `build_read_model()` at lines 2395–2410 from SQLite `family` rows,
which `build_database()` inserts from the manifest.

| Field | Type | Presence | Example |
|---|---|---|---|
| `id` | string | 28, unique | `"surface"` |
| `label` | string | 28 | `"Closed surfaces"` |
| `summary` | string | 28 | `"Closed surfaces, classified…"` |
| `chromatic_relevance` | string | 28 | `"The genus filtration grows…"` |
| `conceptual_space_ids` | string[] | 28 | `["orientable_surface:2",…]` |

Only **19 of 28 sections are non-empty**. The 9 empty sections are `wedge`,
`stunted_projective_space`, `compact_lie_group`, `schubert_space`,
`cyclic_classifying_space`, `elementary_abelian_classifying_space`,
`infinite_projective_space`, `unitary_classifying_space`, `thom_space`. These
are the infinite finite-type families excluded by primary-atlas eligibility;
together they account for 17 of the 213 → 194 subtraction. The remaining two
exclusions (the octonionic Cayley plane and the 3-weight lens `L(3;1,1,1)`) sit
inside non-empty families, so the section structure alone does not fully
explain the shipped count. It is nevertheless the only place where most of the
exclusion is visible, and it is visible only as empty arrays.

### 1.13 Definition (7 fields, 14 records)

Hand-authored in `scripts/export_static_atlas.py` as the module constant
`DEFINITIONS` (line 67), with `revision` and `selected_for_snapshot_id` added by
`build_read_model()`.

| Field | Type | Presence | Example |
|---|---|---|---|
| `id` | string | 14, unique | `"ordinary-cohomology"` |
| `term` | string | 14 | `"Ordinary cohomology"` |
| `body` | string | 14 | `"Cohomology assigns groups H^n(X; R)…"` |
| `scope` | string | 14, constant | `"exposition"` |
| `assertion_evidence` | boolean | 14, always false | `false` |
| `revision` | integer | 14, always 1 | `1` |
| `selected_for_snapshot_id` | string | 14 | `"chromatic-faa85e6395b060cc"` |

Definitions are explicitly non-evidentiary; there is no author or review field.

### 1.14 Teaching entry and comparison (9 + 4 + 3 and 6 + 2 fields, 194 + 1 records)

Hand-authored in `homology_db/teaching.py` (`teaching_catalog()`, line 132). Projected by
`teaching_projection()` (`scripts/export_static_atlas.py:1326`), which overwrites
`space_slug` and `coverage` from actual records.

Teaching entry (194, one per space):

| Field | Type | Presence | Example (`point`) |
|---|---|---|---|
| `space_id` | string | 194 | `"point"` |
| `space_slug` | string | 194, overwritten by projection | `"point"` |
| `chapter` | string | 194 | `"2.1 · First homology calculations"` |
| `introduction` | string | 194 | `"A single point is the simplest nonempty space."` |
| `teaching_point` | string | 194 | `"Start here to distinguish…"` |
| `locator` | string | 194 | `"Proposition 2.8, p. 110"` |
| `sources` | object[] | 194, exactly 1 | `[{"title":"Hatcher, Algebraic Topology",…}]` |
| `coverage` | object | 194, overwritten | see below |
| `coverage_note` | string | 194 | `"Original thirteen-space ring core…"` |

`coverage` (4 fields) is a **teaching badge**, not a mathematical coverage
claim: `kind` (5 values: `computed_ring` 171, `general_family` 13,
`homology_only` 6, `core_ring` 3, `extension_ring` 1), `label`, `coefficients`
(7 entries for 188 entries, empty for 6), `human_review_state`
(`human_review_pending` for all 194).

`teaching.sources[]` is 3 fields: `title`, `url`, `locator`.

Teaching comparison (1 record): `id`, `title`, `introduction`, `takeaway`,
`sources` (3-field objects), `steps` (array of 2-field `{href, text}`).

### 1.15 Raw bundle (6 fields, 194 records, 5,735,734 bytes = 28.9% of the document)

Written inline in `build_read_model()` at lines 2365–2390. It is a verbatim
copy of upstream tool responses and projections, not an independent source.

| Field | Type | Presence | Example |
|---|---|---|---|
| `subject` | object | 194 | the SQLite `space` row with `parameters`, `tags`, `infinite_finite_type` |
| `aliases` | string[] | 194 | same array as `space.aliases` |
| `homology_coverage` | object | 194 | same object as `space.homology_coverage` |
| `homology_responses` | object[] | 194, exactly 12 each (2,328 total) | one `read_homology` response per coefficient × reduced |
| `evidence_response` | object | 194 | expanded evidence + model + references |
| `relations` | object[] | 194 | same array as `space.relations` |

`raw.homology_responses` alone is 4,873,144 bytes. It repeats every group value
already in `space.homology`, plus `subject`, `coverage`, `outcome`,
`snapshot_id`, `tool`, `upper_vanishing_starts_at`. `raw.evidence_response`
repeats evidence, model, and citations. This is the single largest removable
block in the document.

### 1.16 Conceptual spectrum and Steenrod module (12 + 20 + 4 + 3 + 3 + 5 + 8 fields, 49 spectra)

Written by `build_spectrum_read_model()`
(`scripts/export_static_atlas.py:507`) from
`corpus/steenrod-cw49-v1/corpus.json` (1,977,040 bytes, 49 spectra, imported
from Zenodo `10.5281/zenodo.14875701`, `v126.3.cw49`; the module source is
`programs.rar!/programs/Adams.json`, with an SSeqCpp fallback used for
ordering cross-checks).
Module projection is `_atlas_module_projection()` (line 478); downloads are
`_spectrum_downloads()` (line 443) using `homology_db/steenrod.py` exporters.
The source snapshot metadata is in `snapshot.spectrum_source`.

| Spectrum field | Type | Presence | Example (`C2`) |
|---|---|---|---|
| `id` | string | 49 | `"C2"` |
| `spectrum_id` | string | 49, same as `id` | `"C2"` |
| `slug` | string | 49 | `"c2"` |
| `kind` | string | 49, constant | `"conceptual_spectrum"` |
| `name` | object (`plain`,`tex`) | 49 | `{"plain":"C2","tex":"\\mathrm{C2}"}` |
| `object_kind` | string | 49: 47 `module_spectrum`, 2 `ring_spectrum` | `"module_spectrum"` |
| `search_aliases` | string[] | 49 | `[]` |
| `source_decode_state` | string | 49, constant | `"complete"` |
| `review_state` | string | 49, constant | `"imported_unreviewed"` |
| `module` | object | 49 | see below |
| `provenance_ref` | string | 49, constant | `"cw49"` |
| `downloads` | object | 49 | see below |

Module (finite-basis shape, 48 spectra; profile shape, 1 `tmf`):

| Module field | Type | Presence | Example |
|---|---|---|---|
| `schema_version` | string | 49 | `"homology-db.steenrod-module/1"` |
| `spectrum_id` | string | 49 | `"C2"` |
| `module_type` | string | 48 `finite_basis`, 1 `profile` | `"finite_basis"` |
| `category` | string | 49, constant | `"stable"` |
| `coefficient_field` | string | 49, constant | `"F2"` |
| `grading_convention` | string | 49, constant | `"cohomological"` |
| `reduced` | boolean | 49, all true | `true` |
| `suspension_shift` | integer | 49, all 0 | `0` |
| `import_encoding` | string | 49, 5 values | `"explicit_cells"` |
| `basis_version` | string | 49 | `"cw49-v126.3:C2"` |
| `basis` | object[] | 48 non-empty, 942 total | see below |
| `actions` | object[] | 48 non-empty, 5,780 total | see below |
| `completeness` | object | 49 | `{"knowledge_state":"exact","slot_count":1}` |
| `action_knowledge_state_default` | string | 48 finite-basis only | `"exact"` |
| `profile` | object | 1 (`tmf`) | `{"basis":"milnor","p_part":[3,2,1],"truncated":true}` |
| `source_snapshot` | string | 49 | `"zenodo:14875701:v126.3.cw49"` |
| `source_locator` | string | 49 | `"zenodo:…Adams.json#/CW_complexes/C2"` |
| `content_sha256` | 64-hex string | 49 | `"3f1c9fb6…379a09"` |
| `review_state` | string | 49, constant | `"imported_unreviewed"` |
| `evidence` | object | 49 | `{"evidence_kind":"imported_source","review_state":"imported_unreviewed","source_snapshot":"…","source_locator":"…"}` |

Basis element (942): `basis_id` (`"C2:b0"`), `degree` (`0`), `name` (`"x0"`),
`ordinal` (`0`).

Action (5,780): `source_basis_id` (`"C2:b0"`), `square_degree` (`1`),
`target_basis_ids` (`["C2:b1"]`). There is no action value: the action is a
set of target basis IDs, and the atlas projection removes
`knowledge_state` from each action after asserting it is `exact`.

Completeness (2 fields for finite-basis, 2 for profile): finite-basis has
`knowledge_state` + `slot_count`; profile has `knowledge_state` + `scope`
(`"infinite_milnor_profile"`).

Downloads (per spectrum, 3 keys: `bruner`, `sseq`, `sseqcpp`):

| Field | Type | Presence | Example |
|---|---|---|---|
| `status` | string | 145 ready, 2 unsupported (147 download objects) | `"ready"` |
| `reason` | string | 2 unsupported (`tmf`) | `"infinite_profile"` |
| `filename` | string | 145 | `"c2.def"` |
| `media_type` | string | 145 | `"text/plain"` |
| `payload` | string | 145 | `"2\n0 1\n0 1 1 1\n"` |
| `manifest` | object | 145 | see below |

Download manifest (8 fields): `schema_version`, `format`, `spectrum_id`,
`basis_version`, `source_snapshot`, `suspension_shift`, `payload_sha256`,
`adapter_version`.

`tmf` is the only `module_type: "profile"`, one of two records with `object_kind`
set to `"ring_spectrum"` (the other is `S0`), and the only spectrum whose
`bruner` and `sseqcpp` downloads are unsupported.

### 1.17 Catalogue metadata objects (45 fields across 5 objects)

| Object | Fields | Counts | Written by |
|---|---|---|---|
| `classical` | 11 | 13 spaces, 65 records, 5 coefficients | `classical_projection_metadata()` (`scripts/export_static_atlas.py:1255`) from `classical_records()` (`homology_db/classical.py:133`) |
| `computed_rings` | 12 | 187 spaces, 1,309 records, 7 coefficients | `computed_projection_metadata()` (line 1310) from `load_computed_rings()` (`homology_db/computed_rings.py:168`) |
| `computed_rings.models` | 16 per entry, 11 entries | 11 checked-in triangulations | `computed_model_projection()` (line 1277) |
| `corroborated_slots` | 4 per entry, 60 entries | 12 spaces × 5 coefficients | `check_corroborating_records()` (`homology_db/cohomology_rings.py:457`) |
| `homology_confirmed_against_owned` | 2 per entry, 1,358 entries | 194 spaces × 7 coefficients | `compare_homology_to_owned()` (`homology_db/computed_rings.py:346`) |

`classical` fields: `schema_version`, `space_ids`, `core_space_ids`,
`extension_space_ids`, `coefficients`, `space_count`, `record_count`,
`content_sha256`, `review_state`, `rational_homology_derivation`, `sources`.

`computed_rings` fields: `schema_version`, `space_ids`, `coefficients`,
`space_count`, `record_count`, `content_sha256`, `review_state`, `evidence_note`,
`sources`, `corroborated_slots`, `homology_confirmed_against_owned`, `models`.

`computed_rings.models[]` fields: `space_id`, `model_id`, `kind`, `vertices`,
`facets`, `f_vector`, `facets_sha256`, `artifact_path`, `artifact_sha256`,
`reproducible_labelling`, `constructor`, `generator`, `generator_version`,
`generator_license`, `engine`, `engine_version`.

`corroborated_slots[]`: `space_id`, `coefficient`, `record_ids`,
`provenance_kinds`. `homology_confirmed_against_owned[]`: `space_id`,
`coefficient`.

The 11 `computed_rings.models` entries are **not** the full model set. They
are only the 11 checked-in triangulations, while `space.models` has 194 entries,
145 of them identified-only. This is a second, partial model catalogue.

### 1.18 Primary atlas selector and family-rule bucket (3 + 3 fields)

`primary_atlas` is written by `build_read_model()` (line 2414):
`eligibility_rule` (string, constant
`"has_gabriel_imported_computational_model_provenance"`), `space_ids` (194),
`space_count` (194).

`family_rules` is written by `reviewed_family_catalog(family_catalog())`
(`homology_db/families.py:15`, `homology_db/family_reviews.py`):
`schema_version` (`"homology-db.family-rules/1"`), `review_history` (`[]`),
`rules` (3 records). Each rule has 16 fields: `id`, `family`, `version`, `name`,
`parameter_scope`, `coefficients`, `convention`, `coverage`, `sources`,
`derivation`, `evaluator_sha256`, `content_sha256`, `human_review_state`,
`human_reviews`, `scoped_human_reviews`, `scoped_review_state`. All three are
`human_review_pending`; `scoped_review_state` is `"none"`; both review arrays
are empty. `evaluator_sha256` binds the exact `static_atlas/families.js` bytes.

### 1.19 Inventory arithmetic

| Group | Shapes | Field slots |
|---|---:|---:|
| Snapshot | 1 | 35 |
| Conceptual space (incl. name, taxonomy, data_quality) | 4 | 30 |
| Homology assertion + two group shapes | 3 | 21 |
| Cohomology ring + two group shapes (incl. coverage, provenance, presentation, sources, algebra, multiplication, basis, generator, product, product term, relation, relation term) | 15 | 61 |
| Model | 1 | 15 |
| Evidence | 1 | 14 |
| Citation | 1 | 8 |
| Computation | 1 | 7 |
| Space relation | 1 | 6 |
| Property | 1 | 3 |
| Section | 1 | 5 |
| Definition | 1 | 7 |
| Teaching entry/coverage/source, comparison/step | 5 | 24 |
| Family rule | 1 | 16 |
| Spectrum/module/basis/action/completeness/download/manifest | 7 | 55 |
| Catalogue metadata objects | 5 | 45 |
| Raw + primary-atlas selector | 2 | 9 |
| **Total** | **51** | **361** |

## 2. Encoding variants actually present

### 2.1 Homology groups: two shapes, no discriminator field

| Encoding | Shape | Rows | Example |
|---|---|---:|---|
| Integral | `{state, plain, free_rank, torsion_orders}` | 1,562 | `chromatic:assertion:klein_bottle:Z:u:1` → `Z + Z/2` |
| Field dimension | `{state, plain, dimension}` | 9,372 | `chromatic:assertion:torus:2:F2:u:1` → `F2^2` |

There is no `encoding` field in the atlas. A consumer must infer the encoding
from `coefficient_ring == "Z"` or from the presence of `free_rank`. The spike
schema adds an explicit `encoding` column with a `CHECK` constraint for exactly
this reason (`spikes/data-contract/schema.sql:85–105`).

### 2.2 Cohomology groups: the same two shapes

| Encoding | Shape | Rows |
|---|---|---:|
| Integral | `{degree, free_rank, torsion_orders}` | 758 |
| Field dimension | `{degree, dimension}` | 4,788 |

All 758 integral cohomology groups occur in `Z` ring records; all 187 `Z` ring
records are computed (`external_engine_computation`). There are no literature
`Z` records.

### 2.3 Coverage object shapes

| Object | Fields | Records | Variants |
|---|---|---|---:|
| Homology coverage | `kind`, `computed_through_degree`, `upper_vanishing_starts_at`, `detail` | 194 | one shape; `kind` always `complete_finite_cw` |
| Cohomology coverage | `kind`, `through_degree`, `upper_vanishing_starts_at` | 1,374 | one shape; `kind` always `complete_finite` |

The code supports `bounded_through_degree` with a null vanishing bound for
infinite finite-type spaces, but no shipped record uses it. The atlas cannot
express a region that starts above degree 0, or a coverage claim over a subset
of coefficients: coverage is stored once per space, not per coefficient.

### 2.4 Ring algebra kinds

| `algebra.kind` | Records | Provenance | Presentation present |
|---|---:|---|---:|
| `graded_commutative` | 65 | `literature` | 65/65 |
| `graded_structure_constants` | 1,309 | `external_engine_computation` | 1,094/1,309 |

The literature records use named generators (`a`, `b`, `x`, …) and monomial
`powers` on basis elements (145 basis elements carry `powers`). The computed
records use canonical basis IDs (`x1_1`, `x2`) and, for 1,094 records, a
generator/relation presentation; 215 computed records have no `generators` or
`relations` (1,309 + 65 = 1,374; 1,159 have those keys).

`graded_commutative` is not a checked axiom in the atlas; the validator checks
graded commutativity for both kinds. The name distinguishes the authored
presentation style, not a different mathematical object.

### 2.5 Torsion representation

| Carrier | Encoding | Count | Example |
|---|---|---:|---|
| Homology integral group | ordered `torsion_orders` list, one entry per invariant factor | 284 rows (142 slots × 2 reduced) | `hadamard_torsion_complex:32` H₁ = 5·`Z/2` + 10·`Z/4` + 10·`Z/8` + 5·`Z/16` + 1·`Z/32` (31 orders) |
| Cohomology integral group | same list | 140 groups | `computed:moore:3:1:Z:v1` H² has `[3]` |
| Ring basis element | `order` integer; 0 means free | 179 elements with order > 0 | `computed:real_projective_space:2:Z:v1` basis `x2` has `order: 2` |
| Display | `plain` string with `+` between factors | 10,934 homology rows, 1,374 ring records | `"Z + Z/2"` |
| Database only | `primary_summand(prime, exponent, multiplicity)` | not exported | — |

Distinct orders in homology: 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 16, 21, 30,
32, 35. In cohomology the same set minus 32 (2, 3, 4, 5, 6, 7, 8, 9, 10, 11,
15, 16, 21, 30, 35). The list is not a multiset map: `[2,2,4]` means two
`Z/2` summands and one `Z/4`. There is no explicit multiplicity field in the
atlas.

Field-coefficient groups have **no torsion key at all**. That absence is
structural, not missing data. The schema must not turn it into `[]` on an
integral row and then read it as "no torsion computed".

### 2.6 Review state and release status carriers

| Carrier | Field | Values and counts |
|---|---|---|
| Snapshot | `release_status` | `development_corpus_not_externally_reviewed` ×1 |
| Snapshot | `spectrum_release_status` | `public_review_preview` ×1 |
| Evidence | `release_status` | `development_corpus_not_externally_reviewed` ×194 |
| Evidence | `review_state` | **absent** |
| Cohomology ring | `provenance.review_state` | `human_review_pending` ×65, `imported_unreviewed` ×1,309 |
| `classical` catalogue | `review_state` | `human_review_pending` ×1 |
| `computed_rings` catalogue | `review_state` | `imported_unreviewed` ×1 |
| Teaching entry | `coverage.human_review_state` | `human_review_pending` ×194 |
| Family rule | `human_review_state` / `scoped_review_state` | `human_review_pending` ×3 / `none` ×3 |
| Spectrum | `review_state` | `imported_unreviewed` ×49 |
| Steenrod module | `review_state` | `imported_unreviewed` ×49 |
| Steenrod module evidence | `review_state` | `imported_unreviewed` ×49 |

So "review state" is carried through at least seven different field paths, and
homology assertions carry none. `not_recorded` exists in the contract spike but is not emitted in
the atlas.

### 2.7 Knowledge state, value scope, convention state

All 10,934 homology rows are `knowledge_state: "exact"`,
`value_scope: "complete_group"`, and
`convention_state: "not_recorded_in_database_schema"`. All 1,374 ring records
are `knowledge_state: "exact"`, `convention: "unreduced"`,
`theory: "ordinary_cohomology"`. The uncertainty vocabulary in
`spikes/data-contract/contract.py` is real code but unexercised by the corpus.

### 2.8 Model identity and redistribution

| `redistribution` | Models | Artifact path | Artifact hash |
|---|---:|---|---|
| `not_applicable` | 48 | null | null |
| `identified_only` | 145 | null | facet SHA-256 present |
| `checked_in` | 1 | `corpus/chromatic-v1/poincare-sphere-facets.json` | present |

This table is `space.models`. The separate `computed_rings.models` catalogue
adds 11 checked-in surface triangulations under
`corpus/computed-rings-v1/triangulations/`; those are not counted here.

`model.kind` is `finite_cw` for 47 and `finite_simplicial_complex` for 147,
but all IDs use the `cw:` prefix.

## 3. Counts

| Count | Value |
|---|---:|
| Conceptual spaces | 194 |
| Conceptual spectra | 49 |
| Homology assertions | 10,934 |
| — integral (`Z`) | 1,562 |
| — field coefficient | 9,372 |
| — reduced / unreduced | 5,467 / 5,467 |
| — with torsion | 284 |
| — derived Q rows | 1,562 |
| Cohomology ring records | 1,374 |
| — literature (`graded_commutative`) | 65 |
| — external engine (`graded_structure_constants`) | 1,309 |
| Cohomology groups | 5,546 |
| — integral | 758 |
| — field | 4,788 |
| Cohomology groups with torsion | 140 |
| Ring basis elements | 11,214 |
| Ring generators | 3,458 |
| Ring products (sparse, nonzero only) | 27,122 |
| Ring product terms | 31,732 |
| Ring relations | 12,184 |
| Ring relation terms | 15,397 |
| Models | 194 |
| Evidence records | 194 |
| Citations (instances / distinct IDs) | 612 / 8 |
| Computation runs | 48 |
| Space relations | 88 |
| Sections | 28 (19 non-empty) |
| Definitions | 14 |
| Teaching entries | 194 |
| Teaching comparisons | 1 |
| Family rules | 3 |
| Steenrod module basis elements | 942 |
| Steenrod actions | 5,780 |
| Distinct coefficient systems | **7** (`Z`, `Q`, `F2`, `F3`, `F5`, `F7`, `F11`) |
| Distinct `coefficient_system` strings | 7 (`constant:<label>`) |
| Distinct review-state strings | 3 (`human_review_pending`, `imported_unreviewed`, `development_corpus_not_externally_reviewed`), plus `public_review_preview` as a release status and `none` as a scoped review state |
| Distinct model algorithms per space | 1 for all 194 |
| Spaces with zero computation runs | 146 |
| Spaces with zero cohomology records | 6 |
| Spaces with 12 cohomology records | 12 |
| Spaces with 7 cohomology records | 175 |
| Spaces with 5 cohomology records | 1 (`quaternionic_projective_space:2`) |

Coefficient distribution of homology assertions is exactly 1,562 each for all
seven coefficients, because every space carries every coefficient × reduced
combination through its coverage bound. Cohomology is not balanced: `Z` and
`F11` have 187 records each, the five literature coefficients have 200 each
(187 computed + 13 literature).

Sizes of the major blocks in the bootstrap (minified bytes):

| Block | Bytes | Share |
|---|---:|---:|
| `conceptual_spaces` | 18,651,680 | 93.8% |
| — `cohomology` | 6,428,383 | 32.3% |
| — `raw` | 5,735,734 | 28.8% |
| — `homology` | 5,296,893 | 26.6% |
| `conceptual_spectra` | 869,635 | 4.4% |
| `teaching` | 216,674 | 1.1% |
| everything else | ~143,700 | 0.7% |

## 4. Known traps, with concrete examples

### 4.1 Two group encodings, both normal

`chromatic:assertion:torus:2:Z:u:1` is
`{"state":"exact","plain":"Z + Z","free_rank":2,"torsion_orders":[]}`.
`chromatic:assertion:torus:2:F2:u:1` is
`{"state":"exact","plain":"F2^2","dimension":2}`.

A single nullable `free_rank` column loses the field dimension; a single
nullable `dimension` column loses the integral rank and torsion. A schema that
infers "field" from `torsion_orders == []` is wrong, because an integral group
with no torsion also has `[]`. The distinction is the presence of
`free_rank`/`torsion_orders` versus `dimension`, and it must be stored, not
inferred. Row counts: 1,562 integral vs 9,372 field in homology; 758 vs 4,788
in cohomology.

### 4.2 Coverage is a region, not a cutoff

`point` has coverage
`{"kind":"complete_finite_cw","computed_through_degree":0,"upper_vanishing_starts_at":1}`.
`sphere:1` (the circle) has the same kind with `1` and `2`.
`sphere:0` also has `0`/`1`; `matching_complex:5` has `1`/`2`.

A naive query `computed_through_degree >= 2` returns **190 of 194** spaces and
silently drops the point, `S^0`, `S^1`, and `M_5`. The correct test is
`computed_through_degree >= d OR upper_vanishing_starts_at <= d` (after checking
that the vanishing claim applies to the requested degree and coefficient). All
194 spaces are complete through degree 2 by that test, not 190.

The second half of the trap: coverage is per **space**, not per coefficient,
and it is also duplicated per **ring record**. Six spaces have complete
homology through their dimension and zero cohomology records. An empty
`cohomology` array means "no ring recorded", never the zero ring.

### 4.3 Duplicate ring records are sources, not conflicts

`torus:2` has **12 ring records over 7 coefficients**: five literature records
(`Q`, `F2`, `F3`, `F5`, `F7`, all `human_review_pending`) and seven computed
records (`Z`, `Q`, `F2`, `F3`, `F5`, `F7`, `F11`, all `imported_unreviewed`).
The five coefficients present twice are `Q`, `F2`, `F3`, `F5`, `F7`.

They are independent assertions, not duplicates to merge. The literature
record has generators `a`, `b`; the computed record has `x1_1`, `x1_2`;
both describe the exterior algebra. The build checks only that their **additive
groups** agree (`check_corroborating_records()`:
`homology_db/cohomology_rings.py:457`). It does **not** compare multiplication
tables. A unique constraint on `(space_id, coefficient, convention)` would
reject the real corpus. `computed_rings.corroborated_slots` has 60 entries
(12 spaces × 5 coefficients), so the duplication is broad, not a torus
accident.

### 4.4 Single computation system per space

Every one of the 194 spaces has exactly **one distinct `algorithm_id`**, one
model, and one evidence record. 146 spaces have **zero** computation runs.
`torus:2` has one computation run (`chromatic:computation:torus:2`) and one
citation; the `reliability` prose says
`exact_owned_computation_with_cited_family_cross_check`, but no second
algorithm or run exists to substantiate the "cross-check".

`brieskorn_sphere:2:3:7` has three citations (engine, cohomology-tables, Lutz)
and a single `cohomology-tables-import:…` algorithm ID. Counting distinct
citations would overstate the number of independent computations. Counting
`algorithm_id` gives one everywhere, including the 145 external spaces whose
algorithm IDs are per-space import labels around the same OSCAR run.

### 4.5 Other representation traps found

| Trap | Concrete evidence |
|---|---|
| Model IDs lie about kind | 147 `finite_simplicial_complex` models have IDs beginning `cw:`; only `kind` distinguishes them |
| `equivalence_kind` is a constant, not a claim | all 194 `properties` say `homeomorphic_cw_model`; `_base_spec()` hardcodes it, including for unshipped triangulations |
| Family prose duplicated per space | 19 distinct summaries/relevances across 194 spaces; `space.summary == section.summary` for all 194 |
| Empty sections | 28 sections, 19 non-empty; the 9 empty ones account for 17 of the 19 exclusions from the 213-space build, and only implicitly |
| Stale snapshot prose | `snapshot_name` says 212, `scope_note` says 51, `conceptual_space_count` says 194, `CURATED_SPACE_COUNT` says 213 |
| `materialized_through_degree: 24` | all 194 shipped spaces have max degree 8; 24 belongs to infinite finite-type specs that were excluded |
| `primary_atlas_eligible` | `true` for all 194; storing it as a per-space column adds no information |
| `characteristic` | derivable from `coefficient` (0 for `Z`/`Q`, prime for `Fp`); 1,374 duplicated values |
| `presentation.plain` / `group.plain` | derived display strings, not independent facts; 10,934 group display strings plus 1,159 presentation objects |
| `raw` duplicates 28.8% of the document | `raw.homology_responses` alone is 4.87 MB |
| Two model catalogues | `computed_rings.models` has 11 checked-in triangulations; `space.models` has 194 entries, 145 of them identified-only. `klein_bottle` is `not_applicable` with no artifact in `space.models`, but `computed_rings.models` gives it `corpus/computed-rings-v1/triangulations/klein_bottle.json` with a hash |
| One evidence per space | all 10,934 homology rows point at the same space-level evidence; no degree-level provenance |
| `computed_rings.models` and `space.models` can drift | the former is built from `manifest["models"]`, the latter from `imported_models()`; only the latter is used by pages |

## 5. What cannot be determined from the repository

These are stated as gaps, not inferred values.

1. **The homology convention.** `homology_conventions` is `[]`,
   `homology_convention` is `null`, and every row says
   `not_recorded_in_database_schema`. The atlas does not encode grading,
   augmentation, the exact reduced/unreduced definition, or empty-space
   behaviour. The boolean `reduced` is the only convention information.
2. **Per-record review.** No homology row or evidence record has a review state,
   reviewer, or review timestamp. `release_status` is one corpus-wide string.
   The atlas cannot say whether any individual mathematical claim was reviewed.
3. **Independent verification of imported computation.** 145 models are
   `identified_only`: the facet list is not shipped, only a hash. For those,
   the repository cannot re-derive homology or cup products. ADR 0005 says
   exactly what is and is not checked; the atlas records the conclusion but not
   the checking transcript.
4. **What `equivalence_kind: homeomorphic_cw_model` asserts.** It is a
   hardcoded constant, with no model-to-space relation record, no certificate,
   and no evidence reference dedicated to the equivalence. It may be true; the
   document does not show why.
5. **Citation-to-degree attribution.** Evidence is space-scoped. A space with
   one citation and six homology rows cannot say which row the citation
   supports. `citation` and `locator` are concatenations of the citation array.
6. **Whether duplicate ring records agree multiplicatively.** The build
   compares additive groups only. `torus:2`'s literature and computed `F2`
   records have different bases and products; the document does not state
   whether the products are equal after a change of basis, and the validator
   does not check it.
7. **Why the shipped count is 194.** The atlas states an eligibility rule and
   shows 194 spaces, 28 sections, and 9 empty sections. Comparing manifest
   instance counts with shipped IDs suggests 213 − 194 = 19 exclusions: 17 in
   the nine infinite finite-type families, plus the octonionic Cayley plane and
   the 3-weight lens `L(3;1,1,1)`. The document itself does not list the
   excluded IDs or state the reason per ID, and I did not rebuild the database
   to confirm the list. `snapshot_name` (212) and `scope_note` (51) disagree
   with all three counts.
8. **Whether torsion lists are canonical.** `torsion_orders` is an ordered list
   of invariant factors. The atlas does not state sorting rules, whether
   repeated orders are distinguishable, or whether the order is stable across
   rebuilds. The database has `primary_summand`, but it is not exported.
9. **Whether the corpus contains any non-exact state.** It does not: all 10,934
   homology rows and all 1,374 ring records are `exact`. The uncertainty
   vocabulary is defined in code and the spike, but the corpus cannot
   demonstrate its intended rendering or query semantics.
10. **What `representatives_state` and `induced_maps_state` mean
    operationally.** The values are fixed strings
    (`exact_or_explicit_not_computed:…`, `identity_only;nonidentity_not_computed`)
    with no enumerated meaning or machine-readable structure.
11. **Relation completeness.** There are 88 relations of three types. Nothing
    states that this is the complete relation set for the corpus, or that every
    connected-sum decomposition is represented. 100 relations are declared in
    the manifest; 12 are dropped by target filtering with no record of the drop.
12. **Spectrum acceptance.** The spectra are a `public_review_preview` with 49
    `imported_unreviewed` records. The atlas contains no acceptance record, no
    reviewer, and no stabilization relation to any Conceptual space.
13. **Definition authorship and review.** Definitions have a revision and a
    snapshot selection, but no author, date, or review state.
14. **Build provenance per record.** The snapshot binds one source commit and
    one input hash for the whole document. Individual records do not carry the
    commit at which they entered, and there is no editorial event ledger.

## 6. Fields to keep and fields to drop

This is the one-page decision input. "Keep" means the field carries information
that cannot be reconstructed from other kept fields. "Drop" means derived,
constant, duplicated, or dead in this corpus.

### 6.1 Keep

| Field or field group | Reason |
|---|---|
| `space.id`, `space.slug` | Stable identity and route; both are used by relations, evidence, rings, and downloads |
| `space.name.plain`, `space.name.tex` | Two distinct display forms; TeX is generated by a rule that is not stored elsewhere |
| `space.aliases` | Search and `resolve_subject` depend on them |
| `space.parameters` | Family-instance data (genus, n, weights, volume); not recoverable from the ID for imported models |
| `space.taxonomy.family`, `taxonomy.tags` | Corpus tier and query facets; 43 distinct tags |
| `space.infinite_finite_type` | Changes the coverage semantics; currently false but required for the schema to admit finite-type spaces |
| `properties.dimension`, `properties.connected_components` | Typed mathematical facts used by queries and validation; promote to columns |
| `homology_coverage.kind`, `computed_through_degree`, `upper_vanishing_starts_at` | The completeness region; a cutoff cannot replace it (see §4.2) |
| `homology.assertion_id` | Stable identity; referenced by `derivation.input_assertion_id` |
| `homology.theory`, `homology.coefficient_ring`, `homology.reduced`, `homology.degree` | The slot. Without all four, rows collide |
| `homology.convention_state` | The only stored denial that convention data exists; keep until a real convention record replaces it |
| group encoding marker plus `free_rank`/`torsion_orders` **or** `dimension` | The two legitimate group shapes; store the discriminator explicitly (§4.1) |
| `homology.knowledge_state`, `homology.value_scope` | Required to avoid turning absent or partial data into zero; currently constant but semantically load-bearing |
| `homology.evidence_ids`, `homology.computation_ids` | Per-assertion provenance links; 8,678 rows have no computation, which is information |
| `homology.derivation` | Marks the 1,562 Q rows as derived rather than sourced |
| `cohomology.record_id`, `space_id`, `coefficient` | Ring identity and slot; multiple records per slot are legitimate |
| `cohomology.theory`, `convention`, `knowledge_state` | Ring semantics; `convention` is `unreduced` for every record but must be explicit |
| `cohomology.groups` | Additive groups; the basis-only alternative loses torsion degrees |
| `cohomology.coverage` | Per-ring completeness, independent of space coverage |
| `cohomology.sources`, `cohomology.provenance` | Literature vs external engine, review state, engine/version, model hash, locator |
| `cohomology.algebra.kind`, `unit`, `multiplication`, `basis`, `generators`, `products`, `relations` | The ring itself; products and relations are sparse but authoritative |
| `cohomology.presentation.notes` | Human commentary on basis choice and product conventions; not derivable from the table |
| basis `id`, `degree`, `order`, `powers` | `order` is the only place torsion appears in a ring basis; `powers` is the literature monomial encoding (145 entries) |
| `model.id`, `space_id`, `kind`, `status`, `construction`, `cell_degrees`, `attaching_map`, `boundary_formula`, `chain_sha256`, `model_scope` | Model identity, presentation, and the calculation certificate |
| `model.artifact_path`, `artifact_sha256`, `redistribution` | Licence and verifiability gate; 145 identified-only models depend on it |
| `evidence.id`, `space_id`, `model_id`, `kind`, `algorithm_id`, `chain_sha256`, `citations`, `reliability`, `release_status`, `computation_sketch`, `representatives_state`, `induced_maps_state` | Provenance record; `kind` and `chain_sha256` bind it to the model |
| `citation.id`, `authors`, `title`, `year`, `url`, `source_kind`, `role`, `locator` | Citable source identity and the only role/locator data |
| `computation.id`, `evidence_id`, `algorithm_id`, `input_sha256`, `parameters`, `output_scope`, `status` | The only local reproducibility record; 48 rows |
| `relation.id`, `source_id`, `type`, `target_id`, `evidence_ids`, `detail` | Typed, directed, evidenced relation; no substitute |
| `section.id`, `label`, `summary`, `chromatic_relevance`, `conceptual_space_ids` | Navigation and family prose; move per-space copies up here |
| `definition.id`, `term`, `body`, `scope`, `assertion_evidence`, `revision`, `selected_for_snapshot_id` | Editorial exposition with an explicit non-evidence marker |
| `teaching` entry fields and comparison fields | Curated textbook trail; not reconstructible from homology rows |
| `family_rules.rules[]` fields, especially `evaluator_sha256`, `content_sha256`, review arrays | Versioned symbolic claims; the evaluator hash is the binding |
| `spectrum.id`, `slug`, `name`, `object_kind`, `module`, `review_state`, `provenance_ref` | Identity, stable module, review state |
| module `module_type`, `basis`, `actions`, `completeness`, `basis_version`, `content_sha256`, `source_*`, `review_state` | The Steenrod data and its completeness claim |
| `snapshot.snapshot_id`, `schema_version`, `source_commit`, `source_inputs_sha256`, `source_database_sha256`, `manifest_sha256`, counts | Release identity and reproducibility |
| `classical` / `computed_rings` catalogues | Corpus-level review state, record counts, source lists, content hashes |
| `computed_rings.corroborated_slots` | The explicit record of duplicate ring slots (60) |
| `computed_rings.homology_confirmed_against_owned` | The explicit record of 1,358 cross-checks |

### 6.2 Drop

| Field or field group | Reason |
|---|---|
| `raw` (all six fields, 5.7 MB) | Duplicates `homology`, `evidence`, `models`, `citations`, `coverage`, and `aliases`; no unique information |
| `raw.homology_responses` (4.87 MB) | 12 tool responses per space repeating the same groups |
| `raw.evidence_response` | Repeats evidence, model, references |
| per-space `summary`, `chromatic_relevance` | 19 distinct values copied onto 194 spaces; move to `section` |
| `properties` array wrapper and `equivalence_kind` | Fixed triple with a hardcoded, unproven constant; replace with `dimension`/`components` columns and a real model assertion if needed |
| `data_quality` | All 194 are `valid` with empty arrays; keep as a build check, not stored data |
| `primary_atlas_eligible` | All 194 true; derive from the import/provenance join |
| `space.kind` | Constant `"conceptual_space"`; table identity already says it |
| `homology.coefficient_system` | `"constant:" + coefficient_ring`; no local systems exist |
| `homology.group.plain`, `cohomology.presentation.tex`, `cohomology.presentation.plain` | Derived display strings; regenerate with `presentation_strings()` / the display formatter. Keep `presentation.notes`, which is authored commentary |
| `homology.homology_convention` (null) + constant `convention_state` | Replace with a real convention reference when available; until then keep one explicit "not recorded" marker, not two fields |
| `cohomology.characteristic` | Derivable from `coefficient`; 1,374 duplicated integers |
| `evidence.citation`, `evidence.locator` | Concatenations of `evidence.citations[].title` and `.locator` |
| `model.name` | `"Standard CW model for " + space.name.plain` |
| `model.cell_formula` | Null in all 194 models |
| `computed_rings.models` | A second, partial model catalogue (11 checked-in triangulations); unify with `space.models` |
| `cohomology_rings.schema_version` per record | One value for all 1,374 records; store at table level |
| `cohomology.presentation` as authoritative data | 1,159 derived strings; keep only as a cached display if needed |
| empty `sections` | 9 empty sections; keep a family catalogue if navigation needs them, but do not emit empty membership arrays as corpus structure |
| `snapshot.scope_note` | Stale prose ("Fifty-one named CW spaces"); replace with derived counts |
| `snapshot.materialized_through_degree` | 24 does not apply to any shipped space; belongs to per-record coverage if infinite finite-type spaces return |
| `snapshot.spectrum_source` | Large build-time blob (15 fields plus nested archives) with no per-record use; keep in release metadata outside the query model |
| download `payload` and `manifest` | Regenerable from the module and exporters; keep in a download cache, not the core record |
| empty `review` arrays (`human_reviews`, `scoped_human_reviews`, `review_history`) | Empty in this corpus; keep the columns for the append-only model but do not treat empty as "reviewed" |

### 6.3 Two changes the schema must make, implied by the keep list

1. **Split the group value into a discriminated shape.** Store
   `encoding ∈ {integral, field_dimension}` with `free_rank`/`torsion_orders`
   or `dimension`, and a `CHECK` that forbids the other shape. Do not use one
   nullable rank column.
2. **Store coverage as a region, not a scalar.** At minimum
   `(materialized_from, materialized_through, vanishing_from)` with the last
   nullable, and keep it per subject + theory + coefficient + convention. The
   current data always has `materialized_from = 0`, but the type must not
   assume it.

## Appendix: extraction check

The counts above come from the bootstrap in `dist/atlas.html`, not the 20-space
fixture. The fixture and the full document differ by an order of magnitude:

| Quantity | 20-space fixture | 194-space atlas |
|---|---:|---:|
| Spaces | 20 | 194 |
| Homology assertions | 1,078 | 10,934 |
| Cohomology rings | 190 | 1,374 |
| Cohomology groups | 724 | 5,546 |
| Models / evidence | 20 / 20 | 194 / 194 |

The fixture is structurally clean (0 errors, 0 warnings per
`spikes/data-contract/README.md`). That result is not evidence about the full
corpus; this audit is the full-corpus check. No file other than this document
was modified, and `dist/atlas.html` was not rebuilt.
