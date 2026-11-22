# Work state

Status: ACTIVE

## Objective

Find the way to a locked, buildable v0.1 plan: a hosted, read-only, queryable
atlas on Cloudflare's free tier (D1 for queries), standing on a canonical data
contract validated against all 194 spaces, built from a codebase culled to
something one person can review end to end.

## Active map

GitHub issue #17 — `wayfinder: v0.1 atlas plan`
(<https://github.com/DaveArcher18/homology-db/issues/17>). Child tickets are its
sub-issues; the frontier is the open, unblocked, unassigned children.

## Control mode

`INTERACTIVE_ONLY` — this chat is the sole control plane. The standalone
`resume-homology-db-hard-push` automation is paused and must not be re-enabled
without an explicit user request here.

## Current ticket

None claimed. The schema decision (#33) closed on 2026-11-22; the next
recommended ticket is the full-corpus load test against `schema/v0.1.sql`
(#21), then Steenrod storage (#34).

## Active run lease

Claimed by: none. Interactive chat only.

## Last checkpoint

- 2026-11-22: Core schema decided and closed (#33). `schema/v0.1.sql` — nine tables
  and one view, applying cleanly to SQLite, every revision tested against a scratch
  database. A subject is a homotopy type; degrees are rows; a theory replaces the
  coefficient system; one `rank` column; torsion as rows with a `group_values`
  reading view; coverage keyed by (space, theory, variant, aspect); homology stored
  unreduced only; coefficients restricted to PIDs. ADRs 0007 (D1 is the canonical
  store; static pages are derived, with the runtime-fetch escape hatch at 500 MB or
  10,000 files) and 0008 (the schema). Research closed: #31 data audit, #32
  representation survey, #24 Cloudflare limits. Framework #19 locked. The Gabriel
  meeting (#18) is recorded in `docs/meetings/2026-11-18-gabriel-notes.md`. Frontier
  now: #21 full-corpus load test, #22 data path and exporter, #23 query mechanism,
  #25 repo layout, #27 topologist questions, #29 JS budget, #30 glossary rebuild,
  #34 Steenrod storage, #35 infinite subjects.
- 2026-11-17: Wayfinder map charted as GitHub issue #17 with eight decision
  tickets. Destination locked after grilling: v0.1 is a hosted, read-only,
  queryable atlas on Cloudflare's free tier with D1 answering structured
  queries, a data contract validated against all 194 spaces, and a codebase
  culled to a reviewable size (no file over 500 lines). Out of scope: pattern
  language, similarity, natural language, MCP, corpus growth, Postgres,
  external review as a gate, UI graphics, GPU work, family reviews #12/#13.
  Blocked edges: framework lock (#19) waits on the spike review (#18); D1 query
  architecture (#23) waits on the limits research (#24), which is running.
  Both frontend preview servers were restarted for review at
  `http://localhost:4321` (Astro) and `http://localhost:4322` (Next static).
  Nothing pushed; spike branch `spike/session-1` unchanged.

- COMPLETE: static reading improvement live. Source66b5507, release7174f93;
  Pages34034689672 succeeded. Live HTTP200 bytes match the 5,280,258-byte artifact
  SHA-256`516648907cebad4ee275f4c8bf7bffb5a93a1b01557f7e449066551b036a459f`.
  All42-page visual audit, independent source review,189 tests (3 optional skips),
  deterministic rebuild and all3 frozen/live Chrome suites pass. No mathematics
  or human-review binding changes. No settings agent/backend. Current Codex
  in-app checks could not run because the Mac was locked; not claimed as passed.
- Space reading implementation complete for final review/release. All 42 pages
  visually audited; 169 coefficient views pass the new browser reading suite.
  Existing family/navigation suites pass, including 11 widths and browser zoom.
  Mathematical inputs are unchanged. Codex CUA remains unavailable while the Mac
  is locked; isolated Chrome checks are not represented as in-app verification.
- COMPLETE: navigation repair live. Source346af91, release8e5f3a6,
  Pages run34033019164 succeeded; HTTP200 live bytes match5,270,111-byte
  artifact SHA-256`912776cb004a7312a0272ccc4e42170140b95fa3a154bd0a6f59abfd2136a98e`.
  Final/live browser suites pass11 widths,33 picker selections,actual125%/200%
  zoom,21 family views,42 legacy spaces,49 spectra; Codex live About/return
  interactions pass. Full189 tests OK (three optional skips), independent review
  and deterministic rebuild pass. Mathematics and human-review bindings unchanged.

- Navigation repair source346af91 verified:189 tests (three optional skips),
  independent source review, deterministic rebuild, both final-artifact Chrome
  suites and Codex in-app checks pass. Artifact5,270,111 bytes SHA-256
  `912776cb004a7312a0272ccc4e42170140b95fa3a154bd0a6f59abfd2136a98e`.
  Next authorized publication and live checks. Mathematical bindings unchanged.

- Approved navigation repair started. No mathematical content or review bindings
  may change. Root picker/tests/release; UI agent routing/template/CSS. Next
  real control/About checks at all diagnostic widths and in-app browser.

- COMPLETE: family workbench live at https://davearcher18.github.io/homology-db/.
  Source `226154f`, release `58a37e4`, Pages run `34028730728` succeeded.
  HTTP200 live bytes equal reviewed artifact (5,280,726 bytes; SHA-256
  `b10946df9aa2af465f3b186c2ed9ad435cdfd8448f2bdcb8f34f7bd73907b1d9`).
  Final live matrix passes 21 family views, 42 space routes, 49 spectra,
  21 responsive cases and interactions with zero console errors. All189 tests
  passed (three optional consumers skipped), independent reviews and clean
  deterministic gate passed. Human math review remains pending. No outreach.

- Full 189-test suite passed (three optional consumers skipped), independent
  math/integration review and browser matrix passed. Source `226154f`; candidate
  5,280,726 bytes SHA-256 `b10946df9aa2af465f3b186c2ed9ad435cdfd8448f2bdcb8f34f7bd73907b1d9`.
  Deterministic rebuild gate passes. Exact next action is authorized publication
  followed by Pages/live byte and browser verification.

- Family implementation frozen for browser/full regression. Twenty focused
  family, independent cellular/product oracle and review/integration tests pass.
  Independent math and source-bound integration reports are in active map dir.
  Closed raw-TeX RP formula fallback, old /4 validation regression, ambiguous
  reduced-download conventions. Current artifact still old release until clean
  source commit/build; its expected stale-input gate failure is not waived.

- Family-workbench next cycle explicitly authorized. Contract and claimed ticket
  are in `.scratch/family-workbench-v1/`. Existing tracked baseline is clean;
  pre-existing untracked stable-preview files preserved. Next: general family
  engine, workbench UI, review intake, independent checks and publication.

- Complete and live at https://davearcher18.github.io/homology-db/. PR #3 merged
  as `03d65e2`; final icon packaging source `a59e40a`, artifact `0cc3e66`.
  Pages run `34025164986` succeeded. Live HTML equals the committed 5,238,562-byte
  artifact, SHA-256 `04e7a9d069eb1939e422f7110834fa4acbf76a996c1b2f6967e5047f7e80b3aa`.
  Final live browser checks pass all 65 field views, 42 space routes, 49 spectrum
  routes and 21 responsive cases with no console errors. Source input hash
  `3d9cbc9ab90d4dbe6f450568f7d08157a52103cd87a0a1993f4c6da38c89c3d8`.
  All requested core mathematical coverage is present; human review remains pending.
  Final packaging-only icon change passed 17 static tests, deterministic gate,
  independent packaging review and live checks after the 169-test implementation
  suite. No implementation or publishing action remains. See
  `.scratch/classical-spaces-v1/TRY_IT.md` for review tasks.

- Final source-bound verification passed: 169 tests, three optional consumers
  skipped; full browser matrix and clean deterministic rebuild pass. Source
  commit `2e576bd`, artifact commit `b6a0ac9`; HTML 5,238,250 bytes, SHA-256
  `e6185d5f3365081e42e0d2f18ed4db02c292b4860f3640c15c406cc178877bfe`.
  The release branch is pushed. Next: merge preserving source commits and verify
  GitHub Pages/live bytes. Human mathematical review remains pending.

- Implementation complete on `agent/classical-spaces-v1`: 65 sourced ring records,
  88 rational homology derivations, the student UI, contextual JSON downloads,
  and read-model `/4`. Independent mathematical and integration review passed;
  exact implementation input hash `8234c3794ca3d18070a9eb50161ba251da30dff75b6d55469ac4c2c714676388`.
  All 15 classical tests and the accepted-spectrum deterministic release check
  pass. Browser checks passed 65 field views, 42 space routes, 49 spectrum routes,
  reduced-state isolation, keyboard/search/history/knowl/download interactions,
  and desktop/390/320-pixel layouts. Files are now frozen for the final source
  commit, source-bound artifact build, full regression run and Pages publication.
  The final full suite must run after the freeze: an earlier concurrent run
  correctly rejected fixtures bound to pre-repair source hashes.

- 2026-09-06: Read the planning-meeting transcript and grounded the next iteration
  in the existing corpus/exporter/UI. David selected both theories with rings
  central, a small textbook core, and fields first retaining Z. Recorded the
  proposed 13 existing spaces, page reading order, coverage/provenance contract,
  source-qualification frontier, and acceptance scenarios. This is planning only;
  no data, runtime, artifact, or deployment changes were made. Existing untracked
  stable-preview artifacts and presentation-feedback files remain untouched.

- Follow-up friend feedback is captured as open ticket 08, `Explore nested
  mathematical knowls`. A knowl is treated as reusable inline exposition, not
  merely a tooltip; the future investigation explicitly covers definitions for
  Steenrod operations and guarded nesting. Existing revisioned knowledge
  records, knowledge-to-knowledge links, and the ordinary-space knowl UI are
  the starting point. No implementation, mathematical content, review state,
  or deployment changed in this checkpoint.
- Ticket 07 is locally resolved without changing the cw49 corpus or review
  state. Reviewed source commit `58c7e4e` produces a 5,084,430-byte atlas at
  SHA-256 `0233958c69beeac7c75540d7bcd0d0ee11cc6e425e30a9100f7012783e4ecb7d`;
  an independent clean export is byte-identical. The exact preview gate passes
  a fresh deterministic rebuild with 42 spaces, 49 spectra, 48 finite modules,
  one `tmf` profile, and `public_review_preview` state. The full suite passes
  154/154 with three documented optional external-consumer tests skipped.
  Fixed-point specification and standards re-reviews report no actionable
  defect. Desktop QA covers every spectrum and existing space route; narrow
  and keyboard QA covers the friend-facing presentation paths. PR #2 was
  merge-committed as `fbdae1d` so source provenance remains in main history;
  Pages run `31305860160` passed. The live HTTP body is byte-identical to the
  reviewed artifact at the same size and SHA-256. Live Home, `#spectra`, and
  curated `#spectrum=ceta` smoke checks confirm the update copy, provisional
  foundations note, imported-unreviewed status, raw cw49 metadata, semantic
  TeX, spoken basis notation, and exact-zero/nonzero table states. No
  implementation or deployment work remains; the next iteration should start
  from concrete friend feedback.
- The worktree started from synchronized `origin/main` at `4f0626b`, with only
  pre-existing untracked review artifacts plus the local Converge evidence.
  The local `gh` CLI token is stale; Git transport and the connected GitHub app
  remain the intended publishing path after local verification.

- The imported-unreviewed cw49 feedback preview is live at
  <https://davearcher18.github.io/homology-db/>. GitHub Pages workflow
  `31126911171` passed from `main` commit `e4a1dfb`; the public 5,071,504-byte
  body is byte-identical to `dist/atlas.html` at SHA-256
  `5562e0cada18cf2fa1c0d0e7a1761272cf7ecdd3bb2c8176a417cc12abb61c29`.
  It exposes all 49 spectra while labeling the release
  `public_review_preview` and every imported spectrum `imported_unreviewed`.
- PR `#1` records the reviewed implementation. The 151-test suite and focused
  release checks pass; all 48 finite modules pass the pinned Bruner and
  SSeqCpp consumers, while 46 finite sseq modules plus the fixture pass and
  three degree-256 parser resource limitations remain documented. No Dan
  acceptance was manufactured, and the accepted-release path remains intact.

- Source commit `6ed04e060cf9727e8efdd275169b6e9c15b561a9` implements the
  complete 49-spectrum stable-first corpus, append-only migration 0005,
  canonical module contract, deterministic Bruner/sseq/SSeqCpp adapters,
  production materializer, spectrum routes, and acceptance-aware release gate.
  Source revision inputs are clean at SHA-256
  `32add49eb05476ead6121a9fa790d068cfe42bdc33c7cbb7579231302794a155`.
- The local review atlas is 5,071,543 bytes at SHA-256
  `17985da48b7f004deb19d36589f19095b3cd768873cb333a6ec68fd25e9968a7`.
  Its review packet is SHA-256
  `6d0b9125274cd79c8009ed9addaee5f7623e25bcd9ab64840b7413c20ffb750c`
  and coverage report is SHA-256
  `e1d06b8e7533c308a35523a83d13bd5c88546b8f51eb932b7d864c27a565cc7e`.
  A second clean build reproduced all three artifacts byte-for-byte.
- The full 147-test suite passes with the pinned real Bruner 1.9.5, sseq, and
  SSeqCpp consumers enabled. Independent code/release review and exact-artifact
  desktop, 390-pixel, and 320-pixel browser QA found no release blocker.
- No Dan acceptance has been fabricated. The candidate is correctly rejected
  by the release gate, while the existing 42-space `dist/atlas.html` remains
  unchanged at SHA-256
  `99250df50129a70a3734944c3ce780909e0ce02e9dff49a2ca872c26ac4e43f9`
  and passes the legacy-only gate. Exact next action after written acceptance:
  add the documented acceptance record, materialize the finalized Snapshot,
  rebuild `dist/atlas.html`, and run the two-build Pages gate before publishing.

- Commits through release artifact `3438f08` were pushed to synchronized
  `main` without force or remote divergence. GitHub Pages workflow
  `30007764780` passed in 15 seconds. The public URL returned HTTP 200 with
  `text/html; charset=utf-8`; its 4,169,450-byte body is byte-identical to
  `dist/atlas.html` at SHA-256
  `99250df50129a70a3734944c3ce780909e0ce02e9dff49a2ca872c26ac4e43f9`.
  Live desktop and 390×844 browser smoke checks confirm no horizontal overflow,
  the quiet 17-family search landing state, one finished object disclosure,
  one feedback path, and no query-string access to reviewer controls.
  Objective-level release verification is complete; no implementation or
  deployment work remains on this ticket.
- The review-corrected source is committed through `7f33ebc`. The deterministic
  `dist/atlas.html` is 4,169,450 bytes at SHA-256
  `99250df50129a70a3734944c3ce780909e0ce02e9dff49a2ca872c26ac4e43f9`,
  is byte-identical to a second clean export, and embeds clean source
  `7f33ebc58451a75f85a7c2f0274edd9057d43bfc` with source-input SHA-256
  `97452364ee60b05cfa9d320afba95a5e716cafeb7d8494e7e0c9ffd4dbc69146`.
  The full suite passes 66/66 including checked-in-artifact parity; the
  pre-existing SQLite `ResourceWarning`s remain non-failing.
- The production-surface simplification now passes focused route, rendering,
  theme, and accessibility contracts plus JavaScript/Python syntax and diff
  checks. Browser QA at 1280×800 and 390×844 covers Home, Spaces, Spheres,
  object pages, the reduced mobile drawer, search and keyboard result
  navigation, local coefficient/convention changes, populated and unpopulated
  record disclosures, and both Light and Dark themes. There is no
  horizontal overflow or console error. Normal object pages expose one
  feedback link, Homology, provenance, one populated Model & sources
  disclosure, and Relationships only when present; review-only computations,
  record JSON, and quality diagnostics remain dormant in source and are not
  URL-addressable in the public build. The fixed-point two-axis review found
  no other product-contract defect; its repository review also requested this
  checkpoint's exact checks in `TESTLOG.md` and one duplicate CSS selector was
  removed. The full 66-test run has 65 passing tests; the sole expected failure
  is checked-in-artifact parity because the previous public artifact has
  deliberately not yet been regenerated. Exact next action: rerun focused
  checks after the review correction, commit the corrected source surface,
  then build and verify the deterministic release artifact from that clean
  source commit.
- Live visual QA at 1280×800 and 390×844 found four public-surface defects:
  the 17-family rail dominates every route; programmatic route focus draws a
  giant box around page headings; family and space pages repeat summaries and
  feedback actions; and object pages advertise zero-count or validator-only
  disclosures alongside the finished homology result. There is no horizontal
  overflow at 390 pixels, so the narrow-layout issue is density and hierarchy,
  not clipping. The fixed release scope is now Home, browse/search, compact
  family/member routes, local coefficient and convention controls, the
  homology table and coverage statement, one concise provenance line, and one
  feedback path. Dormant record data and helper functions remain in source.
  Exact next action: express the reduced public contract in focused tests,
  simplify the route builders, then tighten the shared responsive CSS.
- Commits through `1f12cfe` were pushed to synchronized `main` without force or
  remote divergence. GitHub Pages run
  `30002770407` completed successfully in 11 seconds. The public URL returned
  HTTP 200 with `text/html; charset=utf-8`; its 4,172,476-byte body is
  byte-identical to `dist/atlas.html` at SHA-256
  `7ae2d0a8a1b1d94b2aa11294d345c1ba1079fb56af98d82196ea8e59eca1a178`.
  The live artifact reports `/3`, clean source `f9fd94c`, and the expected
  source-input hash.
- The current source tree implements the accepted Gabriel Ong product-feedback
  iteration as `homology-db.static-atlas/3`: Home, Spaces, family, and
  Conceptual-space routes; per-space coefficient/convention state; curated
  TeX names; Snapshot-selected revisioned knowls; compact structured direct
  sums; restrained classification tags; guarded exhaustive/bounded coverage;
  object-local Review details; and space/family/request feedback links.
- Independent mathematical-presentation, specification, repository-standards,
  and runtime/accessibility reviews have no remaining code/content blocker.
  The last closure pass verified ranked search without hidden matches, scoped
  keyboard result navigation, full atlas JSON including `name.tex`, uniquely
  named landmarks, responsive drawer/About state, and isolated coefficient
  choices at desktop and 320×568 with no console error or overflow.
- Source commit `f9fd94c` and deterministic artifact `dist/atlas.html` now
  record the reviewed `/3` implementation. The artifact is 4,172,476 bytes,
  SHA-256
  `7ae2d0a8a1b1d94b2aa11294d345c1ba1079fb56af98d82196ea8e59eca1a178`,
  embeds clean source `f9fd94c24b4260d543e5e7961204ffe8079e5a2c`
  and source-input SHA-256
  `b75af4d4e34d5f28a56680cee51d23cbc60a42785039d6daedb077a52eb7cf23`,
  and is 1,070,404 bytes below the 5 MiB cap.
- The full 65-test suite passes including checked-in-artifact parity. A second
  clean rebuild is byte-identical. Four focused
  exporter/routing/accessibility/pure-JavaScript tests, JavaScript syntax,
  Python compilation, and `git diff --check` also pass.
- This iteration starts from clean, synchronized `main` at `d2b6399`. Gabriel
  Ong's seven accepted review points are the fixed product delta; the existing
  42-space Snapshot, Models, Evidence, Homology assertions, sources, and
  deterministic one-file delivery remain fixed inputs.
- Main was pushed through `9108496` with no remote divergence. GitHub Pages run
  `29984104725` completed successfully in 11 seconds. The public HTTP 200 body
  is 4,149,026 bytes and byte-identical to `dist/atlas.html` at SHA-256
  `b6efaad48b0d8382963592a540ed07ab77291c23c8f85ad4331efc92b8e6ee99`.
- Live 320-pixel checks passed for the exact `Real projective spaces` family
  search, automatic family-outline expansion, zero horizontal overflow, and
  Refine dialog/inert/focus behavior. The final 1280-pixel System-theme render
  has 42/42 spaces and zero overflow. The in-app browser was restored to its
  default viewport and left on the clean public atlas URL.
- Commits `3e957a2` and `7f31886` replaced the form-like controls and flat
  family menu with a compact command bar, persistent family/member outline,
  native family permalinks, family focus, parameterized member navigation,
  responsive drawer, and light/dark/system themes. Commit `55f4952` closes the
  independent review findings: family labels and narratives are searchable,
  the directory has a collapsed A–Z fallback, narrow family filtering moves
  focus into the document, Refine is a trapped/inert modal sheet on narrow
  screens, theme selection returns focus, current-family semantics stay
  exposed, zero-result controls retain contrast, and feedback titles include
  the source-database SHA-256.
- Focused export contracts, JavaScript syntax, and `git diff --check` pass.
  Local browser checks pass for five exact family-label queries, the 42-entry
  A–Z index, 320-pixel Refine trap/return/inert behavior, mobile family
  filtering and heading focus, theme focus return, desktop-to-mobile sidebar
  focus handoff, feedback-title length, and zero horizontal overflow.
- `c4790fb` records the deterministic reviewed artifact: 4,149,026 bytes,
  SHA-256
  `b6efaad48b0d8382963592a540ed07ab77291c23c8f85ad4331efc92b8e6ee99`,
  embedding clean source `55f4952` and source-input SHA-256
  `ffefc24a3084d31fe7e3edc3844dd734c7e45800b641319d1e83902df49edb1d`.
  The full 64-test suite passes including artifact parity. Targeted closure
  re-reviews report no remaining specification, accessibility, or
  repository-standards blocker.
- This iteration starts from clean, synchronized `main` at `ccb6465`. The
  deployed redesign is byte-verified and mathematically fixed; direct user
  feedback identifies the remaining problem as menu quality and weak family
  browsing, not data or theme correctness.
- The redesign starts from clean, synchronized `main` at `980b498` and the
  byte-verified live Snapshot `chromatic-16e4f2be46edd93a`. Mathematical data
  and read-model semantics are fixed inputs; this ticket changes presentation
  and preference behavior only.
- `2008d56` implements the researched low-chrome continuous document,
  progressive filters, compact responsive index, corrected heading/table
  semantics, accessible mobile drawer, and persistent System/Light/Dark
  preference. The primary-source synthesis and implementation decisions are
  recorded in `docs/research/atlas-ui-ux-redesign-2026-07-23.md`.
- `420d0bd` checks in the deterministic one-file release artifact:
  4,113,332 bytes, SHA-256
  `59f32287e8534af13fc640c1500711dcb3abb16f7cb8b1c6f96418d4d5b8da40`,
  source commit `2008d56fe2cd73603780cf24a554bdab7e920b1a`, clean source
  tree, and 1,129,548 bytes below the 5 MiB cap.
- The 64-test suite passes including artifact parity. The exact artifact passed
  light/dark/system persistence, search, coefficients, review, reset, feedback,
  1440/390/320-pixel reflow, inline filter dismissal, modal-index focus,
  mobile About, and zero-console-error browser checks. Final specification and
  release-security reviews found no code/content blocker; the standards review
  requested this checkpoint and `TESTLOG.md` update before publication.
- Commit `15051ca` was pushed to synchronized `main`. GitHub Pages run
  `29979578366` completed successfully in 12 seconds. The live HTTP 200 body is
  4,113,332 bytes and byte-identical to `dist/atlas.html` at SHA-256
  `59f32287…d5b8da40`; the live 390-pixel search/index smoke test passed with
  no console warning/error. The browser was restored to its default viewport
  and left on <https://davearcher18.github.io/homology-db/>.
- Commits `caeedc4` through `e1d9a4b` implement, independently review, test,
  and publish the 42-space vertical slice: 32 finite CW complexes and 10
  infinite finite-type CW complexes in 17 families.
- Twenty-one spaces carry exact integral torsion at primes 2, 3, 5, and 7,
  including `Z/4`, `Z/8`, and `Z/9`; field rows include the UCT Tor term.
- Every space has a qualified Model, at least one HTTPS source with a pinpoint,
  and a computation sketch. The Poincare sphere uses a checked-in pinned
  16-vertex/90-facet triangulation rather than the sparse chain of `S^3`.
- Infinite finite-type rows are complete only through degree 24 and carry no
  upper-vanishing claim. Identity guards retain `CP^2` versus `S^2 v S^4`, the
  Poincare sphere versus `S^3`, and distinct weighted 5-primary lens spaces.
- The current product is routed through `python3 -m homology_db chromatic ...`;
  the unprefixed 60-space preview remains replayable without modifying its
  cryptographically pinned builder or tests.
- The checked-in release candidate is Snapshot `chromatic-16e4f2be46edd93a`:
  a 4,097,121-byte one-file atlas with 42 Models, 42 Evidence records, 62 cited
  source links, 41 recorded runs, 11 resolved relationships, and 4,190
  Homology rows. It embeds source commit `4544ae3`, a clean source-input state,
  and zero unresolved references.
- Every space and family has structured correction/computation feedback; a
  global structured form requests more spaces. Reliability is filterable and
  Review mode expands source locators and exact record metadata.
- The full 63-test suite, two deterministic rebuilds, three hash-seed database
  builds, current-corpus warning-strict run, Python/JavaScript compilation,
  JSON/YAML parsing, manifest verification, and diff checks pass. Independent
  mathematical, specification, standards, and release-security reviews have
  no remaining hard finding.
- GitHub Pages run `29960163529` deployed `e1d9a4b` successfully. The public
  response is HTTP 200, 4,097,121 bytes, and byte-identical to
  `dist/atlas.html` at SHA-256 `f1d37420…54c36c`. Desktop and 390-by-844 live
  browser smoke tests passed at <https://davearcher18.github.io/homology-db/>.

- `cfe6333` established the standalone repository, project/domain docs, and recovery conventions.
- `1fb1430` committed the Wayfinder map and eleven decision tickets from three independent breadth-first audits.
- The initial frontier is observable contract, honest constellation, and finite-model corpus survey.
- The active `resume-homology-db-hard-push` Codex automation retries every 15 minutes.
- Ticket 01 resolved the hard observable release contract in `docs/research/v0.0.1-observable-contract.md`.
- Ticket 02's branch-only executable constellation passes 22 semantic checks
  across identity, artifacts, conventions, correction, conflict, absence,
  current projection, and three-valued torsion-query behavior.
- Prototype commit `0ebf896` is the retained primary source on
  `prototype/honest-constellation`; main retains the validated decision, not
  the throwaway terminal implementation.
- An overlapping scheduled wakeup was reconciled; the resume protocol now
  requires a fresh run lease to suppress same-agent concurrent mutation.
- Ticket 03 pins Stellar v6 as the leading bulk-source candidate, treats
  polyDB as the overlapping live view, and assigns simpcomp, Sage, HAP, and
  Regina distinct named-corpus, generator, adapter, or oracle roles.
- Three consecutive goal turns reached the same user-owned decision without a
  response; the user resumed at 2026-07-11T12:10:17Z and approved regular
  finite CW Models plus a reviewed handpicked special slice.
- Ticket 04 admits only finite abstract-simplicial and witness-certified
  regular-CW Models, with order-complex chains as the guaranteed CW computation
  route and at least 10 paired genuinely nonsimplicial examples in the manifest.
- Ticket 05 is claimed. Its fixed inputs are G6's strict three-valued evidence
  rule and the honest-constellation fixture; question 1 records the first
  consequential distinction between explicit `unknown` and unresolved data.
- At the user's direction, the recurring automation was paused and ticket 05
  was reclaimed from its standalone worker. Progress is now controlled
  exclusively from this chat.
- Ticket 05 fixes a one-tier conjunctive query contract with evidence trits,
  narrow explicit `unknown`, hard conflict fences, separately returned
  unresolved candidates, and complete structured explanations.
- Ticket 06 is claimed by the interactive chat to define the deterministic
  Current projection over immutable Homology assertions and editorial events.
- Ticket 06 now has a draft normative Current-projection contract and ADR.
  Three independent audits agree on explicit admission, strict claim classes,
  append-only lifecycle authority, declared conflict, and explicit promotion;
  their final defect reviews are in progress.
- Ticket 06 is resolved. Its corrected contract separates admission from
  Knowledge state, projects strict claim classes without implicit winners,
  defines atomic append-only lifecycle events and subset-maximal declared
  conflicts, and requires explicit dependency-checked promotion assertions.
- Ticket 06 passed all contract checks and three independent closure reviews.
  Staging the scoped commit was rejected because the approval service reported
  its usage limit exhausted until 18:26; no workaround was attempted.
- The user explicitly resumed and authorized continuous progress through a
  working database connected to QA. Ticket 06 was committed as `fda475b`, and
  ticket 07 is claimed to pin the exact release corpus.
- Ticket 07 now has a machine-readable selection contract, verifier, and
  explanatory contract: 174 curated spaces (128 common manifolds), a planned
  1,159 qualified Model ledger, explicit G3 margins, 66 validation Models, and
  a 60-manifold/100-prompt QA cohort. Source-lock and final gate reviews are in
  progress; these remain targets, not achieved release counts.
- Ticket 07 is resolved and committed as `5725154`; its verifier derives all
  family, format, torsion, validation, and QA counts from the machine manifest.
- Ticket 08 is claimed. Its public prototype seams are the four versioned QA
  tools, with one disposable local SQLite Snapshot and shared human/agent JSON.
- The throwaway computation experiment is preserved as `25b5e07` on
  `codex/prototype-owned-homology`. Its validated interface is folded into the
  main-branch `homology_db` local preview: 60 common manifolds, eleven public-seam
  tests, a concise demo, typed safety outcomes, and evidence expansion.
- `docs/TEST_DRIVE.md` is the user handoff and `docs/NEXT_STEPS.md` is the
  Wayfinder execution route. The preview remains explicitly distinct from
  qualified `0.0.1` release evidence.
- The durable local preview and handoff were committed as `2779475`.
- A frozen twelve-question database-connected review pack now covers integral
  and field lookups, reduced conventions, example search, comparison safety,
  provenance caveats, unsupported coefficients, and a missing subject. Its
  dedicated Codex task is the next handoff action.
- The pinned Codex task `Review Homology DB answers`
  (`019f55a2-6b0b-7711-86cf-e716981cb01e`) completed all twelve questions
  read-only against Snapshot `preview-5ea7db464f937061`. Its final response is
  the human review artifact; approval remains deliberately unmarked.
- Human review identified the unresolved `CP^2` case as a corpus-
  representativeness concern. A primary-source audit confirmed that `CP^2` is
  already planned with a pinned finite Sage Model but is not part of the
  deliberately hand-built 60-subject preview.
- The external-review handoff now targets Gabriel Ong and Dan Isaksen before
  any hosting decision. Review history is append-only, and `CP^2` is the first
  post-review polish blocker rather than an ungrounded preview fact.
- `1fd137b` added the external reviewer handoff and append-only review process.
- The user then superseded the intended timing: no Gabriel Ong or Dan Isaksen
  review may begin until a separate named atlas and production-like schema pass
  their full gate. `local-preview-60` remains a frozen regression fixture.
- The execution route is now charted under
  `.scratch/named-atlas-review-v1/`, with primary-source family theorems,
  materialized `RP^0..12` and `CP^0..12`, representative hybrid Model
  evidence, finite-simplicial-set investigation, and a new QA gate.
- The external-review hold is now visible in README and the retained onboarding
  guide and append-only in `docs/REVIEW_PROCESS.md`; no prior run, decision, or
  verdict was rewritten, and `local-preview-60` remains unchanged.
- Gabriel Ong's LMFDB feedback is source-audited in
  `docs/research/icerm-lmfdb-knowl-review.md`. Versioned reviewed definition
  records and persistent labels are named-atlas data/API/QA requirements;
  inline knowl rendering and mathematical graphics remain later UI work.
- `origin` now points to `DaveArcher18/homology-db`; the previously empty
  remote accepted `main` without force at commit `6c4e99c`, and local `main`
  tracks `origin/main`.
- Online research produced a 68-question topology-agent benchmark. An initial
  89-case adversarial run exposed preview safety defects; red-green fixes and a
  72-case rerun eliminated the crashes, apparent-empty invalid queries,
  ungrounded query matches, unmarked truncation, and unbound parsed errors.
- Ticket 03 now has four executable migrations and twenty schema tests,
  including a deterministic 1,159-Model workload. Independent audit correctly
  classifies it as a partial skeleton; unsafe bare-assertion Current selection,
  mutable conflict authority, mutable claim components, dangling assertion
  subjects, dangling computation inputs/knowl links, mutable migration hashes,
  and cross-Model artifact merging were closed. A committed v3 database now
  upgrades to v4 without rewriting prior migrations. The remaining map/field
  references, populated-legacy-conflict editorial migration, reducer,
  normalization, and closure work stays explicit.
- Final standards review additionally closed late mutation of finalized
  Snapshots, arbitrary/dangling Snapshot records, and Model-free Derived
  artifacts. Snapshot construction now has an explicit draft-to-sealed
  transition and rejects all later membership/projection inserts.
- Migration application is atomic with its ledger insert. A failed v4 data
  qualification now rolls back every DDL change and preserves the v3 database.
- `33e91c2` commits the final atlas integrity/adversarial checkpoint as a
  coherent scope. Final specification and standards re-audits report no hard
  checkpoint violation after the Snapshot, provenance, migration, and commit-
  scope corrections.
- The final 72-case preview adversarial replay is machine-readable under
  `qa/audits/` and runs through the real CLI in the regular unit suite.
- The Gabriel Ong/Dan Isaksen orientation is now a deliberately simple
  four-minute Loom: two minutes on what does and does not exist, one minute on
  a coefficient-qualified lookup, and one minute on a Snapshot-bounded example
  search. Homotopy-pattern retrieval is stated as future work. Sharing it now
  is an informal development preview, not the held mathematical review.
- `LOOM_START_HERE.md` is the presenter workspace: Codex performs all Python
  preparation read-only, returns a compact readiness card, and then accepts two
  paste-ready on-camera prompts. The spoken introduction is 264 words, so the
  presenter does not need to operate a terminal or improvise the scope.
- A direct user request temporarily brought the previously deferred static Web
  UI into scope. The resulting `homology-db.static-atlas/1` exporter and
  self-contained atlas bind only to the frozen `local-preview-60` data and
  display its preview limitations. This does not resolve production-schema
  ticket 03 or lift the external-review hold.

## Exact next action

Load the full 194-space corpus into `schema/v0.1.sql` and report every failure
(#21). This is a mechanical task and the strongest available test of the schema:
it should surface the loader decisions (unreduced only, theory mapping, coverage
extraction) rather than assume them. Then Steenrod storage (#34), which is the
next schema block and the one Gabriel is producing data for.

Do not resolve more than one HITL ticket per session; research tickets may batch.

## Verification state

Current live reading release: all 42 routes, 169 coefficient views, degree disclosures,
print, copied state/reload/history, keyboard field scrolling, source focus and
dark theme pass. Navigation and family browser suites pass. Full 189-test suite
is OK (3 optional skips), deterministic gate passes, and live bytes match the
published artifact. Independent source review passes. Mathematical sources and review
bindings are unchanged; human review stays pending. Mac lock prevents current
Codex in-app browser verification; Chrome results are recorded separately.
Historical verification below describes earlier releases, not this candidate.

### Historical verification checkpoints

The pre-iteration baseline `d2b6399` was clean and synchronized. Its 64-test
suite, deterministic artifact, Pages run `29984104725`, and live byte
comparison passed before the Gabriel-feedback work began.

The release contract is documented and reviewed. Ticket 02's deterministic
script exits successfully with 22/22 observations. Ticket 03's primary-source
survey was independently split across Sage, HAP, and simpcomp/other sources,
integrated, source-reviewed, and passes `git diff --check`.
Ticket 04 is recorded in ADR 0001 and the glossary, and was independently
reviewed for mathematical, domain, and G2/G10 compatibility. No executable
database, ingested corpus, public API, or release test suite exists yet. Ticket
05 is specified in the v1 pattern contract and ADR 0002 and was independently
reviewed for formal, LLM-envelope, and indexed-query semantics.
Ticket 06 is specified in the v1 Current-projection contract and ADR 0003. Its
state-machine, editorial-history, and promotion/snapshot reviews all report no
remaining defect after two correction passes.
Ticket 07 is specified by the machine corpus manifest and its deriving
verifier. The local preview builds a deterministic 60-subject SQLite Snapshot
and passes eleven human/agent public-seam tests; it is not the 1,159-Model release.
`ruff`, Python compilation, the manifest verifier, the concise demo, SQLite
integrity, and `git diff --check` all pass at checkpoint `2779475`.
The database-connected review used one Snapshot and preserved typed failures.
The external-review documents distinguish that preview evidence from planned
corpus Models and from the future cited-implication review graph.
The named-atlas execution map is charted and its external-review-gate ticket is
resolved. The existing executable database remains only `local-preview-60`;
none of the new schema, corpus, Model-kind, definition, or QA gates is claimed
complete. The review-hold documentation and ICERM/LMFDB research passed the
scoped verification recorded in `TESTLOG.md`; the frozen preview rebuilt with
the unchanged Snapshot ID `preview-5ea7db464f937061`.
The historical first chromatic corpus and `/2` static exporter had 22 focused
checks while retaining the frozen preview and schema replays; its complete
suite passed 63 tests. That release candidate was a 4,097,121-byte
self-contained HTML file with 42 spaces and zero unresolved
relationship/evidence references.
Browser-facing language preserves
`development_corpus_not_externally_reviewed`. GitHub Pages run `29960163529`
deployed release commit `e1d9a4b`; the live download matches the committed
artifact byte-for-byte and the live browser smoke test passed.

The redesign adds one focused static-atlas contract test, bringing the full
suite to 64 passing tests. `dist/atlas.html` is byte-identical to a clean
rebuild at SHA-256 `59f32287…d5b8da40`; JavaScript syntax and diff checks pass.
Local browser QA exercised the exact artifact at 1440×900, 390×844, and
320×720 with no horizontal overflow or console warning/error. GitHub Pages run
`29979578366` deployed synchronized `main`; the live HTTP response matches the
committed artifact byte-for-byte and the live mobile interaction smoke test
passed. Final standards, specification, and release-security reviews report no
remaining blocker.

## Recovery notes

- Preserve unrelated parent-workspace changes; this directory is now its own repository.
- Existing planning documents are inputs, not proof that implementation requirements are met.
- The standalone repository is clean at the checkpoint commits above.
- The recurring automation cannot bypass a hard quota; it retries after capacity returns.
- While `Status: BLOCKED`, recurring wakeups exit without mutation. This user
  response resumed the goal and started a fresh blocked audit.
- Ticket 05 reached three consecutive runs awaiting Question 1 on
  2026-07-11T12:49:09Z. The user then reclaimed control through this chat; no
  semantic choice was inferred.
- The recurring automation is paused. Do not create, resume, or re-enable a
  standalone worker unless the user explicitly requests it here.
- 2026-07-11T14:50:18Z: ticket 06 is fully verified but uncommitted. The sole
  blocker is the git-index escalation approval service quota; retry only after
  explicit user approval or the reported 18:26 capacity reset.
