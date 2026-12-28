# ext-rs spike: corpus cohomology modules

Status: measured spike on branch `research/bockstein-ext-rs`, 2026-12-23.
No D1 writes, no production changes.

## Upstream inspected

- Repository: <https://github.com/SpectralSequences/sseq>
- Checked-out commit: `49b3f0b5341535d6b3b7709d309634491957ba6e`
  (`49b3f0b`, 2026-12-21, "fp: one generic vector base with Cow storage").
- Relevant files: `ext/MODULE-SPEC.md`, `ext/README.md`,
  `ext/examples/resolve.rs`, `ext/examples/resolve_unstable.rs`,
  `ext/src/utils.rs`,
  `ext/crates/algebra/src/module/finite_dimensional_module.rs`.

The default environment has no `cargo`, `rustc`, or `julia` on `PATH`. A
temporary Rust toolchain was installed under `/tmp` without touching the repo
or system configuration:

```shell
mkdir -p /tmp/rustup /tmp/cargo
curl -sSfL https://static.rust-lang.org/rustup/dist/aarch64-apple-darwin/rustup-init \
  -o /tmp/rustup-init
chmod +x /tmp/rustup-init
CARGO_HOME=/tmp/cargo RUSTUP_HOME=/tmp/rustup /tmp/rustup-init \
  -y --profile minimal --default-toolchain stable --no-modify-path
```

Measured toolchain: `rustc 1.100.1 (20ddd0171 2026-11-25)`,
`cargo 1.100.1 (3acc79c0c 2026-11-05)`.

Measured build command:

```shell
cd /tmp/sseq/ext && \
  PATH=/tmp/cargo/bin:$PATH CARGO_HOME=/tmp/cargo RUSTUP_HOME=/tmp/rustup \
  cargo build --release --example resolve --example resolve_unstable
```

The `resolve` build took 2m 31s on the first build; `resolve_unstable` completed
in 52s on the incremental build.

## Adapter

`adapt_corpus.py` is pure Python stdlib. It reads one corpus space record and
writes one `ext-rs` finite-dimensional module:

```shell
python3 prototype/ext-rs/adapt_corpus.py \
  --out-dir prototype/ext-rs/examples \
  real-projective-space-4 complex-projective-space-3
python3 prototype/ext-rs/adapt_corpus.py --prime 3 --reduced \
  --out-dir prototype/ext-rs/examples complex-projective-space-3
```

Options:

- `--prime 2|3|5|7|11` or `--prime all` (default `2`). The output is a module
  JSON object at one prime, or a JSON array when no output directory is given
  and more than one prime is selected.
- `--reduced` removes the degree-zero unit basis class. This is the input
  convention for the unstable resolution of a connected space; for `S^0`,
  where `H^0` has rank two, it removes the first degree-zero class and leaves
  the reduced degree-zero class.
- `--allow-derived` permits corpus records whose Steenrod status is `derived`
  (the derived projective spaces). Without it, only `computed` records are
  accepted. The runner records the provenance separately; provenance is never
  merged into the module file.

### Basis and Steenrod mapping

- The canonical basis comes from `theories.HF_p.cohomology.degrees`, preserving
  the corpus degree and class order. Generator names are the corpus labels.
- A space is accepted when its `HF_p` cohomology is complete, either via
  `cohomology.complete == true` or via `coverage.kind == "complete_finite_cw"`
  with `computed_through_degree` at or above the recorded top degree and
  `upper_vanishing_starts_at` at or below `top_degree + 1` (and zero recorded
  rank at or above the vanishing degree). Missing coverage, missing vanishing
  bounds, uncomputed Steenrod data, and missing slots raise instead of becoming
  zero.
- At `p = 2`, the adapter emits the algebra generators `Sq^{2^n}` up to the
  module's maximum degree. At odd `p`, it emits the Bockstein generator `b` and
  `P^{p^n}` up to the module's maximum degree. `ext-rs` extends these to all
  Steenrod algebra elements and checks its own algebra relations.
- Odd-prime modules declare `"algebra": {"notation": "adem"}`. The pinned
  upstream commit's default Milnor algebra basis panics for `p = 7` and
  `p = 11` in `generate_basis_exterior`; the Adem basis runs all five primes.
  The `p = 3` and `p = 5` selected results matched the default Milnor runs
  cell-for-cell. A local patch for the p=7/p=11 overflow is in
  [`patches/`](patches/) and is described below under the odd-prime note.
- A stored operation tuple is
  `[op, k, source_degree, source_index, image_degree, coefficients]`. At `p=2`
  `op = "Sq"`, `k = k`, and `image_degree = source_degree + k`. At odd `p`,
  `op = "beta"` has `k = None`, image degree `n + 1`, and `op = "P"` has
  exponent `k` with image degree `n + 2k(p-1)`. `source_index` is 1-based in
  the source degree; coefficients are coordinates in the target degree's
  canonical basis.
- The adapter validates dimensions, basis labels, coefficient ranges
  (`0 <= c < p`), slot completeness, and the basic Adem checks:
  `Sq^1 Sq^1 = 0` and `Sq^2 Sq^2 = Sq^3 Sq^1` at `p=2`; `beta^2 = 0` and
  `P^1 P^1 = 2 P^2` at odd `p`.
- Generator actions are emitted explicitly, including known zeros. Actions
  whose target degree lies above the module's maximum degree are omitted; their
  target module is zero by the finite module definition. A reduced module with
  no positive-degree classes is rejected.

### Coverage checks

- All 212 corpus spaces convert at all five primes with `--allow-derived`
  (1,060 module records); 198 upstream-computed spaces convert at every prime
  without that flag.
- At `p = 2`, the adapter reproduces the earlier `RP^4` and `CP^3` examples
  byte-for-byte.

Generated examples:

- `examples/real-projective-space-4.json` and
  `examples/complex-projective-space-3.json` (`p=2`, full modules).
- `examples/complex-projective-space-3-p3.json`,
  `examples/quaternionic-projective-space-2-p3.json`,
  `examples/moore-3-1-p3.json` (odd-prime upstream computed).
- `examples/moore-5-2-p5.json`, `examples/moore-7-3-p7.json`,
  `examples/moore-11-2-p11.json` (odd-prime adapter examples; all carry the
  Adem notation declaration).
- `examples/complex-projective-space-3-p3-reduced.json`,
  `examples/quaternionic-projective-space-2-p3-reduced.json`,
  `examples/moore-3-1-p3-reduced.json` (reduced unstable inputs).

## Stable and unstable runs

`run_ext.py` invokes the pinned `ext-rs` binaries, parses their character grid,
and records the coordinates of every nonzero bidegree. It writes only the
requested result JSON and a temporary module file.

```shell
python3 prototype/ext-rs/run_ext.py \
  real-projective-space-2:2 complex-projective-space-3:3 \
  --mode both --max-t 16 --max-n 14 --max-s 4 \
  --out prototype/ext-rs/results/selected-spaces.json
```

- `resolve` takes `max_t`, `max_s` and is a stable resolution. The adapter
  uses the full unreduced module (including the degree-zero unit), so this is
  the `X_+` convention.
- `resolve_unstable` takes `max_n`, `max_s` and uses the unstable Steenrod
  algebra. The runner uses the reduced module and starts at its minimum positive
  degree. Stable and unstable results stay separate fields in the output.
- `ext-rs` prints the highest filtration row first, each cell as one character
  followed by a space, and omits leading all-zero rows. The runner records
  coordinates as `t = min_degree + s + k`, `n = t - s`; `·`, `:`, `∴`, `⁘`,
  `⁙`, `⠿`, `⡿`, `⣿`, `9`, `*` decode to dimensions `1..9` and `>=10`. No
  large (`*`) cells appeared in the selected runs.
- Prompts are supplied on stdin; no save directory is passed. The source
  command and commit are recorded in the result JSON.

### Selected-space result set

`results/selected-spaces.json` contains bounded results for ten
space-prime records at `p = 2, 3, 5, 7, 11`:

| space | prime | provenance | stable (`max_t`, `max_s`) | unstable (`max_n`, `max_s`) |
|---|---:|---|---|---|
| `real-projective-space-2` | 2 | FpKernel computed | `16, 4` | `14, 4` |
| `klein-bottle` | 2 | FpKernel computed | `16, 4` | `14, 4` |
| `complex-projective-space-3` | 2 | FpKernel computed | `16, 4` | `14, 4` |
| `complex-projective-space-3` | 3 | FpKernel computed | `16, 4` | `14, 4` |
| `quaternionic-projective-space-2` | 3 | FpKernel computed | `16, 4` | `14, 4` |
| `moore-3-1` | 3 | FpKernel computed | `16, 4` | `14, 4` |
| `complex-projective-space-10` | 5 | derived projective | `16, 4` | `14, 4` |
| `moore-5-2` | 5 | FpKernel computed | `16, 4` | `14, 4` |
| `moore-7-3` | 7 | FpKernel computed | `16, 4` | `14, 4` |
| `moore-11-2` | 11 | FpKernel computed | `16, 4` | `14, 4` |

`complex-projective-space-10` at `p=5` is included only to exercise a
nontrivial `P^1` action at that prime; it is explicitly marked with the
derived-projective provenance in the result JSON and preview. This selected
E2 result set itself has no differentials; the separate d2 proof artifact
below records one bounded d2 observation on the RP^2 p=2 record for the
preview. No higher differentials, extensions, or homotopy groups are computed.

## Verification against known results

`verify_known.py` checks the computations against published data and known
identities. It writes `results/known-verification.json`.

```shell
python3 prototype/ext-rs/verify_known.py
```

Current checks (all pass):

1. p=2 sphere `S^0` Ext against the SeqSee classical Adams `E_2` chart
   (`JoeyBF/SeqSee@0d58da0`, `json/Adams-classical-E2.json`) through `t <= 45`,
   `s <= 12`: 156 bidegrees match; the 9 differences are the stem-0 `h_0`
   tower cells (`s = 4..12`) that the SeqSee chart deliberately truncates at
   `h_0^3` (`h0info=loc` in its CSV).
2. p=3 sphere Ext against the explicitly placed classes in Ravenel's green
   book p=3 chart (CTAN `spectralsequences` `ASS-S_3.tex`) through `t <= 50`,
   `s <= 11`: all 12 placed classes appear at their coordinates.
3. Low-degree p=5,7,11 sphere structure: `Ext^{1,1}` and `Ext^{1,2p-2}`
   indecomposables and the stem-0 `h_0` tower.
4. Adem and Milnor basis runs agree for the p=3 and p=5 spheres; p=7 and p=11
   also agree when the local Milnor overflow patch is applied (`--require-odd-milnor`).
5. The corpus adapter matches upstream preset modules `S_2` and `C_2` (the
   reduced RP^2 module is `C_2` shifted by one stem).
6. Unit splitting: full unreduced stable Ext = sphere Ext + reduced Ext for
   RP^2 at p=2 and CP^3 at p=3.

The methodology and the proposed literature-to-machine-proof process are in
[`docs/research/ext-rs-verification-and-proof-process.md`](../../docs/research/ext-rs-verification-and-proof-process.md).

## d2 differentials and proof log

`run_secondary.py` invokes the pinned `ext-rs` `secondary` example and records
the d2 observations it prints. The upstream example uses the Milnor basis and
currently supports only p = 2. The first proof log is the unit module `S_2`
(the 2-completed sphere spectrum), to `max_n=40`, `max_s=10`:

```sh
python3 prototype/ext-rs/run_secondary.py \
  --module /tmp/sseq/ext/steenrod_modules/S_2.json \
  --label "S^0 sphere spectrum" --max-n 40 --max-s 10 \
  --out prototype/ext-rs/results/d2-sphere-observations.json
 python3 prototype/ext-rs/build_d2_proof.py
 python3 prototype/ext-rs/build_rp2_proof.py
 python3 prototype/ext-rs/proof_log.py prototype/ext-rs/results/d2-sphere-proof.json
 python3 prototype/ext-rs/proof_log.py prototype/ext-rs/results/d2-rp2-proof.json
```

The run produces 68 observations (21 nonzero). The proof log records two
`proved` claims whose coordinates and coefficients match both the computed
observation and Wang and Xu, *A Survey of Computations of Homotopy Groups of
Spheres and Cobordisms* (2010), Theorem 4.5.1:

- `d2(h_4) = h_0 h_3^2` at `(n=15, s=1) -> (n=14, s=3)`;
- `d2(e_0) = h_1^2 d_0` at `(n=17, s=4) -> (n=16, s=6)`.

 The v1 schema is [`proof-log.schema.json`](proof-log.schema.json). The checker
verifies E2 dimensions, the d2 bidegree shift `(n, s) -> (n - 1, s + 2)`,
matching literature records, and explicit premises for all six rule types:
`observation`, `literature`, `leibniz`, `naturality`, `cofiber`, and
`mahowald`. Literature-only claims are never promoted to proved, and a
missing or mismatched premise is rejected.

`build_rp2_proof.py` produces `results/d2-rp2-proof.json`, the first
rule-derived RP^2 d2 proof. It applies the unit-summand inclusion
`S^0 -> RP^2_+` to the proved sphere `d2(h_4)` claim. The reduced RP^2 Ext
vanishes at `(15, 1)` and `(14, 3)`, so the map is the identity there. The
separate RP^2 ext-rs observation confirms the derived claim. The deliberately
bad fixture `fixtures/d2-rp2-bad-naturality.json` corrupts the target action
of the unit-summand map and must fail verification.

 The proof-log tests live in `tests/test_proof_log.py` and run with the schema
unittest suite. They cover both artifacts, the bad naturality fixture, missing
premises for each evidence type, literature-only non-promotion, and checked
Leibniz, cofiber and Mahowald rules.

For the local preview, `update_preview_d2.py` attaches one bounded d2
observation from RP^2 at p=2 to that preview record and extends its E2 grid:

```sh
python3 prototype/ext-rs/run_secondary.py --space real-projective-space-2 \
  --prime 2 --max-n 20 --max-s 5 \
  --out prototype/ext-rs/results/d2-rp2-observations.json
python3 prototype/ext-rs/update_preview_d2.py
```

This changes only `prototype/ext-rs/results/selected-spaces.json`; it is not
written to D1 or production.

## Preview

The local-only frontend mockup is in `preview/`:

```shell
python3 -m http.server 8787 --directory prototype/ext-rs
# open http://127.0.0.1:8787/preview/
```

It reads `../results/selected-spaces.json`, renders the stable and unstable
`E_2` grids side by side, and shows provenance and Betti numbers. Filled cells
can be shown either as group labels (`F_p^d`) or as paper-style hollow-circle
symbols (one circle per `F_p` summand, with a legend; hollow squares are
reserved for `Z_(p)` summands, which do not occur in the current `F_p` Ext
data). Clicking a cell shows its `Ext^{s,t}` description. Each chart states
its convergence target:

- **Stable**: suspension spectrum `Σ^∞_+ X = S^0 ∨ Σ^∞ X`, full unreduced
  `H^*(X; F_p)`, classical Steenrod algebra `A`, converging to p-completed
  stable homotopy `π^S_{t-s}(Σ^∞_+ X)`.
- **Unstable**: the space `X`, reduced `H~^*(X; F_p)`, unstable Steenrod
  algebra, the unstable Adams `E_2` page (aimed at p-completed homotopy
  `π_{t-s}(X)`).

Controls:

- `Max stem n` and `Max filtration s` filter the displayed region within the
  stored computed bounds; the chart labels show both the shown and computed
  ranges.
- `Cell display` switches between `Group labels` and `Dots & squares`.
- `Show differentials` draws the recorded d2 arrow for the RP^2 p=2 record
  when checked; other records state that no differentials are recorded.
- `Copy LaTeX block` copies a `spectralsequences` LaTeX block for the displayed
  chart; paste it into a paper with `\usepackage{spectralsequences}`. The block
  uses base-LaTeX labels and respects the current cell display and
  differential toggle, including the current range.
- `Copy SeqSee JSON` copies the displayed page in the SeqSee schema
  (Beauvais-Feisthauer and Isaksen, arXiv:2501.18429); `Download JSON` saves
  the same file. The exported JSON validates against SeqSee's JSON schema and
  converts to HTML with the `seqsee` CLI.

It has light and dark themes matching the atlas palette. It is not deployed or
linked from production. The longer-term direction is a dedicated spectral
sequence workspace for configuring pages, differentials and proofs; the current
preview stays local until the D1 and format decisions are settled.

Before claiming preview QA, run:

```shell
npm run preview:check
```

This generates every preview LaTeX block with a minimal
`\usepackage{spectralsequences}` preamble and compiles them with `pdflatex`;
it also checks the SeqSee JSON builders. The chart grid is fluid down to
320 CSS pixels; check both display modes and a phone viewport in a real
browser.

## Odd-prime notation note

The pinned `ext-rs` commit `49b3f0b` panics at `p = 7` and `p = 11` when the
default Milnor algebra basis is selected, even on the trivial `S_11` module.
The cause is an `i32` overflow in
`MilnorAlgebraInner::<Exterior>::generate_basis_exterior`: for `q_part` values
with enough exterior bits set for `q = 2p - 2`, `q_degree` overflows and the
subsequent index into `ppart_table` becomes huge. The local patch in
[`patches/sseq-milnor-odd-prime-q-degree-overflow.patch`](patches/sseq-milnor-odd-prime-q-degree-overflow.patch)
computes `q_degree` in `i64`. Apply it to a local pinned checkout and rebuild:

```sh
git -C /tmp/sseq apply "$PWD/prototype/ext-rs/patches/sseq-milnor-odd-prime-q-degree-overflow.patch"
cd /tmp/sseq/ext && PATH=/tmp/cargo/bin:$PATH CARGO_HOME=/tmp/cargo RUSTUP_HOME=/tmp/rustup \
  cargo build --release --example resolve --example secondary
python3 prototype/ext-rs/verify_known.py --require-odd-milnor
```

With the patch, the p=7 and p=11 Milnor runs agree with the Adem runs in the
low-degree check. Without the patch, `verify_known.py` records those two
comparisons as `blocked_upstream_milnor_bug` and `--require-odd-milnor` fails.
The original panic remains below:

```text
thread 'main' panicked at crates/once/src/once.rs:533:13:
Index out of bounds: the len is 1 but the index is 83794706
```

The stack reaches `MilnorAlgebraInner::<Exterior>::generate_basis_exterior` in
`crates/algebra/src/algebra/milnor_algebra/mod.rs`. The emitted odd-prime
modules use the classical Adem notation instead; that path runs all five
primes for the selected records. The `p = 3` and `p = 5` selected results
matched the default Milnor runs cell-for-cell. Applying the patch above also
lets the p=7 and p=11 Milnor runs complete and match Adem in the low-degree
check.

## Interpretation and limitations

- **Stability:** the stable calculation is `Ext_A^{s,t}(M, F_p)` over the
  classical Steenrod algebra for the module `M = H^*(X; F_p)` (full module,
  `X_+` convention). The unstable calculation is the unstable resolution of
  the reduced module; it is a different object and is never merged with stable
  output.
- **Range:** only the displayed bounded range was computed. `ext-rs` does not
  prove vanishing outside it.
- **Derived actions:** the adapter emits only generating actions. `ext-rs`
  derives composite actions and checks algebra relations; higher Steenrod
  operations in the corpus are validated by the adapter dimensions and basic
  Adem checks, not independently replayed as every possible relation.
- **Adams differentials:** the selected E2 result set is E2 only; the separate
  d2 proof artifact records bounded `d2` observations and proves two sphere
  claims against Wang-Xu Theorem 4.5.1. No higher differentials, extensions,
  or actual homotopy groups are computed.
- **Adem notation at odd primes:** odd-prime module files declare the Adem
  notation to avoid the pinned Milnor basis panic at `p = 7` and `p = 11`.
  Ext dimensions are basis-independent; resolution output bases follow the
  declared basis. The selected chart counts match the Milnor path where Milnor
  ran (`p = 3, 5`). Applying the local Milnor patch makes p=7 and p=11 compare
  cell-for-cell in the low-degree check as well.
- **Derived spaces:** `complex-projective-space-10` at `p=5` is a derived
  projective record, not an `FpKernel` computation. Keep its provenance label.
- **Basis:** the module uses the corpus's canonical `HF_p` basis. The basis is
  part of the input datum; `ext-rs` chart dimensions are basis-independent,
  while coordinates in the module file depend on that basis.
