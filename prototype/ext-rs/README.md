# ext-rs spike: corpus HF_2 cohomology modules

Status: measured spike on branch `research/bockstein-ext-rs`, 2026-12-23.
No D1 writes, no production changes, no commits.

## Upstream inspected

- Repository: <https://github.com/SpectralSequences/sseq>
- Checked-out commit: `49b3f0b5341535d6b3b7709d309634491957ba6e`
  (`49b3f0b`, 2026-12-21, "fp: one generic vector base with Cow storage").
- Relevant files: `ext/MODULE-SPEC.md`, `ext/README.md`,
  `ext/examples/resolve.rs`, `ext/src/utils.rs`,
  `ext/crates/algebra/src/module/finite_dimensional_module.rs`.

### Input format

`ext-rs` accepts a JSON finite-dimensional Steenrod module. For the classical
mod-2 Steenrod algebra used here:

```json
{
  "p": 2,
  "type": "finite dimensional module",
  "gens": {"x0": 0, "x1": 1},
  "actions": ["Sq1 x0 = x1"]
}
```

- `gens` maps every homogeneous basis element name to its degree.
- `actions` lists the action of the algebra generators `Sq^{2^n}` (written
  `Sq1`, `Sq2`, `Sq4`, ...) on basis elements. The parser extends these to all
  algebra elements and checks the Steenrod algebra relations
  (`finite_dimensional_module.rs::from_json`).
- Leaving out `algebra` gives the full classical Steenrod algebra at `p`.
  The default resolution basis is Milnor; `Sq1`, `Sq2`, ... parse in both
  Milnor and Adem notation. Omitting `notation` therefore keeps the upstream
  default behavior.
- Missing actions default to zero inside `ext-rs`. The adapter below does not
  rely on that for unknown corpus data: it emits explicit actions for every
  generator/basis pair within the module's degree range and refuses missing or
  uncomputed corpus slots.

### Build and run commands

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
  cargo build --release --example resolve
```

Result: exit 0; `Finished release profile [optimized + debuginfo] target(s) in
2m 31s`.

## Adapter

`adapt_corpus.py` is pure Python stdlib. It reads one or more corpus space
records and writes `ext-rs` module JSON:

```shell
python3 prototype/ext-rs/adapt_corpus.py \
  --out-dir prototype/ext-rs/examples \
  real-projective-space-4 complex-projective-space-3
```

It also accepts explicit paths and `--corpus-root`, and prints JSON to stdout
when `--out-dir` is omitted.

Mapping and validation:

- The canonical basis comes from `theories.HF_2.cohomology.degrees`, preserving
  the corpus degree and class order. Generator names are the corpus labels.
- A space is accepted when `steenrod["2"].status == "computed"` and its `HF_2`
  cohomology is complete, either via `cohomology.complete == true` or via
  `coverage.kind == "complete_finite_cw"` with `computed_through_degree` at or
  above the recorded top degree and `upper_vanishing_starts_at` at or below
  `top_degree + 1` (and zero recorded rank at or above the vanishing degree).
  Missing coverage, missing vanishing bounds, uncomputed Steenrod data, and
  missing slots still raise instead of becoming zero.
- A stored operation tuple is `["Sq", k, n, i, m, coefficients]`, where `i` is
  1-based in `H^n` and `coefficients` are coordinates in the basis of `H^m`.
  The adapter treats those coefficients as the matrix column for source `i`
  (rows = target basis, columns = source basis).
- It validates matrix dimensions and orientation on the stored matrices with
  the Adem relations `Sq^1 Sq^1 = 0` and `Sq^2 Sq^2 = Sq^3 Sq^1`. It was also
  run over all 198 upstream-computed p=2 corpus spaces; all converted
  successfully.
- The emitted actions use the algebra generators `Sq^{2^n}` up to the module's
  maximum degree. Known zero actions within range are explicit (`Sq2 1 = 0`);
  actions whose target degree exceeds the complete finite module are omitted
  as zero by dimension.

Generated examples:

- `examples/real-projective-space-4.json` (RP^4, 5 basis classes, 8 generator
  actions).
- `examples/complex-projective-space-3.json` (CP^3, 4 basis classes, 8
  generator actions).

The full unreduced `H^*(RP^4; F_2)` basis includes the degree-0 class `1`.
Upstream `steenrod_modules/RP4.json` starts at degree 1, so it corresponds to
the reduced module without this trivial summand.

## Measured run on RP^4

Range: `resolve` was run with prompts `Max t = 12`, `Max s = 4`. The second
argument is the optional save directory, supplied empty so nothing is saved.
The output covers `0 <= s <= 4` and `s <= t <= 12` (row `s=4` at the top down
to `s=0`; columns are increasing `t`). Characters are `· = 1`, `: = 2`,
`∴ = 3`, blank = 0.

Exact command:

```shell
cd prototype/ext-rs/examples && \
  /tmp/sseq/ext/target/release/examples/resolve \
  real-projective-space-4 "" 12 4
```

Exact stderr prompts:

```text
Module (default: S_2): real-projective-space-4
Module save directory (optional): 
Max t (default: 30): 12
Max s (default: 15): 4
```

Exact stdout:

```text
·             ·   
·     ·       : · : 
·   · :   · · : : : : 
· · · : :   · · ·   ·   
· ·   ·                   
```

Exit code: 0.

The same invocation with `complex-projective-space-3` also exited 0:

```text
·   ·   ·   · ·   
·   · · ·   · : · ∴ 
·   : · · · : : ∴ : · 
· · · · · · · ∴   :     
·   ·       ·             
```

## Interpretation and limitations

- **Stability:** this is the stable Adams `E_2` computation
  `Ext_A^{s,t}(HF_2^*(X), F_2)` over the classical mod-2 Steenrod algebra,
  represented by the minimal resolution's free generators. It is stable Ext
  for the suspension spectrum (with the full unreduced cohomology module,
  equivalently `X_+` if `X` is unbased). It is not an unstable resolution or
  an unstable Adams computation.
- **Range:** only the displayed bounded range was computed. `ext-rs` does not
  prove vanishing outside it.
- **Odd primes:** the adapter currently supports `p = 2` only. The corpus
  stores odd-primary `β` and `P^k` data and `ext-rs` supports odd-prime
  modules (`b`, `P1`, `P3`, ...), but adapting and validating those records is
  future work.
- **Derived actions:** the adapter writes only the generating actions
  `Sq^{2^n}`. Composites and higher `Sq^k` are derived by `ext-rs` from these
  actions and checked against Adem relations; no secondary, higher Bockstein,
  or other derived data are stored in the corpus record or emitted here.
- **Adams differentials:** this computes the `E_2` page only. The result says
  nothing about `d_2`, later differentials, extensions, or the actual homotopy
  groups.
- **Basis and provenance:** the module uses the corpus's canonical `HF_2`
  basis. The basis is part of the input datum; `ext-rs` chart dimensions are
  basis-independent, while coordinates in the module file depend on that
  basis.
