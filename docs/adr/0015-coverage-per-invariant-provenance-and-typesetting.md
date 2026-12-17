# Coverage up front, per-invariant provenance, and typeset mathematics

Status: accepted. 2026-12-17. Resolves Wayfinder ticket #75 under map #61.
Supersedes the page-level provenance box, hidden invariant coverage, visible
status table and plain-text math in ADR 0014 where they conflict.

## 0. Why this changed

The first values-first pass (ADR 0014) overcorrected. It put one lumped
`Provenance & checks` box under every space title, left a single coverage line
under Invariants, still listed `not computed` homotopy rows, and displayed
groups, classes and rings in raw monospace ASCII (`Z^2`, `Z/2`, `F2`, `x2^3`).

The maintainer's review:

- coverage claims visible up front, per invariant, with no click;
- provenance hidden behind a click, **separately for each invariant**, with a
  clear trace from the value to its source;
- do not display not-computed groups; name which groups are computed instead;
- typeset all groups and mathematical notation properly on every surface.

## 1. Four invariants, four visible coverage lines

The space page carries four provenance units:

1. **Homotopy groups**
2. **Homology**
3. **Cohomology** — groups, cohomology ring and cup products
4. **Steenrod operations** — including characteristic classes

Immediately under each heading, before the data, a visible line:

- **Homology, Cohomology, Steenrod:** the corpus coverage claim, e.g.
  `Coverage: complete through degree 4; zero above degree 4`;
  `Coverage: window 0–20, period 2`; or `Coverage: no coverage claim`.
- **Homotopy:** derived from the rows, never from the arbitrary stored window
  bound: `Coverage: computed for π₂–π₈; known by theorem for π₉.` The line names
  the computed degrees and the theorem-backed degrees. If no homotopy value is
  recorded: `Coverage: No homotopy groups recorded.`

## 2. Not-computed rows are not displayed

The homotopy table shows only known values:

- `computed`, `known_by_theorem`, `vanishing_by_theorem`: the group or `0`;
- `not_finitely_generated`: the statement, not a group value;
- `not_computed` and `over_budget`: omitted from the table.

Spaces with no known values have no homotopy table, only the coverage line and
provenance disclosure. The exact status by degree (including not-computed
ranges) stays inside the homotopy provenance panel and in the raw record, so
absence is never a zero.

## 3. Per-invariant provenance

Each invariant has its own closed native `<details>` labelled **Provenance**,
placed after its data (or its subparts), not a page-level box:

- **Homology:** values (`theories.<theory>.homology.degrees`) → computation
  (engine, algorithm, model source, version/date) → model/citations → record and
  build.
- **Cohomology:** values (`theories.<theory>.cohomology.degrees` and `.ring`) →
  derivation (`UCT`, duality or rule) → computation → model/citations → record
  and build.
- **Steenrod:** `steenrod.<prime>` → status and closed-manifold flag →
  computation (engine, version, algorithm, generator, Julia, commit, date) →
  checks (pass/fail/not applicable) → method/criterion hashes → citations →
  record and build.
- **Homotopy:** record path → full status by degree → computation (Teocalli.jl
  Whitehead tower, commit, Julia, generator, run, method, and a link to the
  upstream `HOMOTOPY.md#teocallijl` algorithm notes) → machine-check summary →
  π₁ citation/gate → claims, theorem statement/citation, carried source spaces
  and supporting theorems → citations → record and build.

Each panel is **self-contained**: the shared record fields (raw JSON path, facet
hash, catalogue source, upstream label/match, `/api/health`, verification
command, repository/schema/corpus links) are repeated inside each panel. Since
the panels are closed by default, repetition adds no default-page clutter.

`No human review yet` appears once, as a small line under the page title.

## 4. Mathematics is typeset everywhere

- Blackboard bold **ℤ, ℚ, 𝔽ₚ**, **ℂPⁿ/ℝPⁿ** where applicable; serif math face
  in tables; real superscripts/subscripts and operators.
- Groups render as `ℤ² ⊕ ℤ/2`, `ℤ²`, `ℚ`, `𝔽₁₁²`, etc. through the `Math`
  renderer; ring presentations, relations and class labels render through the
  presentation/typesetter (`𝔽₂[x₁]/(x₁⁵)`, `x₁,₁`, `1/2 · x₂²`, `\widetilde{\times}`
  → `×̃`, `\ast` → `∗`, `\beta` → `β`).
- Applied across space tables, ring and cup-product matrices, Steenrod and
  characteristic-class tables, query labels/previews/conditions and results,
  theorem statements, and Trust notation.
- No raw `^`, `_`, TeX control words, monospace ASCII groups, or unparsed
  expressions in reader-facing math.
- This amends §3 of `docs/architecture/copy-style.md` from plain `Z/Q/F` to
  blackboard ℝ/ℤ/ℚ/𝔽.

## 5. Consequences

- `docs/architecture/copy-style.md` §3 is amended; the rest of the guide stands.
- ADR 0014's single page-level disclosure and hidden coverage are replaced; its
  values-first intent and user stories still hold.
- Tests cover `groupText`/`groupToTeX`, type-setting, homotopy coverage wording,
  and smoke checks pin both presence of coverage/provenance and absence of
  not-computed table rows and removed clutter.
- `app/spaces/[id]/provenance-disclosure.tsx` is replaced by
  `app/spaces/[id]/invariant-provenance.tsx`.
