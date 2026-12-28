# Future plans

Status: living research plan, last reviewed 2026-12-23. This document records
directions worth testing. It is not a product contract. Spike outputs stay in
prototype or research artifacts and do not enter D1 or the site until a separate
decision records the schema, provenance and UI.

## Direction: make Adams spectral sequence data usable

The atlas already stores cohomology rings and Steenrod operations for the 198
computed spaces, plus derived data for 14 projective spaces. The next research
question is whether those records can drive usable spectral sequence and
obstruction data for working topologists without overstating what is proved.

### Bockstein spectral sequence

The first page is `E_1 = H^*(X; F_p)` and `d_1 = beta`. Stored operations give
the first Bockstein directly:

- at `p = 2`, `beta = Sq^1`;
- at odd primes, the stored `beta` operation is the mod-`p` Bockstein.

For each bounded degree range, the spike computes `E_2 = ker(beta) / im(beta)`
over the field of definition, checks `beta^2 = 0`, and keeps unknown or
uncomputed slots distinct from zero. The stored records do not contain higher
Bockstein coefficient lifts, so later Bockstein pages are out of scope for the
first spike.

### Ext and the Adams `E_2` page

For the stable Adams spectral sequence of the suspension spectrum, the `E_2`
page is

`Ext_A(H^*(X; F_p), F_p)` over the mod-`p` Steenrod algebra (equivalently
`Ext_A^{s,t}(M, F_p)` for the cohomology module `M`). A finite-dimensional
module input needs the complete action of the algebra generators on the named
cohomology basis. Our records store the full `Sq^k` matrices at `p = 2` and the
`P^k` and `beta` matrices at odd primes.

The current spike converts corpus modules at all five primes to `ext-rs` JSON
and runs bounded stable and unstable resolutions for selected spaces at
`p = 2, 3, 5, 7, 11`. Stable computations use the full unreduced module (`X_+`
convention); unstable computations use the reduced module (degree-zero unit
removed) and must stay labelled separately. Odd-prime modules use the Adem
basis in `ext-rs`; a local patch fixes the pinned Milnor `q_degree` overflow
at `p = 7` and `p = 11`, and with it those low-degree Milnor runs match Adem.
The `cohomology-tables` records do not by themselves identify unstable
homotopy groups or establish Adams differentials.

### Inventory and reproducibility

The inventory must count what is actually available before choosing a first
space set: Steenrod coverage by prime, module sizes, missing derived actions,
Bockstein dimensions, and candidate small modules. A deterministic script should
regenerate the counts from `corpus/` so later work can rerun them.

Current artifacts and findings (2026-12-23):

- [prototype/bockstein/README.md](../prototype/bockstein/README.md) computes first
  Bockstein `E_1`/`E_2` data. It finds 206 bounded complete spaces and 6 partial
  spaces per prime, with 973 `beta^2=0` checks and nonzero beta in 87 spaces at
  `p = 2`, 23 at `p = 3`, 17 at `p = 5`, 9 at `p = 7`, and 1 at `p = 11`.
  The 6 partial spaces keep their top-degree outgoing beta unknown.
- [prototype/ext-rs/README.md](../prototype/ext-rs/README.md) adapts all 198
  upstream-computed spaces at each of `p = 2, 3, 5, 7, 11` (and all 212 with
  derived records allowed), runs bounded stable and unstable resolutions for a
  selected set at all five primes, and includes a local-only chart preview in
  `prototype/ext-rs/preview/`. The selected result JSON is
  `prototype/ext-rs/results/selected-spaces.json`; all ten records stay in
  prototype artifacts and are not in D1. Adams differentials remain out of
  scope for this spike.
- [prototype/spectral-inventory/inventory.py](../prototype/spectral-inventory/inventory.py)
  and [the inventory report](research/spectral-sequence-inventory.md) record
  212 spaces, 1060 Steenrod records, 198 upstream-computed records, 14 derived
  projective records, and candidate modules for the first spikes.

The prototypes read `corpus/` only. None writes D1 or changes the site.

### Verification and machine-generated proofs

Before extending to differentials, verify the E2 computations against published
tables and known identities. `prototype/ext-rs/verify_known.py` now checks the
p=2 sphere against the SeqSee/Isaksen classical Adams E2 chart (156 matched
bidegrees, 9 documented stem-0 `h_0` tower truncations), the p=3 sphere against
the placed classes in Ravenel's green book chart (12 matched), p=5/7/11
low-degree structure, Adem/Milnor agreement, upstream preset modules, and the
unit-splitting identity for RP^2 and CP^3. The methodology and proposed
literature-to-proof pipeline are in
[`docs/research/ext-rs-verification-and-proof-process.md`](research/ext-rs-verification-and-proof-process.md).

The reference process is Lin-Wang-Xu, arXiv:2412.10876: compute E2 pages and
maps, get d2 from secondary Steenrod operations, derive differentials and
extensions from Leibniz/naturality/cofiber/Mahowald rules, and record a
machine-checkable proof log (assumptions, propagations, contradictions,
deductions). Our next capability gaps are structured maps/cofiber sequences for
spaces with known cell structures, d2 via ext-rs's `secondary` example, and a
proof-log schema plus replay checker. Keep literature claims and our computed
records separate; unresolved claims stay marked with their source.

Current artifacts and findings (2026-12-24):

- `prototype/ext-rs/verify_known.py` and
  `prototype/ext-rs/results/known-verification.json` record the verification
  results; all six checks pass, including p=7/p=11 Milnor comparisons when the
  local overflow patch is applied (`--require-odd-milnor`).
- `prototype/ext-rs/run_secondary.py`, `build_d2_proof.py`,
  `proof_log.py`, and `proof-log.schema.json` produce and verify the first
  bounded d2 proof log (`results/d2-sphere-proof.json`): two `proved` sphere
  claims against Wang-Xu Theorem 4.5.1, with computed observations and
  literature kept separate.
- `prototype/ext-rs/preview/` now labels every filled cell with its group
  (`F_p^d`), offers a paper-style symbol view with hollow circles for `F_p`
  summands (hollow square reserved for `Z_(p)`), states stable/unstable
  convergence targets, supports displayed range controls and a differentials
  toggle, shows the recorded RP^2 p=2 d2 arrow, and offers one-click copy for
  both SeqSee JSON (Beauvais-Feisthauer and Isaksen, arXiv:2501.18429) and a
  `spectralsequences` LaTeX block.
- **UI direction (2026-12-27):** keep the preview minimal, with explicit
  page/convergence statements, selectable group-label versus dot/square display,
  and one-click paper-ready LaTeX export. Configurable pages/differentials and
  proof views are future work; a proof-and-manipulation workspace may become a
  separate app rather than bloating this preview.

## Lean and Tau Ceti (exploratory)

A longer-term direction is checking selected mathematical claims in Lean,
especially singular cohomology and the finite models used by
`cohomology-tables`, and eventually Adams data. The earlier research notes are
in `docs/research/computing-homology-and-steenrod.md` and
`docs/research/gabriel-cohomology-tables.md`.

Open questions:

- Which Tau Ceti roadmap target covers a proposed theorem? New mathematics
  needs a roadmap target or prerequisite before a code PR.
- Is the shortest path a direct proof from a structured space construction, or
  a reusable certificate checker for finite models?
- `cohomology-tables` records do not store triangulations. Rebuilding models
  requires the upstream exporter and its dependencies.
- The upstream `CertCheck` covers integral homology and cup rings, not Steenrod
  operations or higher homotopy groups. Its probabilistic checks are not a
  kernel proof.
- Adams towers are only a roadmap target in Tau Ceti at this point. A
  computational `Ext` or Adams differential formalization needs a roadmap
  discussion before implementation.

No Lean work is started on this branch.

## Decision gates before D1

Do not write spectral sequence results into D1 until these are settled:

1. The representation for graded pages, differentials, ranges, and unknown or
   truncated data.
2. Provenance labels for computed, derived, and not-yet-computed objects, and
   how a spike result differs from an admitted corpus record.
3. The query and site surface. Any user-facing change needs a UI brief and owner
   approval under the change framework.
4. A format decision for `Ext` groups and spectral sequence charts, including
   how stable and unstable objects are kept apart.
5. An owner review of the first spike results and the proposed next slice.

## Current experiment log

- 2026-12-23: branch `research/bockstein-ext-rs` started the budget cleanup,
  Bockstein spike, `ext-rs` spike, and corpus inventory for Adams data. No D1 or
  production writes.
- 2026-12-24: verified the ext-rs E2 computations against published sphere
  charts and structural identities, added the verification script/report, and
  revised the local preview (group labels, stable/unstable and convergence
  explanation, range controls, differential toggle, SeqSee JSON export).
- 2026-12-24: added the `secondary` runner, first machine-checked d2 proof log
  with schema/replay checker, RP^2 preview differential, and the local patch
  for the odd-prime Milnor `q_degree` overflow. Verified p=7/p=11 Milnor
  agreement with the patch and two sphere d2 claims against Wang-Xu Theorem
  4.5.1. Research artifact only; no D1 or production writes.
 - 2026-12-23: extended the `ext-rs` adapter to odd primes and reduced modules,
   added stable/unstable run capture, computed ten bounded records at
   `p = 2, 3, 5, 7, 11`, and added a local chart preview. Worked around the
   pinned Milnor-basis panic at `p = 7`/`p = 11` by declaring Adem notation for
   odd-prime modules; `p = 3`/`p = 5` outputs matched Milnor cell-for-cell. No D1
   or production writes.
 - 2026-12-27: slimmed the local spectral-sequence preview, added a group-label
   versus hollow-circle symbol toggle (with reserved square legend), one-click
   copy of a `spectralsequences` LaTeX block and SeqSee JSON, and verified the
   exported LaTeX blocks compile with `pdflatex`. No D1 or production writes.
 - 2026-12-27 correction: the copied LaTeX labels used `\mathbb` while the block
   only declared `spectralsequences`, so a paper without `amssymb` failed to
   compile. Switched exported labels to base-LaTeX `\mathbf`, extracted pure
   export builders, added `npm run preview:check` (all records/modes/views
  compiled with `\usepackage{spectralsequences}`), and made the chart grid
   fluid down to 320 CSS pixels with larger symbol styling. Replaced the
   fixed-height label legend cells with one readable `F_p^d = group of dimension
  d` formula. No D1 or production writes.
- 2026-12-28: upgraded the Adams proof logger to v1 with explicit observation,
   literature, Leibniz, naturality, cofiber and Mahowald steps. Added a
   naturality derivation of the RP^2 d2 from the sphere unit summand, a bad-map
   fixture that fails verification, and rule tests covering missing premises
   and mismatches. No D1 or production writes.
