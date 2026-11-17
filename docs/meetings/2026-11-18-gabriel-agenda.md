# Gabriel Ong — 18 November 2026

**What this meeting is:** review the **display schema** and agree the **questions
the atlas must answer**. It is not a maths sign-off and not a review gate.

**What I need to leave with:** his verdict on five schema questions, his corrections
to the vocabulary, and five to ten real queries in his own words.

**Companion document:** `2026-11-18-language-sheet.md`. Bring it up after the schema
questions — the two are the same conversation, because a schema's column names *are*
the vocabulary.

---

## Scope — say these out loud at the start

- **No computation runs on the hosted service.** Computation happens offline (Colab
  or a laptop) and arrives as data. Cloudflare only stores and displays.
- **Certificates and formalisation are deferred.** Not discussed today.
- **Cross-checks and independent recomputation are wanted later**, once there are
  many more spaces and real search machinery. Not now.
- **Only spaces with a usable finite presentation get computed.** A triangulation
  or finite CW structure is a precondition, not a limitation we are hiding.

---

## Part 1 — What I tell him (5 min)

1. 194 Conceptual spaces, 49 spectra, 10,934 homology assertions, 1,374 ring
   records, 612 citations. Still `development_corpus_not_externally_reviewed`.
2. v0.1 is one page per space plus a search page. Sources visible per value.
3. Two findings worth his reaction:
   - the corpus stores two shapes of group — integral (rank + torsion) and field
     (dimension only);
   - some records are deliberately duplicated, because literature and an external
     engine both made a claim.

---

## Part 2 — Five schema questions (the main event)

Each one: what it is, what I picked, then the question. If he is unsure, offer the
options.

### Q1. How do we store one homology group?

**What it is.** A group like `Z^2 ⊕ Z/4` needs a rank and a torsion list. A group
like `F_2^3` needs only a dimension — torsion does not exist over a field.

**What I picked.** Two explicit shapes, chosen by the coefficient system, rather
than one nullable set of columns.

**Question.** Is that the right pair of shapes, or would you rather see one
canonical group object with a coefficient-dependent rendering?

**If unsure, the options are:** (a) two shapes as now; (b) always the integral
shape, deriving field dimensions; (c) always a canonical abstract group, formatted
per coefficient.

### Q2. What identifies a single claim?

**What it is.** Two rows are the same claim only if they agree on every axis:
space, homology or cohomology, coefficient system, degree, reduced or unreduced,
and convention.

**What I picked.** All of those axes, with the convention stored per assertion
rather than assumed globally.

**Question.** Is anything missing from that list? Is "convention" better as a
named, versioned object than as a set of flags?

### Q3. Do we store models in v0.1?

**What it is.** A Model is the concrete presentation — a specific triangulation.
Since nothing is computed on the server, a model is currently only provenance:
"this number came from a 16-vertex triangulation".

**Question.** Do we need a models table in v0.1, or is a citation plus a sentence
of provenance enough for display?

**If unsure:** (a) citation only, (b) model identity stored but no geometry,
(c) full model records now.

### Q4. When two sources disagree, what does the page show?

**What it is.** The 2-torus has twelve ring records — five from literature, seven
from an external engine, including two for `F_2`. They are different claims with
different provenance, not duplicates to merge.

**Question.** Show all of them, or pick one and label the choice?

**If unsure:** (a) show all with provenance, (b) pick by a stated rule and show the
others behind a disclosure, (c) show one and drop the rest.

### Q5. How does a table say "we stopped looking"?

**What it is.** A table of `H_0 … H_6` can mean three different things: values above
6 are zero, or they were never computed, or there is nothing to compute. The point
and the circle are fully known while their highest computed degree is 0 and 1.

**Question.** Do you want that distinction shown per degree, or is one line above
the table — "known through degree *n*, vanishes above" — enough?

**If unsure:** (a) one line above the table, (b) per-degree markers, (c) both.

---

## Part 2b — Vocabulary (10 min)

Use the language sheet. Priority order:

1. **"Model"** — I use it for a concrete triangulation; mathematics uses it for a
   structure satisfying a theory. If he wants it renamed, it cascades through the
   schema, so better to know now.
2. **"Completeness"** — collides with complete metric spaces, complete varieties,
   complete theories. "Coverage region" may be cleaner.
3. **The trust words** — knowledge state, review state, release status, reliability.
   Ask whether his split is the same four.
4. The rest can be ratified in a sentence each.

---

## Part 3 — Ask him for queries (15 min)

The most valuable part. Write his words down verbatim; my paraphrase is not a
specification.

- **Five queries you would run this week**, phrased as you would say them.
- **Integral versus *p*-local.** Dan said integral coefficients do not matter to
  him — rational and *p*-local are what he uses. Do you agree? Is there a case
  where you need the torsion *order*, not just its presence?
- **Property or name?** Which is more common when you look something up?
- **Comparison.** Would you ever want two spaces side by side?
- **Citing.** Would you cite a query result? What would a citable result need — a
  stable URL, a snapshot id, a date, the source list?
- **What would make you stop reaching for nLab or LMFDB** for this kind of
  question?

---

## Part 4 — Deferred, mention only if he raises it

Certificates and theorem checks. Formalisation. Spectral sequences. Cross-checks
and independent recomputation. CW-complex rendering. GPU work. Corpus growth.

---

## Part 5 — Decisions to leave with

1. Group encoding (Q1).
2. Claim identity (Q2).
3. Models in or out (Q3).
4. Duplicate claims displayed how (Q4).
5. Completeness shown how (Q5).
6. Coefficient priority: rational and *p*-local first, or integral first?
7. `dist/atlas.html`: keep as a downloadable export, or drop it?
8. Vocabulary: ratify or rename the risky terms, so the glossary can be settled
   within a day.

---

## Crib sheet — terms I should be able to use without hesitating

- **Conceptual space** — the named mathematical object; may have several models.
- **Model** — one concrete finite presentation of it, such as a triangulation.
- **Homology assertion** — one sourced claim about one group, at one degree, for
  one coefficient system and convention.
- **Coefficient system** — the ring or field the group is computed over (`Z`, `Q`,
  `F_2`, …).
- **Convention** — reduced or unreduced, and the grading rule. Two tables computed
  different ways are not comparable.
- **Completeness** — the claim that nothing is missing in a stated range, including
  an explicit vanishing bound above it.
- **Snapshot** — the immutable release view that a page is generated from.

---

## Notes

<!-- takeaways only, written up after the meeting -->
