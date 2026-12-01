# Derived projective spaces and periodic coverage

Status: proposed. 2026-12-01. Companion to ADR 0008 and 0009.

## 0. Why this needs a decision

The atlas could answer questions about RP²–RP⁵ and CP²–CP³ because those were
computed. The obvious next subjects — every finite RP^n and CP^n, and RP^∞ and
CP^∞ — are not in the producer's corpus and will not be until someone runs the
kernel on them. They are also completely standard: the cell structure, the ring,
the Steenrod operations and the characteristic classes all follow a rule.

There are two temptations, both wrong:

- **Compute them upstream and wait.** Correct, but it blocks a family whose
  answer is already known on a slide.
- **Write them as if they were computed.** That would erase the distinction the
  whole project is built to preserve.

So the decision is to derive them, mark them, and validate the rule against the
computed records that do exist.

## 1. What is derived

Fourteen spaces:

- RP⁶ … RP¹⁰ (five), joining the computed RP² … RP⁵;
- CP⁴ … CP¹⁰ (seven), joining the computed CP² … CP³;
- RP^∞ and CP^∞.

RP¹ and CP¹ are not new rows: RP¹ ≅ S¹ and CP¹ ≅ S², which already exist, and
the unit is a homotopy type. They become aliases on `sphere:1` and `sphere:2`.
RP⁰/CP⁰ are the point, which the atlas already excludes from browse.

The computed records are never rewritten. If the producer later computes a
derived space, the computed record wins; the derived one is replaced, not merged.

## 2. The rule, and why it can be trusted

`scripts/projective_rule.py` builds the whole document from the standard cell
structure: one cell in every degree for RP^n, one in every even degree for CP^n.
It reproduces the producer's conventions exactly — labels `x{degree}`, the HZ
presentation in `x2` plus the top class when n is odd, the field presentation in
one generator — because the rule is checked against the six computed projective
records, not against a remembered formula.

`tests/test_projective.py` compares, for RP² … RP⁵ and CP² … CP³ and all seven
theories:

- homology and cohomology ranks and torsion, degree by degree;
- the ring presentation, generators, relations and every stored product;
- every Steenrod slot and every operation image at all five primes;
- every Wu and Stiefel–Whitney coefficient.

The rule matches all six exactly. That is the licence to derive the rest. It is
a check of the rule, not a proof of the mathematics; the citation is Hatcher.

## 3. Provenance is explicit, not implied

A derived space carries three independent marks:

- `catalogue_source: "derived:projective"` in the corpus;
- `upstream.kind: "derived"`, `match: "rule"`, and a citation, instead of a
  facets hash;
- a visible line on the page: “Derived. The invariants on this page are derived
  from the standard cell structure, not computed by the kernel.”

The importer writes `software: "derived:projective"` and
`algorithm_id: "projective-rule/1"` into `computations`, so the distinction
survives in D1 as well. A derived record is still `imported_unreviewed`: derived
does not mean reviewed.

## 4. Infinite spaces are a window plus a claim

D1 already had `coverage.period` and `kind = 'periodic'`; the corpus did not. The
corpus coverage object gains `period`, and the importer writes the periodic row.
The stored window is degrees 0–10 for RP^∞ and 0–20 for CP^∞ — eleven basis
classes each, so the cup-product square still fits.

**What the claim says:** known through the window, then the pattern repeats with
period 2. **What it does not say:** that a query for H¹⁰⁰ has been answered. The
query engine searches stored rows only; periodic-aware search is a later,
separate change. The empty result now says “Nothing recorded satisfies every
condition,” not “No space satisfies…”.

The periodic window is not a degree ceiling. A maximum stored degree (roughly
100 was suggested) is a separate decision, and periodic search is deferred with
it.

## 5. Schema and load

- **No D1 schema change.** `coverage.period` and `kind = 'periodic'` already
  existed; the importer learned to write them.
- The corpus space shape gains `coverage.period` and `family_parameter` (the n
  shown on the page). Both are additive.
- The corpus grows to 212 spaces and 1,484 theory records; the manifest counts
  and family counts are regenerated.
- The D1 delta is 12,670 writes, applied in one batch by
  `scripts/d1_delta.py` under a 90,000/day cap.

## 6. Consequences

- Every finite RP^n and CP^n through n = 10 is browsable and queryable; RP^∞ and
  CP^∞ exist with a window and a clear periodic claim.
- The projective families become the first place where “computed” and “derived”
  sit side by side, which is exactly where a reader can see the difference.
- Queries against degrees above the window find nothing, by design, until
  periodic search exists.
- The derived pages have no characteristic classes for RP^∞/CP^∞: they are not
  closed manifolds, and the block is absent rather than zero.

## Rejected alternatives

- **Wait for the producer.** Blocks a known family behind a computation that
  adds no information.
- **Derive without marking.** Violates the project's first rule.
- **Store every degree for RP^∞/CP^∞.** Unbounded rows for a claim a period
  already states.
- **Teach the query the period now.** A larger change to the condition model;
  the window plus the claim is honest until then.
- **Add RP¹/CP¹ as rows.** Duplicates S¹/S² and breaks the homotopy-type unit.

## What would reverse this

- Gabriel computes the missing projective spaces: replace derived records with
  computed ones, keeping the derivation test as a cross-check.
- Periodic-aware queries arrive: the window becomes a display choice, not a
  semantic limit.
- A maximum stored degree is chosen: the window and the coverage vocabulary
  should be restated in those terms.
