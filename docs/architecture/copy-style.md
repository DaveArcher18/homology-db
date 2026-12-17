# Copy style guide

Accepted 2026-12-16 with Gabriel, under ticket #63. Applies to every
reader-facing word on the site: page copy, headings, labels, buttons, empty and
error states, citations, metadata and the feedback surfaces. The terminology
rules follow `GLOSSARY.md`; the non-negotiables follow the trust decisions.

## 1. Voice and audience

- **A reference, not a textbook.** LMFDB is the closest model: a formal,
  academic reference that gives a definition and points onward, rather than a
  course that explains a subject.
- **Register:** formal, calm and precise. Plain sentences, active voice, no
  hype or marketing adjectives (*powerful*, *seamless*, *rich*), no exclamation
  marks or emoji. Contractions are allowed only where they read naturally.
- **Person:** “we” is the atlas and only for what the atlas actually does;
  “you” is the reader. Space, theorem and query pages stay impersonal or
  address “you”.
- **What the reader knows:** assume they know what singular homology is; do not
  assume more. When a term is used, link a definition rather than lecture on it.
  Prefer a Mathlib definition when one exists, and Wikipedia as well. The atlas
  is not the place to learn algebraic topology from scratch.

## 2. Names and terms

- **The platform name is not settled yet** (IHTDB and a Latin alternative are
  both live candidates). Until it is decided, running copy says “the atlas” and
  the existing wordmark is not changed in code. Do not invent a new brand here.
- **The source of the data:** first mention “Gabriel Ong’s `cohomology-tables`”;
  later, “`cohomology-tables`”. Do not call it “upstream” or “the source” on its
  own. Credit is joint work.
- **Use `GLOSSARY.md` terms.**
  - *space* / *homotopy type* for the object; avoid “object”, “subject”.
  - *query* for a structured request; *search* for text matching. Never call
    text search a query or a structured query a search.
  - *coefficient theory*, not “coefficients” bare.
  - *coverage* for what is known and what licenses a claim.
  - *not computed* is a status; *not recorded* means no row; *unknown* is a
    statement about knowledge. They are not interchangeable and none is zero.
  - *browse group* (or a narrower descriptive label) for navigation; reserve
    *family* for a mathematical family.
  - *derived* means produced by a rule; *computed* means produced by a named
    engine. Neither is *reviewed*.
- **British spelling** (*catalogue*, *labelled*). Sentence case for headings.
- **Banned claims:** “verified”, “reviewed”, “trusted”, “guaranteed”,
  “error-free”, “withheld”. The review statement is standardised on
  **“No human review yet”** — on Trust and the space-page top line, not in the
  footer.

## 3. Mathematics is text

- Never show raw TeX commands, braces, backslashes, control words, source
  strings or script names to readers. A macro the renderer does not know is a
  bug, not output.
- Use blackboard `ℤ`, `ℚ`, `𝔽ₚ` (and `ℂPⁿ` / `ℝPⁿ` where that is the name) in
  body copy and data; serif math with real superscripts and subscripts in
  visible names and prose: `ℤ²`, `ℤ/2`, `𝔽₂`, `ℂP²`, `ℝP⁶`, `S⁵`, `T²`, `πₙ`,
  `π₂`, `M₃,₃`, `β` (never `\beta`, `/beta`, raw `^` or `_`).
- Twisted products and connected sums must read as mathematics: `S² ×̃ S¹` and
  `#`, not `\widetilde{\times}` or `\#`. A point is “Point”, not `\ast`.
- TeX source stays in the corpus and `aria-label`s; the visible page uses the
  rendered form. Fix the renderer or the source rather than letting TeX leak.
- Tables may keep compact `mono` notation, but it must follow the same symbols
  as the prose.

## 4. Cautions, provenance and claims

- **Say what is known first.** A caveat appears where the reader meets the
  relevant data, once: the Trust page for the full explanation, and a short
  local note beside a table when that table needs one.
- **No repeated warnings in global chrome.** No “unknown/not computed is never
  zero” line in the footer or header, and no blanket caution repeated on every
  page. The footer stays a quiet contact/trust surface.
- **Provenance is available, not shouted.** The default view says what a value
  is and, briefly, where it came from (“Computed by FpKernel from a Sage model”,
  “Derived by the projective rule”). Script/export names, commit hashes, dates,
  raw facet labels and rule identifiers belong behind an expandable provenance
  detail or on Trust; readers should not see them unless they ask.
- Preserve the non-negotiables: absent data is never a mathematical zero;
  derived is never a review; coverage is what licenses a zero; provenance never
  becomes a claim of correctness.
- The reader is never told the mathematics is “correct” or “reviewed”. Point to
  the check they can run and the evidence that exists.

## 5. Headings, links and citations

- Sentence-case headings; descriptive statements over rhetorical questions.
  Examples: “Where the values come from” (not “Why can we trust the results?”),
  “What coverage means” (not “Complete has a meaning”), “How to check the data”
  (not “How to check us”), “No human review yet”.
- Page titles: `Page · <brand>`; metadata descriptions state what the page
  shows, not a sales pitch.
- Link text is the destination, never “click here”. Use `↗` only for links that
  leave the site; internal links (including the feedback form) have no arrow.
- Citations: author, title, year, then the locator. Example:
  `Hatcher, Algebraic Topology (2002), Theorem 4.32 and Corollary 4.33`.
  Keep the producer’s combined citation string when it is the provenance; do
  not silently split or alter it.

## 6. Interface microcopy

- **Buttons:** `Run query`, `Add condition`, `Clear all`, `Send feedback`,
  `Request a space`. Same verb as the action, same label everywhere.
- **Loading:** `Running…`, `Sending…`. **Errors:** say what happened and what
  to do, with technical detail in a muted line; never show a `next dev`
  instruction to a reader. **Empty states:** `Nothing matches that search.`,
  `Nothing recorded satisfies every condition.`, `Not recorded.`, `No record.`
- **Feedback form:** intents `Correct a value or provenance`,
  `Request a space or feature`, `Offer to review or contribute`,
  `General question`; fields `Message`, `Name (optional)`,
  `Email (optional, for a reply)`; inline success `Sent. Thank you.`; failure
  `The feedback could not be sent. Try again.` No modal or popup.
- **Thumbs:** accessible labels/titles `Helpful` and `Not helpful`; tiny ghost
  icons, no visible label, no popup, no thank-you; a subtle active fill only.
- **Footer:** `Send feedback`, contact email, GitHub repository, `Trust`,
  `Privacy` (footer-only), data attribution `cohomology-tables` (CC0-1.0), code
  MIT. No caution line.

## 7. Governance

- The maintainer owns this guide; Gabriel is consulted on mathematical
  terminology and claims. Changes are small, recorded in the repository.
- Apply the guide across all surfaces in one pass, then keep new copy within
  it. A short checklist for every copy change:
  1. Is it plain, precise and free of hype?
  2. Does it use the glossary term and the standard notation?
  3. Is any caveat stated once, in the right place?
  4. Is any internal provenance detail hidden behind disclosure/Trust?
  5. Does it avoid every banned claim and keep “No human review yet” intact?
- Tests and smoke checks should pin the standard phrases (“No human review
  yet”, the banned words absent from rendered pages) where practical.
- Before/after examples from the pass:

| before | after |
| --- | --- |
| no human review recorded | No human review yet |
| Why can we trust the results? | Where the values come from |
| Structured search / Searching… | Structured query / Running… |
| F2, F3, F5 in the coefficient picker | 𝔽₂, 𝔽₃, 𝔽₅ |
| \beta, \widetilde{\times}, \ast | β, ×̃, Point |
| Facets — · catalogue derived:projective · upstream label derived:RP6 | Provenance (collapsed): derived from the standard cell structure by projective-rule/1 |
| Unknown, missing and not-computed states are never treated as zero. (footer) | (only on Trust, and a local note where needed) |
