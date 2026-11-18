# How mathematical databases encode variable-length invariants

Date: 2026-11-18
Status: primary-source survey by inspection of published schemas and data files.
Answers ticket #32 (`wayfinder: v0.1 atlas plan`, #17). It decides no product
behaviour; it feeds the schema choice that #20 and #23 depend on.

Sources examined: **Typelake** (SciType schemas and finite-poset collection plan),
**LMFDB** (psycodict backend docs and live API records), **π-Base** (data
repository, compiled artifact, and TypeScript schemas), **KnotInfo** (download
page, upstream asset repository, and the `database_knotinfo` CSV mirror), and
**OEIS** (submission/format documentation and a live b-file).

Method: every claim below comes from a file or API response that was actually
fetched on 2026-11-18, not from a landing page. Where a schema is not published,
or a site refused to serve, that is recorded in [Could not verify](#could-not-verify)
rather than inferred.

## The short answer

1. **Nobody encodes a graded invariant as one column per degree.** The closest
   is LMFDB, which uses a Postgres **array column** (`integer[]`) inside one
   object row — a shape D1 cannot offer and which has no column-count problem
   because the array is one column. Typelake uses a **degree-keyed map inside
   the object record**. KnotInfo is the only wide table, and its widths come
   from *distinct invariants*, not from degrees.
2. **The variable-length part is usually stored twice: once canonically, once
   for querying.** Typelake's TypeLake/TypeBase split (immutable batch → frozen
   catalogue), LMFDB's clone-build-swap reload, π-Base's git data → compiled
   blob, and OEIS's entry → b-file are four versions of the same layering. The
   relational rows are a *derived index*, not the record of record.
3. **Absence is never a zero anywhere.** All five sources distinguish a real
   `0` from "no value". They differ in how much of the distinction they keep:
   π-Base keeps one bit (a trait exists or does not), KnotInfo keeps none
   (empty string conflates not-computed with not-applicable), LMFDB keeps
   SQL `NULL` versus an empty array, Typelake distinguishes "field absent",
   `{"status": "n/a"}`, and a completeness certificate.
4. **Provenance is per value only where a human wrote the value.** π-Base's
   per-trait `refs` is the high-water mark; Typelake deliberately moves to
   batch-level provenance and warns against multiplying identical metadata
   "across millions of scalar facts"; LMFDB has no per-value provenance in the
   records I inspected.
5. **A cap is a delivery decision, not a mathematical one.** OEIS caps inline
   terms at "at most three lines … a carry-over from the days when the database
   was on punched cards" and overflows to a b-file. That is the most honest
   precedent for any cap we adopt, and it is explicitly *historical*, not
   principled.

---

## 1. Typelake — `tertius-ai/typelake`

<https://github.com/tertius-ai/typelake> ·
<https://github.com/tertius-ai/typelake/tree/main/schemas> ·
<https://github.com/tertius-ai/typelake/blob/main/ARCHITECTURE.md> ·
<https://github.com/tertius-ai/typelake/blob/main/collections/finite-posets/PLAN.md>

Typelake (with its SciType schema directory and TypeBase catalogue layer) is the
only source here that is designing *for our exact problem*: finite spaces,
their models, and derived homology. Two documents matter: the `schemas/*.yaml`
contracts and the finite-poset plan.

### Finite topological spaces and their invariants

There is **no finite-topological-space type**. The directory has 26 schemas —
`FinitePoset`, `SimplicialComplex`, `ChainComplex`, `AbelianGroup`,
`GradedAlgebra`, `Provenance`, `CompletenessCertificate`, `Erratum`, … — and
finite spaces appear only through their combinatorial models:

- `FinitePoset` is `covers` (a transitively reduced DAG) plus cheap structural
  invariants and `homology` of its order complex.
- `SimplicialComplex` is `facets`, plus `f_vector`, `euler_char`, and
  `homology` of the complex.
- `ChainComplex` is `base`, `bottom_degree`, `ranks: [int]`, and
  `differentials: [Matrix]`, plus `homology`.

The two types point at each other with `face-poset` and `order-complex-of`
relations, with the note that "Neither is a bijection, so both are relations
rather than one type wearing two hats." Identity is over defining data only;
homology is never part of the identity.

### Where the variable-length data lives

**In the object record, as a degree-keyed map.** From `2608.0018`:

```yaml
homology:
  policy: derived-expensive
  inputs: [n, facets]
  type: "{int: scitype:2608.0010}"   # AbelianGroup, by degree
  convention: [homology-unreduced]
```

and from the finite-poset `PLAN.md` record sketch:

```yaml
values:
  dimension: 1
  f_vector: [8, 8]
  integral_homology:                     # unreduced homology
    0: {rank: 1, invariant_factors: []}  # Z
    1: {rank: 1, invariant_factors: []}  # Z
```

So the physical shape is a nested, unbounded JSON/Parquet value keyed by
integer degree, inside a row whose unit is "one coherent object". There is no
invariant table and no per-degree row. The architecture states the rule
explicitly:

> The default unit is one coherent row produced by one computation bundle, not
> an entity-attribute-value row for every scalar.

The repository's `record-model/` directory — the older design with one
`fact` per scalar and provenance on every value — is labelled **"Legacy"** and
retained only as migration input: "New collection work must follow
`ARCHITECTURE.md` and must not add dependencies on the global `scitype:`
registry or a universal fact-per-scalar envelope." That is a project retreating
from EAV after trying it, which is the most useful thing in the directory.

### Cap

**No numeric cap.** Arrays are `"[int]"`, `"[[int]]"`, `"[decimal]"`; maps are
`"{int: AbelianGroup}"`. Nothing in `format.json` or the schemas limits their
length. The nearest thing to a cap is a *declaration requirement*: a type whose
defining data is a truncation of something infinite must carry a `sufficiency`
check "without [which] such a type cannot claim a complete canonicalization".
Truncation is legal; pretending it is not is not.

Beyond the data, truncation is tracked by `CompletenessCertificate`: a
`region` (a conjunction of `{field, op, value}` atoms), a `claim`
(`complete | sampled | none`), `expected_count` versus `observed_count`, and an
`extremal` object. The region language is deliberately weak so "a query must be
able to intersect its own filter with the certificate set mechanically".

### Absence vs zero

Three distinct states, and no fourth:

- **Field absent** — nothing was asserted. The record is readable but
  incomplete; the conformance vectors include a `missing-defining` case and a
  `defining fields absent` problem.
- **`{"status": "n/a"}`** — not applicable, "which must not count against
  coverage as though it were unknown".
- **A completeness claim** — what is known to be *missing*, with its region.

Zero is just a value (`rank: 0`, `invariant_factors: []`). An empty
`invariant_factors` list means "free abelian", not "unknown".

### Provenance

**Per field group in the current target model, per fact in the legacy one.** The
current record sketch has two envelopes, `provenance.primary` and
`provenance.derived`, each carrying source, agent + version, rigor level and
assumptions, `origin` (required for primary fields) or `recreate`
(language + code, required for derived fields), optional oracle agreement, and
a timestamp. `Rigor.level` is
`machine-certified | unconditional | conditional | heuristic | unverified`.

Batch provenance is the default: "A generator normally computes many rows under
one code revision … Per-row or per-column overrides are available only where
provenance or rigor actually differs. We do not multiply identical metadata
across millions of scalar facts."

### Versions and migrations

The strongest model of the five, and it separates three things that are easy to
conflate:

- **Schema lineage is permanent.** `id: scitype:2608.0020` never changes and
  its defining fields never change; `version: v1` increments; `supersedes`
  points at a predecessor.
- **Consumers must read every version ever written.** From the fact schema:
  "An append-only log accumulates versions forever; readers must handle every
  version ever written."
- **Contract versioning is not identity versioning.** `ARCHITECTURE.md`:
  "adding a derived column changes the record contract but not object identity;
  changing the canonical bytes changes the content-id scheme and requires an
  explicit migration or equivalence map; changing a convention changes the
  meaning of a column and therefore requires a new column or contract version,
  never a silent reinterpretation."

Accepted batches are immutable; a correction is a new batch that names what it
supersedes, and both stay readable. `Erratum` "never modifies a volume's data
files. It is rendered on the object's page within that volume."

### What to take

- Homology is **derived data with a `recreate` recipe**, not primary data.
- Truncation must be declared as a region with counts, never implied by where
  rows stop.
- A convention change is a new column/contract version, never a reinterpretation
  of existing values.

---

## 2. LMFDB

<https://github.com/LMFDB/lmfdb> ·
<https://github.com/roed314/psycodict/blob/main/DataManagement.md> ·
<https://github.com/roed314/psycodict/blob/main/Versioning.md> ·
<https://www.lmfdb.org/api/ec_curvedata/?_format=json&_limit=1> ·
<https://github.com/LMFDB/lmfdb/blob/main/lmfdb/classical_modular_forms/download.py>

LMFDB's per-table DDL is not in the repository: psycodict reconstructs table
objects from the database's own `meta_tables` on connection, so the schema is
published as a live database, not as a migration file. The record shapes below
are from the live API and from the query code, which is the authoritative
consumer.

### Where the variable-length data lives

**Postgres array columns inside a wide object row, with satellite tables for
bulk per-object data.** One `ec_curvedata` record returned:

```
ainvs                array   [0,-1,1,-7820,-263580]
jinv                 array   [-52893159101157376,11]
bad_primes           array   [11]
isogeny_degrees      array   [1,5,25]
torsion_structure    array   []
serre_invariants     array   [[11,12,1]]
```

psycodict's `create_table` takes exactly this as a column type:
`{"integer": ["radius"], "text": ["label"], "integer[]": ["center"], "jsonb": ["props"]}`,
and its docs list "the array forms (`integer[]`, `numeric[]`, …)" among the
common types. Arrays have no declared length.

For genuinely long per-object sequences, LMFDB splits into a **separate table
keyed by the object** rather than a longer row. `mf_newforms` carries a
`traces` array; the API table list also exposes `mf_hecke_traces`,
`mf_hecke_charpolys`, `mf_hecke_cc`, `mf_hecke_lpolys`, `mf_hecke_nf`, and
`maass_newforms_coefficients`. This is the same move as our
`invariant_factor`/`primary_summand` child tables, one level up.

### Cap

**None on the array or on the table width.** The caps that exist are on
*delivery*: `download.py` says "We limit downloads of traces to %s forms", and
`resort()` is a documented no-op because in-place resorting "was found to stall
replication and to not persist correctly on disk". Renumbering is done by
dump-and-reload.

The real binding constraint is the row: Postgres TOAST handles large values,
and psycodict imports are file-oriented (`COPY` of a header-described text
file). Nothing in the model says "stop at degree N".

### Absence vs zero

**SQL `NULL` is "not computed"; an empty array is a value.** In the record
above, `torsion_structure: []` and `torsion: 1` describe a curve with trivial
torsion — a real mathematical zero — while the download code does:

```python
traces = db.mf_newforms.lookup(label, projection=['traces'])
...
elif traces.get('traces') is None:
    return abort(404, "We have not computed traces for: %s" % label)
```

There is no sentinel integer for "unknown" in the columns inspected, and no
"unknown" row: a column is either present or `NULL`.

Completeness is separate again, in `lmfdb/utils/completeness.py`, and is a
**tri-state answer per query region**, not per value: `results_complete`
returns `True`/`False`/`None`, where `None` means "the table has not
implemented completeness guarantees, or the check could not be carried out".
A failure of the completeness machinery is downgraded to "unknown" and "We
never report `True` in that case."

### Provenance

**Per table/section, not per value.** The full key list of an elliptic-curve
record contains no `source`, `ref`, `credit`, or `version` field; the section
has a "Source and acknowledgments" page and per-invariant knowls. This matches
the earlier finding in `docs/research/math-database-ux-survey.md`: "The
Properties table has no per-row source … a reader cannot ask 'who computed
*this* rank?' from the table."

Versioned **definitions** do exist: the knowl backend stores `authors`,
`last_author`, `timestamp`, `title`, `status`, `source`, `source_name`, review
fields, and keeps history/diff pages. That is provenance for the *concept*, not
for the invariant value.

### Versions and migrations

**Clone-build-swap with a retained backup, plus an explicit format stamp.**

- `reload()` clones the live table to `name_tmp`, `COPY`s the new file, rebuilds
  indexes/constraints from `meta_indexes`/`meta_constraints`, then renames live
  to `name_old<n>` and temp to live. A failed load leaves the original
  untouched. `reload_revert()` swaps back; `cleanup_from_reload()` drops the
  backups.
- `update_from_file()` supports partial-column updates (a file with a subset of
  columns, keyed by label) and defaults to the same clone-and-swap path, so even
  a column update is revertible.
- `add_column` then `rewrite` is the documented way to add and populate a
  column; `reload(adjust_schema=True)` rebuilds a temp table from a file header.
- Metadata itself is versioned: `meta_tables`, `meta_indexes`,
  `meta_constraints` have `_hist` companions, and
  `meta_format(version, min_compat)` says how old a client the database still
  admits. Upgrading is explicit (`upgrade_metadata()`), never a side effect of
  connecting.
- The metadata export format (three header lines, `|` delimiter, `\N` nulls) is
  a compatibility surface: files written by one 1.x release load into any other.

### What to take

- Empty array ≠ `NULL` is the cleanest absence rule here, and D1 can express it
  as "zero child rows with an explicit state" — but only if the state is stored,
  which LMFDB does not need to do because it has `NULL`.
- Satellite tables are the precedent for our torsion child tables.
- `results_complete` returning `True`/`False`/`None` per region is the right API
  shape for "is this list of spaces exhaustive".

---

## 3. π-Base — `pi-base/data`

<https://github.com/pi-base/data> ·
<https://github.com/pi-base/data/tree/main/spaces> ·
<https://github.com/pi-base/web/blob/main/packages/core/src/Trait.ts> ·
<https://github.com/pi-base/web/blob/main/packages/core/src/Space.ts> ·
<https://pub-65041ca69d744da88ade13abd31ad834.r2.dev/refs/heads/main.json>

π-Base is the closest product in subject matter, and it answers a different
variable-length question: not "how many degrees?" but "how many properties?",
where the property set is open and each value needs its own justification.

### Where the variable-length data lives

**One file per (space, property) pair, compiled into one row per trait.** The
repository is a directory tree:

```
spaces/S000002/README.md
spaces/S000002/properties/P000052.md
spaces/S000002/properties/P000181.md
properties/P000001.md          # the definition of T0
theorems/T000001.md            # when/then logic
```

A trait file is frontmatter plus a proof:

```yaml
---
space: S000017
property: P000033
value: false
refs:
- zb: "0386.54001"
  name: Counterexamples in Topology
---
See item #5 for space #20 in {{zb:0386.54001}}.
```

The compiled artifact (`main.json`, 1.36 MB) is a set of flat arrays:
`spaces` (227), `properties` (249), `traits` (2,151), `theorems` (939), and a
`version: {ref, sha}` stamp. Each trait is
`{space, property, value, uid, description, refs}`. There is no per-space JSON
blob of properties, and no column per property.

### Cap

**None.** Adding a property means adding a file and recompiling; a space simply
has as many trait files as are proved. 2,151 traits over 227 spaces is the
current density.

### Absence vs zero

**One bit: the trait exists and is `true`, exists and is `false`, or does not
exist.** In `Trait.ts` the schema is literally `value: z.boolean()`; the
compiled artifact contains zero traits with a null value. Absence means
"unknown / not established by the data" — there is no stored representation of
"unknown", "not applicable", or "conflicting".

The price: π-Base cannot express "not applicable", "conflicting", or
"not computed but expected". Its answer to a three-valued world is to store only
the two-valued part and let the reader infer the rest.

### Provenance

**Per value, and it is the best of the five.** The trait file's `refs` sit
beside the value, and the body is the proof. 1,028 of 2,151 compiled traits
carry at least one ref; the rest are "by definition" style proofs. Definitions
(`properties/P000001.md`) carry their own `refs` independently of any space.

### Versions and migrations

Data is git; the authoritative copy is a commit. The compiled blob stamps
`version: {ref: "main", sha: "2ea0ba9…"}` so a consumer can cite exactly what it
read. IDs (`S…`, `P…`, `T…`) are permanent and are the join key across files.

Schema lives in `pi-base/web` as zod schemas
(`Space.ts`, `Trait.ts`, `Ref.ts`, `Theorem.ts`), so a shape change is a code
change plus a recompile, not a database migration. A type error in a data file
fails the compile.

Notably, **deductions are not materialised as traits**. `Trait.ts` has an
optional `proof: {theorems, properties}` field, but the compiled traits I
inspected do not carry it; the 939 theorems are data, and the reader applies
them. Derived facts stay derived.

### What to take

- Per-value `refs` are affordable when a human writes each value. They are not
  affordable when a program emits 11,000 values, which is why Typelake's
  batch-level default is the correct default for computed homology.
- "Absence is unknown" works only because every value is published by hand.
  If we copy it, we must not also let absence mean "outside the snapshot".

---

## 4. KnotInfo

<https://knotinfo.org/homelinks/database_download.php> ·
<https://github.com/knotinfo-org/assets> ·
<https://github.com/soehms/database_knotinfo> ·
<https://github.com/soehms/database_knotinfo/blob/main/create_knotinfo_csv.py>

KnotInfo is the wide-table case, and the one whose choices we should mostly
refuse. It is also the clearest demonstration that "invariants per object" and
"degrees per invariant" are different axes.

### Where the variable-length data lives

**One spreadsheet row per knot; one column pair per invariant; polynomial
values as text inside a cell.** The download page states the shape:

> KnotInfo invariants are kept in an Excel Spreadsheet. For each invariant,
> there are two columns: one has the value of the invariant, the other has
> possible links to references.

The `database_knotinfo` CSV mirror (generated by `read_excel` + `to_csv`)
confirms the physical layout: 248 pipe-delimited columns, i.e. **124 invariants
× 2**, for 2,979 knots. The header is
`name|name_anon|category|category_anon|…|homfly_polynomial|homfly_polynomial_anon|…`.
One row:

```
name = '3_1'
crossing_number = '3'
alexander_polynomial = '1-t+ t^2'
jones_polynomial = 't+ t^3-t^4'
homfly_polynomial = '(2*v^2-v^4)+ v^2*z^2'
```

Everything is a string. A polynomial of arbitrary degree is one cell; the
"vectorised polynomial" variants are separate columns holding coefficient
vectors, again as text.

Delivery is sharded by *kind of asset*, not by invariant count: the invariant
workbook (16 MB zipped), a separate "all polynomials" workbook (8 MB),
3D coordinates (46 MB), diagrams, grid diagrams, and PD notation through 16
crossings as one 382 MB text file. The website presents a per-knot page and
lets the reader hide "infrequently used invariants".

### Cap

**No cap on a value; the corpus is capped by crossing number** ("Select knots
by crossing number 3-8, 9, 10, 11, 12, 3-13"). 248 columns is far below Excel's
16,384-column limit, but it is **2.5× D1's entire 100-column budget** — a
KnotInfo-shaped table is not implementable on our target platform at all.

### Absence vs zero

**Empty string for absence, `"0"` for zero — and empty conflates not-computed
with not-applicable.** For the unknot (`0_1`):

```
crossing_number = '0'          # a real zero
signature = '0'                # a real zero
homfly_polynomial = ''         # empty, although the unknot's HOMFLY is 1
```

The empty HOMFLY cell cannot mean "does not apply" (it does apply) and cannot
mean "zero" (the polynomial is 1). So the single empty marker is ambiguous
between "not recorded" and "not applicable". There is no knowledge-state
column, and no per-invariant "computed through" field.

### Provenance

**Per record via a paired citation column — in principle.** The download page
describes the second column of each pair as "possible links to references",
which is a genuine per-value citation slot. In the CSV mirror the `_anon`
columns are mostly empty; for `name` the value is a diagram link
(`diagram_display.php?3_1`). So the slot exists and is sparsely used; the
authoritative provenance is the KnotInfo citation page, i.e. the dataset.

### Versions and migrations

**Dated snapshots, no migrations.** `database_knotinfo` exposes
`version()` (e.g. `21.07.15`) and its CI runs monthly, re-downloading the
upstream workbook and publishing a new release when the bytes differ. The
README warns that the workbook contains "columns that are not visible on the
web pages … The validity of the information in such columns cannot be
guaranteed. Also, there are plans to remove them in the future." A column can
therefore appear and disappear between releases with no per-object version and
no compatibility statement.

### What to take

- Wide tables are viable when the invariant set is *closed and small* (124) and
  every value fits in a cell. Ours is neither: degrees are open-ended, and one
  cell per degree would be one column per degree.
- Text-encoded polynomials are fine for a downloadable table and hostile to
  queries. Keep them for export only.
- The paired "value + citation" column is a real technique for a hand-curated
  wide table; it does not scale to computed values and it is not a substitute
  for a knowledge state.

---

## 5. OEIS — the extra source

<https://oeis.org/SubmitB.html> ·
<https://oeis.org/eishelp2.html> ·
<https://oeis.org/A000045/b000045.txt>

Why OEIS: it is the only source here that has an **explicit, enforced cap on
inline data plus a documented overflow route**. That is exactly the design
question a 100-column limit forces, and no other source answers it as directly.

### Where the variable-length data lives

**Two places: a bounded inline section in the entry, and an unbounded side file
keyed by index.** The inline `DATA` section holds "at most three lines of terms
(about 200 to 500 characters - a carry-over from the days when the database was
on punched cards)". The overflow is a **b-file**: plain text, one `n value` pair
per line, associated with exactly one sequence.

```
1 2
2 3
3 5
4 7
5 11
```

There is no column per index and no embedded JSON. The b-file is a sibling
artifact with its own name (`b000045.txt` for `A000045`) and its own link line
in the entry ("Table of n, a(n) for n=0..2000").

### Cap

**Yes, and it is explicitly historical rather than mathematical.** Inline terms
are capped by lines/characters; b-files are uncapped in principle, with a 10 MB
upload limit ("If your file exceeds that there will be no warning, but the file
will be broken"), and typical sizes of 100 / 1,000 / 10,000 / 20,000 terms,
"most common … 10000". The live Fibonacci b-file is 429 KB. Abstractly the
sequence is infinite; the file stops, and the *entry says so*.

### Absence vs zero

**Terms are explicit; incompleteness is a keyword, not a gap.** `0` is a term
like any other. Whether more exists is carried by editorial keywords:

- `fini` — a finite sequence;
- `full` — "the full sequence is given, either in the DATA section or in the b-file";
- `more` — "More terms are needed!";
- `hard` — "Next term is not known and may be hard to find";
- `unkn` — "Little is known; an unsolved problem";
- `dead` — erroneous or duplicated, with a pointer to the correct version.

The offset is part of identity: `Offset: 0,4` means the first term is at index
0 and the first term greater than 1 is at index 4. A b-file whose indexing
disagrees with the entry is rejected.

### Provenance

**Per record, plus per range within a file.** Each b-file is attributed to its
author in the link line, and extensions name ranges: "(terms 1..500 from Jon E.
Schoenfield, terms 501..1000 from Chai Wah Wu)". The computation program is
expected at the head of the file with `#` prefixes, "So that other people can
verify your work". The entry itself has author/created/edit metadata.

### Versions and migrations

No schema. Entries are edited in place with an edit history; b-files are
replaced and the credit line records who contributed which range. There is no
"version 2" of a sequence — the ID is permanent and the content accumulates.

### What to take

- A cap is acceptable **if and only if** the overflow exists and the record
  says where the data stops and why.
- Per-range credit is a cheap way to keep provenance honest when a long value is
  assembled by several contributors.
- "Offset must agree with the entry" is the analogue of our convention key: a
  shifted grading is a different value, not a conflict.

---

## Decision table

Verdicts are for the v0.1 read-only D1 atlas, not for every future layer.

| # | Decision | Verdict | Reason |
|---|---|---|---|
| 1 | One row per (space, theory, coefficient, convention, reduced, degree) | **copy** | The only shape D1 permits once degrees are open-ended; matches `homology_assertion` and keeps per-degree state/provenance honest. |
| 2 | A fixed-width table with ~1,000 degree columns | **reject** | Impossible on D1 (100 columns); also a free choice, not a mathematical requirement. See [D1 section](#constraints-forced-by-d1-vs-free-choices). |
| 3 | Degree-keyed JSON map in one column instead of rows | **reject** for the query store, **adapt** for the immutable snapshot | Typelake proves it is a clean canonical record; it makes "which spaces have Z/3 in degree 5" a full scan and hides state per degree from SQL. Store it as the archival form, index it into rows. |
| 4 | Child tables for the parts of a group (`invariant_factor`, `primary_summand`) | **copy** | LMFDB's satellite tables and Typelake's nested `AbelianGroup` agree that the composite value needs decomposing for query; ours is the relational form of the same fact. |
| 5 | Per-degree knowledge state with `exact / bounded / conjectural / unknown / not_computed / not_applicable` | **adapt** | Richer than any source (π-Base has 2 states, LMFDB has NULL, KnotInfo has none). Keep it, but see #7. |
| 6 | Empty string / empty array as the absence marker | **reject** | KnotInfo's empty HOMFLY for the unknot is proof that this conflates not-computed with not-applicable. Use the explicit state column. |
| 7 | Treat "no row for degree d" as zero | **reject** | All five sources stop rather than imply. Absence must resolve through a coverage/completeness claim, as in Typelake's certificate and LMFDB's `results_complete`. |
| 8 | Explicit zero rows only where the group is known to be zero | **copy** | LMFDB's `torsion_structure: []`, Typelake's `invariant_factors: []`, π-Base's `value: false`: a real zero is stored, never inferred. |
| 9 | A completeness claim with a region and a tri-state answer (`complete / sampled / none` or `True / False / None`) | **copy** | Typelake's `CompletenessCertificate`, LMFDB's `results_complete`, OEIS's `fini/full/more`. Our `completeness_assertion` should be the public answer to "is this list exhaustive", per region. |
| 10 | Store `unknown` as a row | **adapt** | Legal and useful (it records that a question was asked), but it must not be the only way absence appears. Glossary already says "Absence is a lookup outcome, not a stored assertion." |
| 11 | Batch-level provenance by default, per-value only where it differs | **copy** | Typelake's explicit rule; π-Base's per-trait refs are affordable only for hand-written values. Our 11k computed assertions must not each carry an identical citation blob. |
| 12 | Per-value citation for curated/literature values | **adapt** | Copy the π-Base pattern only for `derivation_kind = 'literature'`, where a pinpoint is already required. |
| 13 | Immutable canonical snapshot + derived query database, both published with a snapshot id | **copy** | Typelake (TypeLake → TypeBase), LMFDB (clone-build-swap), π-Base (git → compiled blob), OEIS (entry → b-file). This is the single most transferable idea. |
| 14 | A wide table of distinct invariants (KnotInfo shape) | **reject** | 248 columns; no per-value state; text-encoded values. It answers a different question. |
| 15 | Text-encoded polynomials/group descriptions in the query table | **reject** in SQL, **adapt** in export | Queryability is the point of the atlas; keep the human-readable form in the download, as we already do with `plain`/JSON. |
| 16 | Errata as new records that name what they supersede | **copy** | Typelake's `Erratum` never edits the published volume; LMFDB keeps `name_old<n>`. Our append-only migrations already have the mechanism. |
| 17 | Schema version stamp with a minimum-compatible-reader field | **adapt** | psycodict's `meta_format(version, min_compat)` is the mature version; `schema_migration` plus a snapshot id is enough for a read-only build, without claiming forward compatibility we do not test. |
| 18 | One coherent row per object (Typelake's strict default) | **adapt, do not copy literally** | Typelake can afford it because homology is a nested value; in SQL the unit of provenance and state is the degree slot. Typelake itself allows per-row overrides where provenance differs. |
| 19 | Derive deductions at read time instead of storing them | **copy** | π-Base ships 939 theorems as data and does not materialise them as traits; Typelake marks expensive results `derived-expensive` with a `recreate` recipe. |
| 20 | Dense materialisation of every degree (zeros included) | **reject** | Unbounded for infinite finite-type spaces; coverage + explicit zeros carries the same information without inventing rows. |
| 21 | Download-time / result-size caps distinct from storage caps | **copy** | LMFDB limits traces downloads; OEIS caps b-files at 10 MB. D1's 50 MB result cap makes this mandatory anyway. |
| 22 | Changing a convention reuses the same rows | **reject** | Typelake: "changing a convention changes the meaning of a column and therefore requires a new column or contract version, never a silent reinterpretation." Our convention key already enforces this. |
| 23 | A cap declared with its reason in the record | **copy** | OEIS labels its 3-line cap as punched-card history. If we cap degrees or payloads, the record must say so and say why. |

---

## Constraints forced by D1 vs free choices

The point of this section is to stop a platform limit from hardening into a
design principle, and vice versa.

### Forced by D1

Source: `docs/research/cloudflare-d1-limits-v0.1.md`, from D1 Limits.

| Constraint | Consequence for this design |
|---|---|
| **100 columns per table** | No column per degree; no 1,000-column table; even a KnotInfo-style 248-column table is impossible. Degrees must be rows. |
| **100 bound parameters per query** | A builder cannot bind a whole degree range in one statement; insert/batch in chunks, or build one statement per row group. |
| **2,000,000 bytes per row/string/BLOB** | A whole-space JSON blob could exceed a row for a large ring or a long degree range; the snapshot must live outside D1, not inside one cell. |
| **50 MB per query result** | Bulk reads must page; "return the whole corpus" is not an option. |
| **5,000,000 rows read/day (Free)** | A per-space fan-out or an unindexed scan per page is the binding risk; index `(degree, coefficient)` and `(space)` as the spike schema does. |
| **Unlimited rows per table** | The row count is not the scarce resource; the column count and read budget are. |
| **No documented max rows per query** | Paging is a courtesy, not a correctness guarantee; do not encode semantics in "the first N rows". |

### Genuinely free (do not blame D1)

| Choice | Why it is free |
|---|---|
| Rows-per-degree **versus** one JSON column per space | D1 is SQLite: JSON text is storable (whether JSON1 functions are compiled in is unverified — see below). Both shapes fit; we choose rows for query. |
| One table **versus** satellite tables for torsion/summands | 100 columns is plenty for either; LMFDB and Typelake differ here for reasons of query and identity, not platform. |
| Storing `unknown` rows **versus** relying on coverage + absence | Both fit. The choice is about ambiguity, not limits. |
| Per-value provenance **versus** batch provenance | Both fit; the constraint is human effort and honesty, not D1. |
| A cap at 100 / 1,000 / 24 degrees | Any cap fits. The number is editorial; if adopted it must be declared as a truncation, with a reason. |
| Text-encoded values **versus** normalized values | Both fit. Text costs queries, not storage. |
| Dense zeros **versus** sparse rows | Both fit until the space is infinite; then only sparse + coverage is honest. |

### The 1,000-column proposal specifically

Gabriel's fixed-width ~1,000-column table is **not implementable on D1** (100
columns), so it cannot be the plan regardless of its merits. It is also worth
recording that it was never a mathematical requirement: the same proposal would
be legal in a local SQLite file (whose default column limit is 2,000), which is
exactly the trap this section exists to name — a number that is legal on one
engine and forbidden on the target engine is a portability decision, not a data
model.

---

## What this means for rows-per-degree

**The plan survives.** No source used a column per degree. LMFDB and Typelake
store the graded value as an array or a nested degree-keyed map; π-Base and
OEIS use one row/file line per item; KnotInfo's wide table has one cell per
*invariant*, but it has no degree axis at all. On D1, rows are the only shape
available, so the plan is both correct and forced.

Three things must accompany it, or the rows will lie:

1. **Absence must be resolved by coverage, not by the end of the rows.** A query
   that finds no row in degree 7 must consult a completeness/coverage claim for
   the region before returning `0`. All five sources stop at the end of their
   data; only Typelake's certificate and LMFDB's `results_complete` attach a
   machine-readable statement about what that stopping means. We have
   `completeness_assertion`; it must be part of the *answer path*, not a side
   table.
2. **Do not let rows-per-degree become EAV-per-scalar.** Typelake tried
   fact-per-scalar and retreated. The degree row is the unit of state and
   provenance; the group's internal parts are child rows only because torsion
   queries need them. If a future field is only ever read with its parent and
   never filtered, it belongs in the parent row (or the snapshot), not in a new
   table.
3. **The snapshot is the record; the rows are the index.** The current
   `Snapshot`/append-only design already says this. It is what makes the
   variable-length problem disappear: the canonical artifact can hold
   `{degree: group}` maps of any length, and D1 holds the projection that the
   atlas queries. Rebuilding D1 from the snapshot must be a supported, tested
   path — not just how it happened to be built the first time.

Where rows-per-degree would be wrong: if the dominant read were "give me the
whole object" rather than "find objects matching a degree/coefficient/torsion
pattern", a per-object JSON row would be simpler and faster. The atlas's read
pattern is the second one, which is why rows win. That is a **product** fact, not
a database fact, and it is worth re-checking if the product changes.

---

## Could not verify

Recorded rather than guessed, as the ticket requires.

1. **LMFDB has no published DDL or SQL dump in its repository.** Table objects
   are reconstructed from the live database's `meta_tables` at connection time,
   so there is no `CREATE TABLE` to quote. Column types above come from live API
   responses and from psycodict's documented type list. I did not inspect a
   dump.
2. **LMFDB's satellite-table columns were not fetched.** The API index lists
   `mf_hecke_traces`, `mf_hecke_charpolys`, `maass_newforms_coefficients`, etc.,
   and `download.py` reads `traces` from `mf_newforms`; but after a handful of
   requests `www.lmfdb.org` began serving a reCAPTCHA challenge, so I could not
   confirm whether `mf_hecke_traces` holds a `traces` array per form or one row
   per trace. The claim that these are per-object satellite tables rests on the
   table names and the `mf_newforms.traces` code, not on a fetched record.
3. **Whether any LMFDB table carries per-value provenance.** I inspected one
   elliptic-curve record (50 keys, none a source/ref) and the newform download
   code; I did not survey all 130 API tables. Some table somewhere may have a
   `source` column.
4. **Typelake has no finite-topological-space schema**, so "how does Typelake
   encode finite topological spaces" has no direct answer. The answer given
   (via `FinitePoset`, `SimplicialComplex`, `ChainComplex`) is the complete set
   of relevant types in `schemas/`, not a reading of a missing file.
5. **Typelake's accepted Parquet physical schema is not published.** `PLAN.md`
   shows the JSON record with `integral_homology: {0: …, 1: …}`, and
   `ARCHITECTURE.md` says Arrow supplies the bulk schema, but no `.parquet`
   schema file or generated Arrow schema is in the repository, so whether
   homology is a nested list/map column or a separate file cannot be confirmed.
6. **Typelake's cap.** I found no numeric cap in `format.json`, `constraints.yaml`,
   or any schema. That is an absence of evidence; a validator elsewhere in the
   repository could impose one.
7. **KnotInfo's full workbook was not parsed.** I read the download page, the
   248-column header and rows from the CSV mirror, and the generator script. I
   did not parse the 87 MB `.xls`, so I cannot say whether any polynomial is
   truncated, nor confirm the exact crossing-number coverage (the site offers
   3-8, 9, 10, 11, 12, 3-13).
8. **KnotInfo's `_anon` columns.** The download page says the paired column
   holds "possible links to references"; in the CSV mirror they are mostly
   empty. I did not establish whether the emptiness is upstream or an artefact
   of the `read_excel` conversion.
9. **OEIS's hard term cap.** The documentation states a 10 MB upload limit and
   typical sizes, not a maximum number of terms. A 429 KB Fibonacci b-file is
   consistent with no term cap; that is not proof.
10. **D1's SQLite function set.** The limits document consulted does not say
    whether JSON1 (`json_each`, `json_extract`) is compiled into D1. If it is
    not, the "JSON column as archival form" option loses its queryability
    entirely, which strengthens #3 in the decision table but does not change it.
11. **π-Base's compile step.** I did not read the package that turns the file
    tree into `main.json`, so I cannot say whether any trait in the artifact is
    machine-derived rather than hand-asserted. All 2,151 traits examined carry
    a boolean value; 1,028 carry refs.
12. **LMFDB's `nf_fields` record** could not be fetched (reCAPTCHA), so the
    array/JSON evidence rests on `ec_curvedata` and the modular-forms code.

---

## Source list

- Typelake: <https://github.com/tertius-ai/typelake> — `schemas/2608.0002-FinitePoset.yaml`,
  `2608.0007-GradedAlgebra.yaml`, `2608.0008-Rigor.yaml`, `2608.0009-Provenance.yaml`,
  `2608.0010-AbelianGroup.yaml`, `2608.0015-CompletenessCertificate.yaml`,
  `2608.0016-Erratum.yaml`, `2608.0018-SimplicialComplex.yaml`,
  `2608.0020-ChainComplex.yaml`, `schemas/format.json`,
  `schemas/record-model/*.json[l]`, `ARCHITECTURE.md`,
  `collections/finite-posets/PLAN.md`.
- LMFDB: <https://github.com/LMFDB/lmfdb> — `lmfdb/utils/completeness.py`,
  `lmfdb/classical_modular_forms/download.py`, `lmfdb/knowledge/knowl.py`;
  psycodict <https://github.com/roed314/psycodict> — `DataManagement.md`,
  `Versioning.md`; live API <https://www.lmfdb.org/api/ec_curvedata/>.
- π-Base: <https://github.com/pi-base/data> — `spaces/S000002/README.md`,
  `spaces/S000002/properties/P000052.md`, `spaces/S000017/properties/P000033.md`,
  `properties/P000001.md`; <https://github.com/pi-base/web> —
  `packages/core/src/{Space,Trait,Record,Ref,Theorem}.ts`; compiled blob
  <https://pub-65041ca69d744da88ade13abd31ad834.r2.dev/refs/heads/main.json>.
- KnotInfo: <https://knotinfo.org/homelinks/database_download.php>;
  <https://github.com/knotinfo-org/assets>;
  <https://github.com/soehms/database_knotinfo> — `README.md`,
  `create_knotinfo_csv.py`, `csv_data/knotinfo_data_complete.csv`.
- OEIS: <https://oeis.org/SubmitB.html> (b-files), <https://oeis.org/eishelp2.html>
  (internal format and keywords), <https://oeis.org/A000045/b000045.txt>.
- Local: `docs/research/cloudflare-d1-limits-v0.1.md`,
  `homology_db/migrations/0002_assertions_editorial.sql`,
  `spikes/data-contract/schema.sql`, `GLOSSARY.md`,
  `docs/research/math-database-ux-survey.md`.
