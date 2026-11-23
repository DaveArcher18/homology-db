> **Superseded.** This is the glossary in use from 2026-09 to 2026-11, kept for
> provenance only. It is 200 lines, mixes domain terms with pipeline machinery, and
> contradicts itself in places. The live glossary is `GLOSSARY.md`; the audit that
> replaced this one is `docs/glossary-draft.md`.

# Homology DB

Homology DB is a queryable, provenance-rich corpus of topological spaces, concrete models, and homology assertions intended for mathematical example retrieval and future computation systems.

## Language

**Conceptual space**:
A named, citable mathematical space or homotopy type that may have multiple concrete models.
_Avoid_: Object, canonical model

**Conceptual spectrum**:
A named, citable stable homotopy type represented independently of any particular unstable realization or suspension.
_Avoid_: Stable space, implicitly suspended space, canonical unstable complex

**Steenrod module**:
A graded mod-2 cohomology module with an explicitly versioned homogeneous basis and Steenrod-algebra action convention.
_Avoid_: Sq table, cell structure when only cohomology is known

**Steenrod action slot**:
The possible value of one generator operation `Sq^(2^k)` on one Steenrod-basis element under a fixed module version and grading convention.
_Avoid_: Missing operation, implicit zero

**Steenrod action completeness**:
An evidence-bearing claim that every Steenrod action slot in a stated finite support region is resolved exactly; only such a claim permits omitted external-format actions to mean zero.
_Avoid_: Highest recorded square, assumed vanishing

**Steenrod module admission**:
An append-only editorial decision admitting or retiring one immutable Steenrod-module version in a particular Snapshot; profile modules are admitted as module records, not invented finite assertions.
_Avoid_: Reviewed flag, synthetic profile action

**Steenrod import evidence**:
Typed provenance linking one immutable Steenrod-module version to its pinned source Snapshot, exact source locator, and versioned normalization rule; it records what was imported without claiming independent mathematical verification.
_Avoid_: Opaque source hash, reviewer verdict, independently verified action

**Stabilization relation**:
An evidence-bearing relation from a Conceptual space to a Conceptual spectrum with an explicit suspension normalization; it does not identify their records.
_Avoid_: Stable alias, automatic suspension family

**Model**:
A concrete finite presentation of a space, such as a finite simplicial complex or CW complex. A model may remain unidentified.
_Avoid_: Space representation, raw space

**Model artifact**:
An immutable, versioned encoding of exactly one Model. Multiple artifacts belong to the same Model only through recorded identity evidence; byte-distinct artifacts are never silently merged.
_Avoid_: Model file, engine object

**Source artifact**:
Immutable upstream content retained exactly as received, which may encode zero, one, or many Models. Decoding creates Model artifacts with provenance; the Source artifact never itself counts as a Model.
_Avoid_: Raw model, canonical input

**Derived artifact**:
An immutable computation output made from a Model, such as a based chain complex, boundary matrices, or rendering. It is never reclassified; an admitted topological output instead creates a new Model and Model artifact with a derivation relation.
_Avoid_: Derived model, equivalent copy

**Finite simplicial Model**:
A Model whose finite abstract simplicial presentation determines its geometric realization. Distinct subdivisions remain distinct Models, and a `subdivision_of` assertion records rather than collapses their relation.
_Avoid_: Triangulated space when only a presentation is meant

**Cell-closure poset**:
The cells of a finite cell presentation ordered by inclusion of their closures, excluding any artificial bottom element used by a combinatorial encoding.
_Avoid_: Incidence matrix, face adjacency

**Finite regular-CW Model**:
A Model whose topology is carried by the Cell-closure poset of a finite regular CW complex. Its order complex is the agreed reconstruction and is homeomorphic to the represented realization.
_Avoid_: Incidence complex, arbitrary CW data

**Regularity witness**:
Corrigible evidence that a Cell-closure poset is realizable by a finite regular CW complex, supplied by an owned preserving construction or a checked certificate rather than incidence signs or `d^2 = 0`.
_Avoid_: Regular flag, trusted label

**Family instance assertion**:
An evidence-bearing claim that a conceptual space is the instance of a parameterized mathematical family at specified parameter values.
_Avoid_: Family tag, generated duplicate

**Curated corpus**:
Reviewed conceptual spaces returned by default as meaningful examples.
_Avoid_: Main database, clean data

**Model corpus**:
Concrete models that remain queryable even when unnamed, duplicated, or not attached to a conceptual space.
_Avoid_: Raw database, junk drawer

**Model assertion**:
A sourced claim that a model presents a particular conceptual space at an explicitly stated equivalence level.
_Avoid_: Model link, deduplication

**Model relation assertion**:
An evidence-bearing claim between Models with a named relation kind, such as directed subdivision or an equivalence claim at the presentation-isomorphism, PL-homeomorphism, homeomorphism, or homotopy-equivalence level. It never collapses Model identities.
_Avoid_: Duplicate, same model, automatic merge

**Homology assertion**:
A sourced or reproducibly computed claim about a subject’s homology for an explicit coefficient system, convention, and degree.
_Avoid_: Homology value, fact

**Claim fingerprint**:
A versioned canonical identity for an assertion’s complete slot, Knowledge state, semantic payload, and completeness scope. Provenance and editorial metadata do not change it.
_Avoid_: Value hash, evidence score

**Admission decision**:
An evidence-bearing editorial decision that makes an immutable assertion eligible for a Current projection under a named policy. Retaining an assertion in history does not admit it.
_Avoid_: Approved flag, row visibility

**Active assertion**:
An admitted assertion that has not been superseded or retracted in the Snapshot. Activity is independent of Knowledge state; invalid dependencies on an Active derived assertion invalidate the Snapshot rather than silently deactivating it.
_Avoid_: Current fact, valid row

**Retired assertion**:
An admitted assertion removed from Current eligibility by append-only supersession or retraction while remaining addressable in history. Retirement never automatically revives a predecessor.
_Avoid_: Deleted assertion, invalid fact

**Supporting assertion**:
An Active assertion with the selected assertion’s Claim fingerprint, exposed as independent corroboration rather than silently merged.
_Avoid_: Duplicate evidence, secondary value

**Promotion assertion**:
A new Conceptual-space assertion derived from a Model assertion through an active reviewed model relation and a versioned invariant-preservation rule. It is never implicit query-time inheritance.
_Avoid_: Copied result, model fallback

**Knowledge state**:
The mathematical status of an atomic assertion, distinguishing exact, bounded, conjectural, unknown, not computed, and not applicable. A current projection may additionally expose a derived conflicting outcome that references the incompatible assertions.
_Avoid_: Null state, missing value

**Homology convention**:
A versioned definition of grading, augmentation, and reduced/unreduced semantics under which homology is interpreted, including exceptional empty-space behavior.
_Avoid_: Reduced flag when the convention is otherwise implicit

**Homology slot**:
The fully qualified location of a possible homology claim: tagged subject, theory, coefficient system, homology convention, reduced/unreduced choice, and integer degree.
_Avoid_: Degree cell, nullable homology column

**Coefficient system**:
The coefficient ring or field and associated parameters under which a homology assertion is interpreted.
_Avoid_: Coefficients when the context is ambiguous

**Computation run**:
The reproducibility record connecting exact inputs, algorithms, software versions, parameters, logs, and outputs.
_Avoid_: Job, calculation

**Current projection**:
A rebuildable Snapshot view that selects one representative of an admitted active Claim-fingerprint class or exposes unresolved selection/conflict for each Homology slot while retaining assertion history. Absence is a lookup outcome, not a stored assertion.
_Avoid_: Truth table, current facts

**Editorial event**:
An append-only lifecycle authority recording admission, correction, supersession, retraction, or conflict action with actor, reason, evidence, and exact affected assertion IDs.
_Avoid_: In-place edit, validity overwrite

**Conflict set**:
An explicit event-derived group of active incompatible assertions for one Homology slot. While open it prevents selection; its declaration and history remain addressable after resolution.
_Avoid_: Conflicting value, source-priority winner

**Unresolved selection**:
A Current-projection outcome in which multiple active Claim-fingerprint classes share a Homology slot without an open Conflict set. It is not an atomic Knowledge state and carries no selected value.
_Avoid_: Implicit tie-break, inferred conflict

**Completeness region**:
An evidence-bearing claim that exact coverage or vanishing holds over a specified family of Homology slots in one Snapshot. Missing rows never enlarge it.
_Avoid_: Last computed degree, implied zero tail

**Candidate-bound slot selector**:
A Homology-slot template whose subject is the query candidate and whose remaining axes are explicit; evaluation instantiates it to one concrete Homology slot per candidate.
_Avoid_: Partial slot, query defaults

**Mathematical map declaration**:
A stable map identity with explicit domain, codomain, basedness, evidence, and a capability statement describing whether computational map data is actually present.
_Avoid_: Arrow label, implicit relationship

**Structured context assertion**:
An evidence-bearing n-ary claim binding mathematical subjects or maps in named roles, such as a fibration context with total space, base, projection, and typical fiber type.
_Avoid_: Unbound pairwise tags, diagram inferred from names

**Homology pattern**:
A versioned conjunction of Pattern clauses and require-only Exact signature macros over one corpus tier and Snapshot.
_Avoid_: Similarity prompt, embedding query

**Pattern clause**:
A typed predicate on one Candidate-bound slot selector with `require` or `forbid` polarity and a stable caller-visible identity.
_Avoid_: Filter string, fuzzy condition

**Exact signature macro**:
A require-only query node enumerating one exact integral group per degree in a contiguous range and an explicit policy for all outside degrees.
_Avoid_: Partial signature, omitted-zero shorthand

**Evidence trit**:
The result of evaluating a mathematical predicate from selected evidence: proven true, proven false, or unresolved with a reason and references.
_Avoid_: Boolean match, nullable truth

**Pattern outcome**:
The conjunctive classification of one candidate as a proven match, proven nonmatch, or Unresolved candidate.
_Avoid_: Relevance score, likely match

**Unresolved candidate**:
A candidate with no violated Pattern clause and at least one unresolved clause, returned separately from proven matches when requested.
_Avoid_: Partial match, possible example

**Example query**:
A structured request for conceptual spaces or models satisfying a homology pattern and optional corpus constraints.
_Avoid_: Semantic search when the matching semantics are exact

**Snapshot**:
An immutable, citable release view of records and selected assertions.
_Avoid_: Backup, latest data
