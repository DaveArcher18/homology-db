# Copy style questionnaire

Draft for the meeting with Gabriel, under ticket #63. The answers decide
`docs/architecture/copy-style.md`; no code changes here.

Circle or write an answer per question. If a question is not worth discussing,
mark it "leave to David".

## 1. Audience and purpose

1. Who is the main reader? (algebraic topologists; graduate students; general
   mathematicians; all of the above)
2. Is IHTDB a reference/database first, or also a teaching tool?
3. What should a reader assume is already known — `π_n`, cohomology rings,
   Steenrod operations, `HZ`/`HF_p`? When should a term be defined or linked
   instead of assumed?
4. Finish this sentence: "IHTDB is a _______."

## 2. Voice and register

5. Choose 3–5 voice attributes (plain, precise, calm, direct, generous, dry,
   modest, practical, authoritative). Which two are explicitly *not* wanted?
6. How formal is the register?
   - academic paper
   - technical reference like LMFDB
   - documentation like GOV.UK / Google developer docs
   - friendly product like Mailchimp / Monzo
7. Is "we" allowed? Only in the atlas's own explanatory pages (Trust, Privacy,
   feedback), or everywhere? Does "we" include Gabriel and contributors, or
   only the atlas?
8. Is "you" the reader everywhere else?
9. Are contractions allowed ("don't", "we'll")? Any exclamation marks or emoji?
   (Proposed: contractions yes, no exclamation marks or emoji.)

## 3. Naming and terminology

10. Platform name: **IHTDB** — the full title printed once as "Invariants of
    Homotopy Types Database" or "The Invariants of Homotopy Types Database"?
    ("Database of Invariants of Homotopy Types" initials are DIHT, not IHTDB.)
11. How do we name the data and author? Proposed first mention: "Gabriel Ong's
    `cohomology-tables`"; later: "`cohomology-tables`". Does Gabriel want a
    different credit or citation form?
12. Preferred terms — mark keep / change / avoid:

| concept | proposed word | avoid |
| --- | --- | --- |
| the object | space, homotopy type | object, subject |
| structured request | query | search (for a query) |
| text filter | search | query (for search) |
| ring spectrum | coefficient theory | coefficients (bare) |
| data claim | coverage | completeness (bare) |
| computed by rule | derived | verified |
| value absent | not recorded | zero, missing (bare) |
| value not computed | not computed | unknown, zero |
| review state | no human review yet | reviewed, verified, trusted |
| browse grouping | browse group / family? | — (the glossary says browse group, pages say family) |
| producer's repo | `cohomology-tables` | upstream (bare), source |
| the whole site | IHTDB / the atlas / the database? | app, platform, tool |

13. British spelling throughout (`catalogue`, `labelled`)? Oxford comma?

## 4. Provenance, uncertainty and trust

14. How should a page say where a value came from in one sentence?
15. Where do caveats live?
    - Trust only
    - a local note beside the table when the caveat is about that table
    - both, carefully
    - never in the header/footer (agreed: no repeated global cautions)
16. Where does "No human review yet" appear: Trust and space pages only, or
    also elsewhere?
17. Which claims are banned? Proposed: "verified", "reviewed", "trusted",
    "error-free", "guaranteed", "withheld". Anything else?
18. How much of the pipeline vocabulary belongs in reader copy
    (`FpKernel`, `projective-rule/1`, facet hash, `corpus/`, D1)? Where is the
    boundary between page copy and Trust detail?

## 5. Mathematical typography and numbers

19. `Z`, `Q`, `F_p` in prose and tables, or blackboard `ℤ`, `ℚ`, `𝔽`?
    (Data tables currently use `Z/2`, `F₂`; some names use `ℤ`.)
20. Spaces: `CP²`, `RP⁶`, `S⁵`, `T²`, `πₙ`, `π₁`, `M₃,₃` with Unicode
    superscripts/subscripts in visible text, never raw `^`/`_`?
    Any exception for code/monospace cells?
21. `CP²`/`RP⁶` or `ℂP²`/`ℝP⁶`?
22. Ranges: en dash (`3–16`)? Degree labels `n = 6` or bare `6`?
23. Numbers: thousands separators (`1,484` not `1484`)? Counts as digits or
    words (`212 spaces`, `three conditions`)? Pluralisation of `π₁`/`π_n`?

## 6. Headings and page structure

24. Sentence case for all headings? Questions allowed or statements preferred?
25. Page title pattern: `Page · IHTDB`? Keep the tagline "Spaces and their
    invariants"?
26. Are kickers and ledes wanted on every page, or only landing/explainer
    pages? Maximum lengths?
27. Heading rewrites to react to:
    - "Why can we trust the results?" → "Where the values come from"
    - "One number, end to end" → "From the source to this page"
    - "How to check us" → "How to check the data"
    - "“Complete” has a meaning" → "What coverage means"

## 7. Links and citations

28. Link text: descriptive phrases, never "click here". External links get `↗`?
29. Citation format: full reference plus locator? Example:
    `Hatcher, Algebraic Topology (2002), Theorem 4.32 and Corollary 4.33`.
    Any house style for papers/datasets?
30. Do we link terms to the glossary inline, or only explain on Trust?

## 8. Interface microcopy

31. Button verbs: `Run query`, `Add condition`, `Clear all`, `Send feedback`,
    `Request a space`. Any changes? Loading states: `Running…`, `Sending…`.
32. Errors: what happened + what to do; technical detail in a muted line; no
    developer instructions in user copy. OK?
33. Empty states: `Nothing matches that search.`,
    `Nothing recorded satisfies every condition.`, `Not recorded.`,
    `No record.` Consistent enough?
34. Thumb controls: accessible labels `Helpful` / `Not helpful`, no visible
    text, no popup or thank-you. OK?
35. Feedback intents: `Correct a value or provenance`,
    `Request a space or feature`, `Offer to review or contribute`,
    `General question`. Field labels: `Message`, `Name (optional)`,
    `Email (optional, for a reply)`. Inline success: `Sent. Thank you.`;
    failure: `The feedback could not be sent. Try again.`. OK?
36. Do readers see internal identifiers (`projective-rule/1`, `FpKernel`,
    `facets_sha256`, `derived:RP6`)? On which pages?

## 9. Real style guides to borrow from

Public examples for tone and structure:

- Google developer documentation style guide — https://developers.google.com/style
- Microsoft Writing Style Guide — https://learn.microsoft.com/en-us/style-guide/welcome/
- GOV.UK style guide — https://www.gov.uk/guidance/style-guide
- Mailchimp Content Style Guide — https://styleguide.mailchimp.com/
- Shopify Polaris content — https://polaris.shopify.com/content
- Apple Style Guide — https://support.apple.com/guide/applestyleguide/welcome/web

Which one is closest to what IHTDB should feel like, and what specifically do
you want to borrow? Does LMFDB's tone feel like the right neighbour?

## 10. Governance

37. Who owns the guide and signs changes? Is Gabriel a reviewer for
    mathematical terminology and claims?
38. Where does it live (`docs/architecture/copy-style.md`) and how often is it
    revisited? Is a short review checklist required on every copy change?
39. Should tests enforce a few rules (for example, no "verified" or "reviewed"
    in rendered pages, "No human review yet" present on space pages)?

## 11. Before/after examples to react to

- Home lede (now: "homology and cohomology…") → broaden to homology,
  cohomology, homotopy, Steenrod operations, characteristic classes and query.
- Home kicker "A topology reference" → "A read-only atlas" or "A database of
  invariants of homotopy types".
- Footer: drop "Unknown, missing and not-computed states are never treated as
  zero"; leave Trust to say it once.
- Space page top line: "no human review recorded" → "No human review yet".
- Query kicker "Structured search" → "Structured query"; loading "Searching…"
  → "Running…"; remove the `next dev` instruction from the error.
- Missing value: "Not recorded."; absent table: "No record."; table cell dash
  where a dash reads better.
- Trust headings: the four rewrites above.
- Brand: "Homology Atlas" everywhere → IHTDB (pending the name decision).
