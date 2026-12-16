# Click-to-check disclosure and a values-first space page

Status: accepted. 2026-12-16. Resolves Wayfinder ticket #73 under map #61.

## 0. Why this needed a decision

The space page had grown into a provenance report as well as a reference page.
Before the values a reader gets a trust line, a homotopy lead, claims and a
theorem block, a status column in every homotopy row, an origin line, script
names and dates under Steenrod operations, a `Sources, models & provenance`
section, and a footer of raw facet, catalogue and upstream labels. On 2026-12-16
Gabriel and David agreed the atlas should be values first: **the provenance and
checking stay available, behind a click**.

This is a progressive-disclosure decision. Nothing is deleted from the record;
the default view stops paying for details most readers do not need.

## 1. Principles applied

- **Experience First.** The page's core job is showing the mathematics. Every
  control on the default screen must earn its place; the pipeline is not the
  product.
- **Subtract Before You Add.** Remove the visible provenance clutter first,
  then build one disclosure on the smaller base. Do not keep a disclosure for
  each old block.
- **Minimize Reader Load.** One question ("where does this come from?") has one
  place to answer it, under the title. One control, flat headings inside.
- **Redesign from First Principles.** Begin with a values-first page and add
  provenance as one optional layer; do not bolt a hide/show onto the old layout.
- **Exhaust the Design Space.** Three shapes were considered before choosing:
  a disclosure per section, a separate provenance page, and one page-level
  disclosure (chosen). The per-section route adds six or seven repeat controls;
  the separate page makes checking a navigation away from the value. One
  page-level disclosure keeps the answer beside the page and the click cheap.
- **Prove It Works.** The build ticket verifies the default view, the open
  disclosure, keyboard and mobile use against the built page, not only a
  passing build.

## 2. User stories

1. As a mathematician arriving from ALGTOP-L, I want a space page to open with
   its invariants and values, so I can judge the atlas in seconds without
   reading about the pipeline first.
2. As a reader checking a value, I want one clearly labelled **Provenance &
   checks** disclosure directly below the space title, so I know where to look
   and the answer is one click away.
3. As a sceptical reader, I want the open disclosure to show origin, computation
   or rule, coverage, citations, homotopy theorem and status detail, raw record
   identifiers and verification commands under plain headings, so nothing is
   hidden permanently.
4. As a reader relying on zeros and gaps, I want coverage to stay visible next
   to the coefficient picker and not-computed rows to stay explicit, so the
   simpler UI never turns a gap into a zero.
5. As a keyboard or screen-reader user, I want a native disclosure control
   with a clear name and logical focus order, so I can open it, read it and
   continue.
6. As a mobile reader, I want the disclosure to open inline without horizontal
   scrolling or a separate page.
7. As a reader returning to a space, I want the disclosure closed on every
   visit, with no popup and no remembered state, so the default page stays
   quiet.
8. As a reader leaving feedback, I want the thumbs on the visible data
   sections and not on the hidden provenance panel, so feedback still measures
   the content I actually use.
9. As a checker, I want the disclosure to name the raw record fields and link
   to the Trust checks and commands (`/api/health`,
   `python3 scripts/verify_v01.py --remote`), so I can reproduce a value or the
   build.
10. As a maintainer, I want one disclosure pattern on every space page and
    tests that prove every moved detail still exists inside it, so the UI can
    be simpler without losing provenance.

## 3. Decision: the default space page

Shown without a click:

- breadcrumb, title, and the short metadata line (dimension, parameter,
  topological type);
- **Homotopy groups** (when a record exists): the π₁ value line and a
  **Degree | Group** table. A value row shows its group; `not finitely
  generated` stays in the group cell; not-computed rows say `not computed`,
  never `—` or `0`. The separate status column is gone;
- **Invariants**: the coefficient picker, with the compact coverage label
  (`Coverage: complete through degree 4`, or the appropriate claim) kept
  beside the values; the Homology and Cohomology tables; Cohomology ring; Cup
  products; Steenrod operations; Characteristic classes;
- the feedback thumbs on the data sections and the bottom **Send feedback**
  link.

Removed from the default view and moved into the disclosure:

- the top `No human review yet · How to check` line;
- the homotopy claim list, theorem block, status column and status note;
- the origin/engine sentence under Invariants;
- the Steenrod provenance line (generator, versions, commit, date, check
  counts);
- the `Sources, models & provenance` section;
- the raw `Facets / catalogue / upstream label` footer line.

The Trust page keeps the long explanation, coverage table, limits, checks and
`No human review yet`. `No human review yet` also remains the first line inside
the disclosure, so the space page still carries the statement.

## 4. Decision: the disclosure

One native `<details>` element per space page, placed directly after the title
metadata and before Homotopy/Invariants. Its `<summary>` reads
**Provenance & checks**. It is closed by default and has no persistent state.
Inside, flat plain headings (no nested disclosure, no tabs):

1. **Review** — "No human review yet." plus links to `/trust/#review`,
   `/trust/#check` and `/trust/`.
2. **Origin and coverage** — the computed/derived/catalogue-derived sentence
   with the engine/rule and citation; the coverage claim; the upstream commit.
3. **Homotopy** (when a record exists) — a compact degree-by-status summary
   (computed, known by theorem, zero by theorem, not finitely generated, not
   computed), the theorem name/statement/citation links behind the claims, and
   the π₁ transcription citation.
4. **Computation provenance** — Steenrod generator/version/commit/date/check
   line and any theory-level model/engine/citation detail not in the origin
   sentence.
5. **Sources** — the citations list formerly in `Sources, models & provenance`.
6. **Raw record and checks** — facet hash, catalogue source, upstream label,
   corpus identity link (`/api/health`), the `verify_v01.py --remote` command,
   and links to the schema, corpus and repository.

No data row, status, theorem, citation, hash, label or verification command is
dropped; each either stays visible or is present inside this one disclosure.
Copy inside the disclosure follows `docs/architecture/copy-style.md`.

## 5. Consequences

- **Feedback slots.** The `space:sources` thumb retires: the section is no
  longer on the default page and the disclosure is not a thumb target. The
  space-page slots are `space:homotopy`, `space:groups`, `space:ring`,
  `space:products`, `space:steenrod`, `space:classes`. This amends the slot
  list in ADR 0013.
- **The copy pass** runs after the disclosure build (#71 is blocked by #74) so
  it audits the final simpler markup once.
- **Tests** must assert the default page no longer contains the removed lines
  and that the disclosure is present with the moved content reachable.
- **Trust** remains the exhaustive page; the disclosure links to its sections
  rather than duplicating its long explanation.
