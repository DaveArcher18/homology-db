# Glossary — draft for review

Status: **draft**, not authority. Written for ticket #30. On approval this replaces
`GLOSSARY.md`, and the old file moves to `docs/archive/glossary-2026-11.md` as a
superseded input kept for provenance.

**The rule.** One term, one meaning. A term enters the glossary when it first
appears in code or on the page, not when someone remembers to add it. A rename
lands in the schema and in the page labels in the same change.

**Where a word has to mean the same thing.** The conversation, the documentation,
the schema columns, and the words on the page. When it does not, people disagree
while using identical sentences.

**Two registers, one vocabulary.** *Mathematics* is the domain, with no tables,
columns, or pipeline stages in it. *System* is the software, and may name a table
only where the word is genuinely the schema's word. A word may appear in both
registers only by cross-reference, never with two definitions.

---

## 1. Audit of the old glossary

All 49 entries, not just the conflicted ones. No entry survives as written: the
old file mixed domain terms with pipeline machinery, and the machinery it
describes (assertions, admissions, conflict sets, patterns) is not in
`schema/v0.1.sql`. Verdicts: **keep**, **rewrite**, **fold**, **delete**.

| # | Old entry | Verdict | Reason |
|---:|---|---|---|
| 1 | Conceptual space | fold → **space** | The schema and the page both say space; a third label implies another kind of space exists. |
| 2 | Conceptual spectrum | fold → **spectrum** | "Conceptual" adds nothing; the mathematical word and the corpus word are both spectrum. |
| 3 | Steenrod module | rewrite | Kept short: `steenrod_module` is already a coverage aspect; the old entry buried that in versioning machinery. |
| 4 | Steenrod action slot | delete | No slot concept in v0.1; an operation not recorded is unknown, not a possible value. |
| 5 | Steenrod action completeness | delete | Folded into coverage: aspect `steenrod_module` with kind `complete` says exactly this. |
| 6 | Steenrod module admission | delete | No admission or editorial ledger in v0.1; `review_state` is one column. |
| 7 | Steenrod import evidence | delete | Provenance is citation plus computation; there is no import-evidence record. |
| 8 | Stabilization relation | delete | No relation table in v0.1, and the audit found no space-to-spectrum relations. |
| 9 | Model | delete | The banned word for a presentation; see §2.4. |
| 10 | Model artifact | delete | No artifact table; the licence and artifact-path fields were legacy and partial. |
| 11 | Source artifact | delete | Import source covers it, and it is not a mathematical object. |
| 12 | Derived artifact | delete | No artifact or derivation tables in v0.1. |
| 13 | Finite simplicial Model | delete | Folded into presentation, which admits simplicial and CW kinds without a term each. |
| 14 | Cell-closure poset | delete | Implementation detail of an abandoned reconstruction path, not vocabulary. |
| 15 | Finite regular-CW Model | delete | Folded into presentation. |
| 16 | Regularity witness | delete | No witness records exist or are planned for v0.1. |
| 17 | Family instance assertion | fold → **mathematical family** | The parameter claim survives inside the family term; the assertion machinery does not. |
| 18 | Curated corpus | delete | No corpus tiers in v0.1; ADR 0006 keeps one corpus. |
| 19 | Model corpus | delete | Same, and "model" is banned. |
| 20 | Model assertion | delete | Models are not stored, so no model-to-space claim exists. |
| 21 | Model relation assertion | delete | ADR 0008 defers models and relations entirely. |
| 22 | Homology assertion | rewrite → **assertion** | Kept, with the chosen word: assertion over claim. Fingerprint and slot machinery removed. |
| 23 | Claim fingerprint | delete | Identity is the primary key (space, theory, variant, degree); there is nothing to fingerprint. |
| 24 | Admission decision | delete | No editorial event ledger; see 6. |
| 25 | Active assertion | delete | No lifecycle in v0.1: a row exists or it does not. |
| 26 | Retired assertion | delete | Same. |
| 27 | Supporting assertion | delete | Duplicate ring records are separate records, not support; no such table. |
| 28 | Promotion assertion | delete | No promotion path; the 1,562 derived Q rows are marked derived instead. |
| 29 | Knowledge state | delete | ADR 0008 removed it: every value is exact, and absence plus coverage says "not computed". |
| 30 | Homology convention | fold → **homology and cohomology** | Stored unreduced only; reduced is derived, so there is no convention axis to name. |
| 31 | Homology slot | rewrite → **slot** | The slot covers ring and Steenrod positions too, not only homology. |
| 32 | Coefficient system | fold → **theory** | ADR 0008 replaced the pair with one table; "system" survives nowhere in the schema. |
| 33 | Computation run | rewrite → **computation** | The schema's table name is `computations`; one word. |
| 34 | Current projection | delete | No current-view selection in v0.1; `group_values` is a reading shape, not a projection. |
| 35 | Editorial event | delete | No event ledger; see 6. |
| 36 | Conflict set | delete | No conflict machinery; competing records simply coexist. |
| 37 | Unresolved selection | delete | Same. |
| 38 | Completeness region | fold → **coverage** | Coverage is the chosen word; "complete" already carries three mathematical senses. |
| 39 | Candidate-bound slot selector | delete | Pattern language is out of scope for v0.1. |
| 40 | Mathematical map declaration | delete | No maps are stored. |
| 41 | Structured context assertion | delete | No n-ary context records; see 21. |
| 42 | Homology pattern | delete | Pattern language out of scope. |
| 43 | Pattern clause | delete | Same. |
| 44 | Exact signature macro | delete | Same. |
| 45 | Evidence trit | delete | No evidence evaluation in v0.1. |
| 46 | Pattern outcome | delete | Same as 42. |
| 47 | Unresolved candidate | delete | Same. |
| 48 | Example query | fold → **query** | The v0.1 query is a slot pattern plus filters, not a homology pattern. |
| 49 | Snapshot | rewrite | Kept, and demoted from prose: it names a build, not a backup or a version. |

**Result:** 37 deleted, 5 rewritten, 7 folded. Those 12 survivors become 13 of the
entries below.

---

## 2. Proposed glossary

### 2.1 Mathematics

**space**
A homotopy type: one mathematical object, independent of any particular
presentation. Two presentations of the same type are one space, not two.
_Avoid_: object, conceptual space, subject, "space" meaning a triangulation.

**homotopy type**
The equivalence class itself, under homotopy equivalence; the exact meaning of
*space*. Every value the atlas stores is homotopy invariant, which is why the type
and not a presentation is the unit.
_Avoid_: homotopy class (that is maps), shape, "space up to homeomorphism".

**finite, infinite**
A space is *finite* when it is homotopy equivalent to a finite CW complex, and
*infinite* otherwise. This is a property of the space; the CW dimension of a
presentation is not.
_Avoid_: "finite" as a claim about the number of cells, "bounded".

**presentation**
One concrete finite presentation of a space: a specific triangulation or finite CW
structure. Deferred from v0.1; the word exists now so that "model" never has to be
used for it.
_Avoid_: model, representation, realization, "triangulation" for a CW structure.

**group**
The finitely generated abelian group a space is assigned at one degree under one
theory and one variant. Not a number and not a string: rank and torsion are its
two parts.
_Avoid_: value, homology value, "the homology" when one degree is meant.

**rank**
The number of free summands of a group over its theory's ring. Over a field, rank
is the dimension; over the integers it is the free rank, and torsion is counted
separately.
_Avoid_: free rank, free_rank, dimension (for rank).

**torsion**
The finite summands of a group, as their orders. A group with torsion is not
thereby a torsion group: `Z/2 ⊕ Z` has rank 1 and torsion `Z/2`.
_Avoid_: a torsion string as the queryable form, "torsion" for the whole group.

**coefficient theory**
The ring spectrum a group is taken over: `HZ`, `HQ`, `HF_p`, `KU`. It fixes the
ring the group is a module over, and therefore what rank means.
_Avoid_: coefficient system, coefficient ring, coefficients (bare).

**homology and cohomology**
The two variants of the same kind of invariant: `H_n(X;E)` and `H^n(X;E)`. They
are different data, not one datum at two signs. Neither is stored reduced; reduced
homology is derived from unreduced, never a second claim.
_Avoid_: reduced/unreduced as a stored choice, "cohomology" for the ring when only
groups are meant.

**Steenrod operation**
A natural operation `Sq^i` on mod-2 cohomology, for `i ≥ 0`. Recorded per
cohomology class at a stated degree; an operation that is not recorded is unknown,
not zero.
_Avoid_: action (bare), square table, "the Steenrod algebra" when one operation is
meant.

**Steenrod module**
The module the mod-2 cohomology of one space forms over the Steenrod algebra,
under one theory. Its basis and its operations are versioned together.
_Avoid_: module (bare), "Steenrod data", Sq table.

**ring**
The graded cohomology ring `H^*(X;E)`, including the cup product. Its additive
part is the cohomology groups; its multiplicative part is the products.
_Avoid_: algebra (that is the stored payload), "ring" for a group with no products.

**degree**
The integer `n` grading a group: `H_n`, `H^n`. Generalised theories admit negative
degrees, so a degree is not a position in a list.
_Avoid_: dimension, level, index.

**coverage**
The claim about what is known for one space, theory, variant and aspect:
everything, a window from degree 0, a window with a vanishing bound above it, a
periodic pattern, or nothing. A claim with a range, not a cutoff and not a
percentage. A missing group is never zero; coverage is what licenses any statement
about an unlisted degree.
_Avoid_: completeness, completeness region, known range, coverage percentage.

**mathematical family**
A parameterized family of spaces, such as the orientable surfaces of genus `g`,
together with the parameter values that pick out one member. A claim about how a
space varies, not a grouping for browsing.
_Avoid_: family (bare), section, category, "family" for a browse group.

**spectrum**
A stable homotopy type. A ring spectrum is what a coefficient theory is; a
spectrum as a subject is out of scope for v0.1.
_Avoid_: stable space, conceptual spectrum.

### 2.2 System

#### The three roles

**canonical store**
The D1 database: the database of record, and the only place a value can be wrong.
Nothing else is authoritative, including the rendered pages.
_Avoid_: database (bare), backend, primary database, "source of truth" (ambiguous
with import source).

**import source**
`corpus/`: the git-tracked JSON and triangulations that get loaded into the
canonical store. Corrections are made here and reloaded; it is an input, not a
store.
_Avoid_: raw data, source of truth, "the database".

**rendered output**
`out/`: static HTML generated from the canonical store. It duplicates bytes, not
truth; a page is a rendering in the sense that a printed report is not a second
database.
_Avoid_: generated data, cached database, export (v0.1 has none).

#### Schema words

**theory**
The schema's word for coefficient theory, and the only short form. One row per
ring spectrum, with `params` holding its parameters; `ordinary` for `HZ`, `HQ`,
`HF_p`, and `generalised` for the rest.
_Avoid_: coefficient system, coefficient, coefficient_ring.

**variant**
Whether a group is homology or cohomology. Explicit because a signed degree would
encode it in a sign the reader has to remember.
_Avoid_: orientation, sign, convention.

**aspect**
Which body of mathematical data a coverage claim is about: `groups`, `ring`, or
`steenrod_module`. A new body of data adds an aspect value and its own table;
coverage itself does not change.
_Avoid_: section, tab, "kind of data".

**kind**
A per-table discriminator whose values mean different things in different tables:
`finite` or `infinite` for a space, `ordinary` or `generalised` for a theory, and
one of five for coverage. Never say "kind" without naming the table.
_Avoid_: type, category, class.

**slot**
One addressable position: a space, a theory, a variant and a degree — plus an
aspect when the question is about coverage. Counts speak of slots, not source rows:
the audit's 10,934 homology rows are 5,467 slots stored twice.
_Avoid_: cell, entry, row (a row is storage; one slot may be several rows).

#### Knowledge and trust

**assertion**
One sourced mathematical claim at one slot. In v0.1, an assertion about a group is
that group's row together with its torsion rows; provenance attaches to the
computation, not to each assertion.
_Avoid_: claim, value, fact, "data point".

**review state**
Whether a human has looked at one record: `imported_unreviewed`,
`human_review_pending`, or `human_reviewed`. Record-level; absent means absent,
never "reviewed".
_Avoid_: confidence, reliability, quality, "verified".

**release status**
Whether the whole corpus has been externally reviewed. Corpus-level, one string;
it never says anything about an individual record.
_Avoid_: review state (a different question), "published".

#### Provenance

**citation**
A citable source — book, paper, dataset — with an identifier, plus the locator
that says where in it. Citations attach to a computation, or to a space when there
is no computation to attach them to.
_Avoid_: reference (bare), source (that is import source), link.

**computation**
One recorded run that produced values: the algorithm, the software and its
version, and the citation for it. The provenance unit. A space may have none, and
that absence is information.
_Avoid_: job, calculation, run (bare), pipeline.

#### Interface

**query**
A structured request answered from the canonical store: a slot pattern plus
filters. Distinct from search, which matches text and names in the browser and
never reaches the network.
_Avoid_: search, lookup, "query" for a text match.

**filter**
One structured constraint in a query: a degree, a theory, a torsion order, a
vanishing bound. Filters are exact; free text is search.
_Avoid_: search term, pattern, "filter" for a similarity threshold.

**page**
One rendered view: the space page for one space, or the landing and search pages.
A page is part of the rendered output and never the canonical store.
_Avoid_: screen, view, route.

**browse group**
An editorial grouping of spaces for navigation, with a label and a summary. It
carries no mathematical claim and is not a family.
_Avoid_: family, section, category, collection.

**corpus**
The set of records in the canonical store at one snapshot. Not a quality tier:
there is no curated corpus and no model corpus in v0.1.
_Avoid_: curated corpus, clean data, database.

#### Release and build

**snapshot**
An immutable, citable view of the canonical store at one build: a name, a source
commit, and the counts. Not a version of the software and not a backup.
_Avoid_: version, release (bare), latest data, backup.

**read-only**
A property of the data path: no part of the site writes to the canonical store.
Distinct from *static*, which is a property of how a page is built.
_Avoid_: static (for read-only), "no database".

**v0.1**
The first hosted release: read-only, queryable, on Cloudflare's free tier, over
the corpus as it stands. A version of the product, not of the schema or a basis.
_Avoid_: MVP, "version 1", beta.

**data contract**
The written agreement about which fields a record has and what each one means,
checked against every record before loading. A record that violates it fails; it
is not coerced.
_Avoid_: schema (the schema is the shape; the contract is the meaning),
"validation rules".

**atlas document**
The single built file that carried a snapshot's data for reading — historically
`dist/atlas.html`. Legacy: the v0.1 rendered output is a directory of pages, and
"atlas document" must not be used for it.
_Avoid_: "the atlas" for the database, "document" for a page.

### 2.3 Schema spelling index

Every identifier in `schema/v0.1.sql`, and the glossary entry that owns it. This
is the check that a column cannot acquire a meaning the glossary does not have.

| Schema spelling | Where | Entry |
|---|---|---|
| `theories`, `theory_id`, `params` | table, columns | theory |
| `ordinary`, `generalised` | `theories.kind` values | theory |
| `spaces`, `space_id`, `name` | table, columns | space |
| `finite`, `infinite` | `spaces.kind` values | finite, infinite |
| `id` | every table | not a glossary term: a stable string key |
| `groups` | table | group |
| `rank` | column | rank |
| `degree` | column | degree |
| `variant`, `homology`, `cohomology` | column and its values | variant, homology and cohomology |
| `group_torsion`, `order_value`, `position` | table, columns | torsion |
| `group_values`, `torsion_orders` | view, column | torsion (reading shape) |
| `rings` | table | ring |
| `algebra` | column | ring (the payload, not a second concept) |
| `multiplication_complete`, `omitted_products`, `zero`, `unknown` | columns and values | ring (a claim about products, not about coverage) |
| `coverage`, `through_degree`, `vanishes_above`, `period`, `detail` | table, columns | coverage |
| `complete`, `window`, `vanishes_above`, `periodic`, `unknown` | `coverage.kind` values | coverage |
| `aspect`, `groups`, `ring`, `steenrod_module` | column and values | aspect |
| `kind` | every table | kind |
| `citations`, `citation_id`, `title`, `authors`, `year`, `url`, `source_kind` | table, columns | citation |
| `space_citations`, `role`, `locator` | table, columns | citation |
| `model_and_homology` | default `role` value | citation — legacy word, rename to `presentation_and_homology` when presentations return |
| `computations`, `algorithm_id`, `software`, `software_version` | table, columns | computation |
| `review_state`, `imported_unreviewed`, `human_review_pending`, `human_reviewed` | column and values | review state |

Index names — `groups_by_degree`, `groups_by_rank`, `torsion_by_order`,
`coverage_lookup`, `computations_by_space` — carry no vocabulary. Each indexes the
entry already named above, and none may leak into prose or a page label.

### 2.4 Contested terms, resolved

**space vs homotopy type vs object.**
Chosen: **space**, defined as a homotopy type; "homotopy type" is the definition
sentence, not a second name. Rejected: *object* (LMFDB's word, collides with
category theory) and *conceptual space* (implies an ordinary space also exists).
Reason: the table and the page both say space, and the row is a homotopy type.

**presentation vs model.**
Chosen: **presentation**. Rejected: *model* (an ML model, a structure satisfying a
theory, and a triangulation) and *realization* (a functor). Reason: presentation is
what the algorithms consume; "model" is three words wearing one coat. Cost: every
`model*` name in the current atlas is legacy and must be renamed when presentations
return.

**coverage vs completeness / completeness region.**
Chosen: **coverage**. Rejected: *completeness* and *completeness region*. Reason:
"complete" already means a complete metric space, a complete variety and a complete
theory; a fourth sense reads as a quality judgement. `complete` survives only as one
coverage kind value, and is qualified when spoken.

**assertion vs claim.**
Chosen: **assertion**. Rejected: *claim*. Reason: the code already says assertion
(`assertion_id` in the atlas document), and "claim" suggests something contestable
where every stored
group is exact and sourced.

**theory vs coefficient system.**
Chosen: **theory**. Rejected: *coefficient system*, *coefficient ring*. Reason:
one table, one word; "coefficient" also names a scalar in a product, so it cannot
also name the ring spectrum.

**The four trust words: two kept, one deferred, one deleted.**
Kept: **review state** (per record) and **release status** (per corpus). Deferred:
**knowledge state**, until the first non-exact value exists; v0.1 expresses "not
computed" as absence plus coverage. Deleted: **reliability**, which was prose in
the corpus with no substantiating second run. Reason: merging review state with
release status lets one corpus-wide string imply per-record review — a gap the
audit found on all 10,934 rows.

**family vs browse group.**
Split: **mathematical family** for the parameterized claim, **browse group** for
the navigation grouping. Rejected: one word, context decides. Reason:
`taxonomy.family` is editorial and asserts nothing, while a family is a
parameterized mathematical statement; with one word, nine empty sections looked
like corpus structure rather than like missing membership.

### 2.5 Renames this draft forces

| Old spelling | New | Where it must change |
|---|---|---|
| conceptual space, `conceptual_space_count` | space | docs prose, page labels, snapshot counts |
| coefficient system, `coefficient_system`, `coefficient_ring` | theory | atlas rows; page picker becomes a theory picker |
| `model*` fields, `models` arrays, `model_id`, role `model_and_homology` | presentation | atlas document fields; default role when presentations return |
| completeness region, `homology_coverage`, `cohomology.coverage` | coverage | docs prose; page coverage line (schema already says coverage) |
| homology assertion, `assertion_id` | assertion | page table heading; the v0.1 schema identifies a group by (space, theory, variant, degree) and keeps no assertion id |
| `taxonomy.family`, sections/family table | browse group | corpus manifest, page navigation; keep `family_rules` for mathematical families |
| knowledge state | — (deferred) | remove from copy until a non-exact value exists |
| reliability | — (banned) | remove from copy; review state and release status carry the meaning |

---

## 3. Do not say

Words banned because they mean at least two things here. The right-hand column is
the word to use instead.

| Do not say | Because | Say |
|---|---|---|
| object | category theory's object; LMFDB's word for a space | space |
| conceptual space | implies another, non-conceptual space exists | space |
| model | an ML model, a model of a theory, and a triangulation | presentation |
| representation, realization | a functor, or a space in homotopy theory | presentation |
| coefficient, coefficients, coefficient system, coefficient ring | the theory, and a scalar in a product | theory; "scalar" for a product scalar |
| claim | sounds contestable; every stored group is exact and sourced | assertion |
| value, homology value | a cell in a table, which invites zero-filling | group |
| fact, truth | hides provenance and review state | assertion |
| completeness, completeness region | three mathematical senses, plus a quality judgement | coverage; qualify "complete" when it is a flag |
| dimension | CW dimension of a presentation, homological dimension derived from coverage, and rank over a field | degree; or name which dimension |
| free rank, free_rank | the same number as rank, over `Z` | rank |
| stable space | a stable homotopy type is a spectrum | spectrum |
| family, section, category (for navigation) | an editorial grouping, not a mathematical claim | browse group |
| module | the Steenrod module, or a module over a ring | Steenrod module |
| action | one `Sq^i`, or the whole algebra's action | Steenrod operation |
| version | a snapshot, a schema version, and a basis version | snapshot for a build; qualify otherwise |
| release (bare) | the snapshot, and the corpus-wide release status | snapshot or release status |
| static | how a page is built, not whether data can be written | read-only for the data property |
| search | text and name matching in the browser, not a D1 query | query |
| database, backend, source of truth | the canonical store, or the import source | canonical store or import source, never both |
| raw data | the import source is a checked input, not a dump | import source |
| job, calculation, pipeline | a computation is a recorded run with provenance | computation |
| confidence, quality, verified | neither review state nor release status | review state or release status |
| data point, cell | a slot is an address, not a copy of the data | slot |
| curated corpus, model corpus | there is one corpus and no tiers | corpus |
| subject | used for both spaces and spectra, and sounds grammatical | space, or spectrum |
| type, class (for kind) | three value sets share one column name | name the table and its kind |
| export, download | v0.1 has neither; the pages are a rendering | rendered output |
