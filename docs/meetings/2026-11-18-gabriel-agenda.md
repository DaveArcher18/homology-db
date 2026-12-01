# Gabriel Ong — 18 November 2026

**What this meeting is:** review the **display schema** and agree the **questions the
atlas must answer**. Not a maths sign-off, not a review gate.

**What I need to leave with:** his verdict on four schema questions, a first draft of
the vocabulary, and five to ten real queries in his own words.

**Companion documents to have open:**

- `2026-11-18-language-sheet.md` — draft vocabulary, built from scratch.
- `2026-11-18-duplicate-ring-records.md` — why the 2-torus has twelve records and
  not twelve rings.
- `2026-11-18-degree-coverage.md` — how deep we go, and why there is no degree cap.

---

## Scope — say these out loud at the start

- **No computation runs on the hosted service.** Computation happens offline (Colab
  or a laptop) and arrives as data. Cloudflare only stores and displays.
- **Certificates, formalisation, and models are deferred.** Not discussed today.
- **Cross-checks and independent recomputation are wanted later**, once there are
  many more spaces and real search machinery. Not now.
- **Only spaces with a usable finite presentation get computed.** A triangulation or
  finite CW structure is a precondition, not a limitation being hidden.
- **Everything built before today is an input, not authority.** The old single-file
  atlas and the old glossary are evidence, not constraints. We are building the
  vocabulary fresh.

---

## Part 1 — What I tell him (5 min)

1. 194 Conceptual spaces, 49 spectra, 10,934 homology assertions, 1,374 ring
   records, 612 citations. Still `development_corpus_not_externally_reviewed`.
2. v0.1 is one page per space plus a search page. Sources visible per value.
3. Three findings worth his reaction:
   - the corpus stores two shapes of group — integral (rank + torsion) and field
     (dimension only);
   - duplicated records turned out to be **two sources agreeing**, not conflicting
     (see the companion document);
   - coverage is a claim with a vanishing bound, not a highest-computed degree.

---

## Part 2 — Four schema questions (25 min)

Each one: what it is, what I picked, then the question. If he is unsure, offer the
options.

### Q1. How do we store one homology group?

**What it is.** A group like `Z^2 ⊕ Z/4` needs a rank and a torsion list. A group
like `F_2^3` needs only a dimension — torsion does not exist over a field.

**What I picked.** Two explicit shapes, chosen by the coefficient system, rather than
one nullable set of columns.

**Question.** Is that the right pair of shapes, or would you rather see one canonical
group object with a coefficient-dependent rendering?

**If unsure:** (a) two shapes as now; (b) always the integral shape, deriving field
dimensions; (c) always a canonical abstract group, formatted per coefficient.

### Q2. What identifies a single claim?

**What it is.** Two rows are the same claim only if they agree on every axis: subject,
theory, coefficient system, degree, reduced or unreduced, and convention.

**What I picked.** All of those axes, with the convention stored per assertion rather
than assumed globally.

**Question.** Is anything missing from that list? Is "convention" better as a named,
versioned object than as a set of flags?

### Q3. When two sources computed the same thing, what does the page show?

**What it is.** The 2-torus has twelve records: seven coefficient systems, five of
them computed twice by independent sources. Where they overlap, the groups are
identical and the algebra differs only by basis labelling.

**Question.** Show one consolidated ring per coefficient with "two sources agree", or
show each source separately?

**Why it matters:** this is the only cross-check in the corpus, so it is also the test
case for how we display agreement. See the companion document.

**If unsure:** (a) one consolidated view plus a sources list; (b) one view per source;
(c) consolidated by default, sources behind a disclosure.

### Q4. How deep do we store and display?

**What it is.** There is no degree cap in the schema — degrees are rows, not columns.
Coverage is a separate claim: values through degree *n*, plus optionally "everything
above *m* vanishes". The point and the circle are fully known while stopping at
degrees 0 and 1.

**Question.** Is a default display range of about 0–12 right, with the rest on
demand? And is "computed through 24, not claimed complete" clear enough for infinite
finite-type spaces?

**If unsure:** (a) 0–12 with "show all"; (b) 0–20; (c) show exactly what the source
computed.

---

## Part 2b — Vocabulary (15 min)

We are **building a new glossary**, not repairing the old one. Use the language
sheet. Priority order:

1. **"Model"** — I use it for a concrete triangulation; mathematics uses it for a
   structure satisfying a theory. Models are deferred anyway, so this is the cheapest
   moment to rename.
2. **"Completeness"** — collides with complete metric spaces, complete varieties,
   complete theories. "Coverage" may be cleaner.
3. **The trust words** — knowledge state, review state, release status, reliability.
   Ask whether his split is the same four.
4. **"Assertion" versus "claim"** — pick one.
5. The rest can be ratified a sentence each.

---

## Part 3 — Ask him for queries (15 min)

The most valuable part. Write his words down verbatim; my paraphrase is not a
specification.

- **Five queries you would run this week**, phrased as you would say them.
- **Integral versus *p*-local.** Dan said integral coefficients do not matter to him —
  rational and *p*-local are what he uses. Do you agree? Is there a case where you
  need the torsion *order*, not just its presence?
- **Property or name?** Which is more common when you look something up?
- **Comparison.** Would you ever want two spaces side by side?
- **Citing.** Would you cite a query result? What would a citable result need — a
  stable URL, a snapshot id, a date, the source list?
- **What would make you stop reaching for nLab or LMFDB** for this kind of question?

---

## Part 4 — Deferred, mention only if he raises it

Models and triangulation data. Certificates and theorem checks. Formalisation.
Spectral sequences. Cross-checks and independent recomputation. CW-complex rendering.
GPU work. Corpus growth.

---

## Part 5 — Decisions to leave with

1. Group encoding (Q1).
2. Claim identity (Q2).
3. Duplicate sources displayed how (Q3).
4. Degree depth and coverage display (Q4).
5. Vocabulary: ratify or rename the risky terms.
6. Coefficient priority: rational and *p*-local first, or integral first?
7. `dist/atlas.html`: keep as a downloadable export, or drop it?

---

## Crib sheet — terms to use without hesitating

- **Conceptual space** — the named mathematical object; may have several
  presentations.
- **Model** — one concrete finite presentation of it, such as a triangulation.
  *(Deferred from v0.1.)*
- **Homology assertion** — one sourced claim about one group, at one degree, for one
  coefficient system and convention.
- **Coefficient system** — the ring or field the group is computed over (`Z`, `Q`,
  `F_2`, …).
- **Convention** — reduced or unreduced, and the grading rule. Two tables computed
  different ways are not comparable.
- **Coverage** — the claim that nothing is missing over a stated range, including an
  explicit vanishing bound above it.
- **Snapshot** — the immutable release view a page is generated from.

---

## Notes

<!-- takeaways only, written up after the meeting -->
