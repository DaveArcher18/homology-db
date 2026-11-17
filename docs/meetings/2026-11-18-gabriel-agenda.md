# Gabriel Ong — 18 November 2026

**Purpose:** get the data contract and the query surface reviewed by a
mathematician before either hardens, and settle four decisions that are currently
blocking the plan.

**What I need from the meeting:** his verdict on the schema questions in Part 2,
five to ten real queries in Part 3, and the four decisions in Part 5.

---

## Pre-read (optional, 2 minutes)

- The corpus: 194 Conceptual spaces, 49 spectra, 10,934 Homology assertions,
  1,374 cohomology ring records, 612 citations. Still labelled
  `development_corpus_not_externally_reviewed`.
- Today it ships as one 19 MB static HTML file on GitHub Pages. Every space lives
  on the same page.
- v0.1 is a hosted, read-only, queryable atlas: one page per space, a search page
  with structured filters, sources visible per value.
- v0.1 does **not** include: pattern query language, similarity search, natural
  language, an MCP server, corpus growth, or the CW-complex renderer.
- External review is not a release gate; it is a later milestone. The unreviewed
  label stays until it actually happens.

---

## Part 1 — What I tell him (5 minutes)

1. What the project is now, in numbers (above).
2. What v0.1 is, and what it explicitly is not.
3. What I found in the data that surprised me:
   - two legitimate group encodings, integral (`free_rank` + torsion) versus
     field (`dimension`), 154 versus 924 assertions in the sample;
   - a "completeness" object that is a region with a vanishing bound, not a
     highest-computed degree;
   - duplicate ring records that are intentional (the 2-torus has twelve);
   - every space has exactly one computation system, so no space has an
     independent cross-check recorded.
4. What I am **not** asking him to do: no sign-off, no review gate, no deadline.

---

## Part 2 — Schema review (20 minutes)

The core of the meeting. For each: my current choice, then the question.

1. **Group encoding.** I store an abelian group two ways: integral as a free rank
   plus a list of torsion orders; over a field as a single dimension, because
   torsion does not exist structurally there.
   *Is that the right shape, or would you rather see one canonical group object
   with a coefficient-dependent rendering?*

2. **Completeness.** I model it as a materialised range **plus** an explicit
   upper vanishing bound, because `point` and `S^1` are fully known while their
   highest computed degree is 0 and 1.
   *Do you think in terms of "known through degree N", or "known in degrees X..Y
   plus vanishing above Z"? Is there a third shape I am missing?*

3. **Duplicate claims.** I allow multiple ring records per space, coefficient,
   and convention, because literature and external engines disagree or simply
   differ in provenance. The 2-torus has five literature and seven engine
   records.
   *Should the interface show all of them, or pick one and label the choice?*

4. **Conventions.** Reduced versus unreduced, and the grading convention, are
   stored per assertion rather than assumed globally.
   *How much does this need to be visible in a table? Is there a default you
   would consider safe?*

5. **Uncertainty states.** I distinguish exact, bounded, conjectural, unknown, not
   computed, and not applicable. Every assertion in the current corpus is
   `exact`, so the other states are untested.
   *Are those the right states? Is `bounded` useful, or a distraction?*

6. **Evidence granularity.** Evidence is linked per assertion in the contract,
   but every space currently has a single Evidence record.
   *Would you ever check a per-value source, or is page-level provenance enough
   for your purposes?*

7. **Certificates.** The contract has a placeholder and the corpus has none: no
   theorem checks, no verification certificates.
   *Worth modelling now, or is that a later problem?*

---

## Part 3 — The questions topologists actually ask (20 minutes)

This is the part I most need. Concrete examples beat abstractions.

Ask him to talk through:

- **Five queries you would run this week**, in your own words. "Find me a space
  with…", "which spaces have…".
- **What you do first** when you look up a space you half-remember.
- **Integral versus *p*-local.** Dan said he does not care about integral
  coefficients; rational and *p*-local are what he uses. Do you agree? Is there a
  case where you need the integral torsion *order*, not just its presence? (The
  `Z/4` versus `(Z/2)^2` distinction is invisible to `F_2` alone.)
- **Search by property or by name** — which is more common in your work?
- **Vanishing and boundedness.** Do you want to filter on "vanishes above degree
  *n*"? How do you phrase it when you ask a colleague?
- **Cup products.** Do you search on ring structure, or only read it once you have
  the space?
- **Comparison.** Would you ever want two spaces side by side?
- **Spectra and Steenrod modules.** Should those be in the same tool as spaces,
  or is that a different product?
- **What would make you stop reaching for nLab, LMFDB, or KnotInfo** for this kind
  of question?

---

## Part 4 — Product surface (10 minutes)

- On a space page, what is the **first** thing you want to see? What is noise?
- Would you cite a query result? What would a citable result need — a stable URL,
  a snapshot id, a date, a source list?
- Do you read this kind of thing on a laptop or a phone?
- Is there anything the current single-file atlas does that you would miss?

---

## Part 5 — Decisions to leave with (5 minutes)

1. **The offline `dist/atlas.html`**: keep it as a downloadable export, or drop
   it? (This one is currently unresolved and blocks nothing, but I want his view.)
2. **Coefficient priority**: should the interface lead with rational and *p*-local
   coefficients, with integral as a secondary axis?
3. **Duplicate ring claims**: show all, or one plus a label?
4. **Review timing**: is there a version he would want to review before it goes
   public, or is after-publication review fine?

---

## What I owe him afterwards

- The four decisions written up, in the issue tracker, within a day.
- A follow-up only if his answers change something material.

## Open questions I should not pretend to have answered

- Whether every space genuinely lacks an independent cross-check, or whether the
  corpus simply does not record one.
- How much of the 194-space corpus has been checked by a human at all.
- Whether the spectra work and the spaces work should ship as one product.

---

## Notes

<!-- fill in after the meeting; keep takeaways, not a transcript -->
