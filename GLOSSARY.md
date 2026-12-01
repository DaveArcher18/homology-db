# Homology DB — glossary

One term, one meaning. Each entry gives the definition, then the words not to use
for it.

**Mathematics** describes the subject. **System** describes the software. A term
enters when it first appears in code or on a page, and a rename lands in the schema
and the labels in the same change.

## Mathematics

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
A natural operation on mod-`p` cohomology: `Sq^i` for `i ≥ 0` when `p = 2`, and
`P^i` for `i ≥ 0` plus the Bockstein `β` when `p` is odd. Recorded per cohomology
class at a stated degree and power; an operation that is not recorded is unknown,
not zero.
_Avoid_: action (bare), square table, "the Steenrod algebra" when one operation is
meant.

**Steenrod module**
The module the mod-`p` cohomology of one space forms over the Steenrod algebra for
one theory, with `p` explicit. Its basis and its operations are versioned together.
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

## System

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
