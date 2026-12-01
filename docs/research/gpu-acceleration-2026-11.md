# GPU acceleration of the offline kernels: how much is amenable, and what the ceiling is

Date: 2026-11-24
Status: research note. Scoping only. Decides no ticket, changes no schema, moves
no data. Written because "GPU work" was ruled out of scope for the v0.1 map
(`WORKSTATE.md`, 2026-11-17) without a written reason, and the reason should be
a measurement rather than a mood.

Audience: whoever next proposes buying a GPU, renting one, or writing a CUDA
kernel for this project. The note is written so that a "no" is auditable and a
"yes" has a condition attached.

## How to read the tags

- **[observed]** — read in a paper, repository, or document named in §10, or
  computed here directly from a file in this repository.
- **[inferred]** — my judgement from the observed facts. Not a citation.
- **[unverified]** — I could not confirm it. Do not build on it.

Everything numeric about *our* corpus in §2 was computed from
`corpus/computed-rings-v1/rings.json` and `imported-models.json` while writing
this note. The figures match the ones in the brief exactly.

---

## 0. The short answer

**The GPU is the wrong first move for the bottleneck.** [inferred]

Three findings, in order of how much they should change anyone's plan:

1. **The corpus is far too small to fill a GPU, in the two kernels that are
   otherwise GPU-friendly.** The largest cohomology block anywhere in 1,309
   records is 30 classes in one degree; the largest basis is 40; and the sum of
   every (source degree, target degree) matrix block over the whole corpus is
   at most about 211,000 entries. That is one A100 kernel launch, roughly.
   [observed: §2]
2. **The integral bottleneck is not a hardware problem, it is a question
   problem.** We need rank plus a short list of small invariant factors. That is
   *elementary divisors*, not Smith normal form; it has a p-adic algorithm that
   never forms big integers, it is already implemented in FLINT and Sage, and
   the Sage documentation says in as many words that it is "MUCH faster than the
   `smith_form()` function". [observed: §6.1] No GPU is required to collect
   that win, and no GPU would collect it.
3. **There is no published GPU Smith normal form.** I looked. The parallel SNF
   literature is MPI/OpenMP on CPU clusters. [observed: §3, §5] A GPU SNF would
   be a research project with an unknown payoff, on matrices of order 10⁴, for a
   database that currently has 187 integral ring records.

The realistic ceiling, stated plainly: **with unlimited GPU engineering and the
current corpus, the F_p work on the five largest complexes might compress from a
few seconds per boundary matrix into a fraction of a second, and the other 182
complexes have nothing to compress at all; the integral work would not improve
in the slightest** — because the integral work is not arithmetic-bound until the
algorithm changes. If the algorithm changes first, the integral work becomes F_p
work, and *then* a GPU is a plausible (not obviously correct) accelerator for
it. That ordering is the whole finding.

One kernel is different. §2.2 and §6 argue that **F_p rank/elimination is the
only kernel where a GPU has a published, measured, working answer** — and that
it is also a subroutine of the *right* integral algorithm. That is the seam. It
is not the seam anyone would pick by looking at the code, because the code
currently computes SNF by enumerating minors.

---

## 1. Why the size numbers decide most of this

P6 in `computability-premises.md` says the cost of a ring is driven by the size
of the cohomology and the cost of a Steenrod module by the square of the basis
size. That is correct and it is also, for this corpus, a very small number. The
premise is a warning about a regime we are not in.

Measured on `corpus/computed-rings-v1/rings.json` [observed]:

| quantity | value |
|---|---|
| ring records | 1,309 (187 spaces × 7 coefficient systems: `Z`, `Q`, `F2`, `F3`, `F5`, `F7`, `F11`) |
| total basis elements | 11,069 |
| total products (nonzero structure constants) | 27,085 |
| total terms across those products | 31,695 |
| basis size: median / 90th percentile / maximum | 4 / 24 / 40 |
| most classes in a single degree, any record | 30 (`orientable_surface:15`, `Z`, degree 1) |
| largest basis² (bound on one dense Steenrod matrix) | 1,600 = 40 × 40 |
| records with basis > 16 | 220 of 1,309 |
| sum over all records of all (source degree, target degree) matrix entries | 211,139 |
| largest product table | 454 entries (`four_manifold:k3`, `Z`, basis 24) |
| largest single product | 12 terms |
| largest absolute coefficient in any product | 142 |
| declared dimension: 3 / 4 / 5+ | 762 / 73 / 65 records |

The complexes [observed, from `imported-models.json`, 183 models]:

| complex | f-vector | total simplices |
|---|---|---|
| `five_manifold:s2-x-poincare-sphere` | (64, 1156, 5784, 11892, 10800, 3600) | 33,296 |
| `quaternionic_projective_space:2` | (15, 105, 455, 1365, 3003, 4515, 4230, 2205, 490) | 16,383 |
| `complex_projective_space:3` | (18, 153, 783, 2110, 3021, 2177, 622) | 8,884 |
| `real_projective_space:5` | (24, 273, 1174, **2277**, 2028, 676) | 6,452 |
| median model | — | 486 |

Two consequences that govern everything below.

**The integral matrices are tiny and extremely sparse.** `real_projective_space:5`
is the source of the 2277 × 1174 matrix in P2: it is ∂₃, from `C₃ = Z^{2277}` to
`C₂ = Z^{1174}`. The largest boundary matrix in the corpus is ∂₄ of
`s2-x-poincare-sphere`, about 11,892 × 10,800. Every column of a simplicial
boundary matrix has exactly `n + 1` nonzero entries, all ±1, so that largest
matrix has ~54,000 nonzeros out of 1.28 × 10⁸ entries — a density of 4 × 10⁻⁴.
The RP⁵ matrix has ~9,100 nonzeros, density 3 × 10⁻³. [observed: column
sparsity is a consequence of the definition of ∂ in
`computing-homology-and-steenrod.md` §2.1]

**The cohomology-level matrices are smaller than the overhead of talking to a
GPU.** CUDA kernel launch latency is a few microseconds; a 40 × 40
multiply-accumulate chain is a few hundred nanoseconds. [inferred: standard
runtime figures, not measured here] So for kernel 4 the question is not "how
much faster" but "how much launch overhead do we add per unit of work".

## 2. Kernel by kernel

### 2.1 Smith normal form over Z — the actual bottleneck

**Observations.** Integral SNF of the RP⁵ ∂₃ (2277 × 1174, density 3 × 10⁻³) did
not finish in four minutes; the same space over `GF(2)` takes 6.8 s
[observed, collaborator's measurement, recorded in
`computability-premises.md` P2 and `computing-homology-and-steenrod.md` §7].
Over `Z`, `HMT_32` takes 1039 s for the ring against 6.9 s over `GF(7)` — a
factor of 150, "entirely from canonical bases via SNF" [observed, same source].
`AG_5_3` exceeded an hour over `GF(2)` at 22 GB resident with a
147,015 × 29,647 matrix [observed, same source]. Note that last one is a
*memory* wall on a *field* computation, and it is not one of our models.

**Amenability: no, on every axis.** [inferred]

- *Throughput.* SNF has no data-parallel inner loop of any size. The pivot
  search is a sequential gcd chain; each step's choice depends on the previous
  step's arithmetic. Kannan–Bachem's algorithm is polynomial-time but its
  parallelism is over the *exponent of the matrix size*, not its entries. The
  parallel SNF literature is cluster MPI/OpenMP [observed: Jäger 2003, §10].
- *Memory bandwidth.* GPUs win when the ratio of arithmetic to bytes is low and
  regular. SNF on a 4 × 10⁻⁴-dense matrix is neither: any dense layout wastes
  2,000× the bandwidth, and any sparse layout has dynamic, irregular fill-in.
- *Big integers.* Intermediate entries grow. GPU 64-bit multiply is fine; 64-bit
  *division and gcd* are not native — they are ~20-instruction sequences with
  data-dependent branches. Beyond 64 bits you are doing limb-sliced software
  arithmetic, which is where GPUs are weakest relative to a CPU with GMP and a
  large cache. [inferred; this is the standard reason the GPU big-integer
  literature is thin]
- *Sparsity.* The one place blocked SNF *does* have dense work — the matrix
  products inside a blocked HNF — is already handed to BLAS on the CPU by every
  serious implementation. FLINT's integer matrix multiplication is multimodular
  and goes through `nmod_mat` / floating-point gemm [observed: FLINT docs,
  `fmpz_mat` overview]. So the GPU would be competing with an existing BLAS
  path, not with a naive loop.

**The literature does not have a GPU SNF.** I searched for one and found none
[observed: absence of evidence, §3]. What exists: Storjohann's near-optimal
algorithms (ISSAC 1996), the sparse-algorithm line of Dumas–Saunders–Villard
(JSC 2001), the "fast algorithms into practice" paper of Saunders–Wan (ISSAC
2004), Eberly–Giesbrecht–Villard on determinant and Smith form via linear system
solving (FOCS 2000), and Jäger's parallel algorithms (2003) which are CPU
cluster algorithms. That is a mature *algorithmic* field with no GPU branch.

**Realistic speedup on our sizes:** 1× for the GPU, because the GPU would sit
idle while the CPU did the gcds. Speedup from changing algorithm: large, see
§6.1.

### 2.2 Linear algebra over F_p — Betti numbers, canonical bases, structure constants

**Observations.** Today this is "seconds": 6.8 s for RP⁵ over `GF(2)`
[observed]. `Hom_C6_compl_K5_small` — 5,418 faces, 60 cohomology classes —
takes 0.01 s for integral homology and 3600 cup products [observed, P6]. Our
own largest F_p matrices are the boundary matrices of §1: at most ~12,000 on a
side at density 4 × 10⁻⁴.

**Amenability: yes in principle, and this is where the published evidence is.**
[observed for the paper, inferred for us]

The one strong, measured, recent result is Linac (De Laurentis & Franklin,
arXiv:2605.25863, May 2026): dense Gaussian elimination over F_p on CUDA, with
the prime a compile-time constant so that `%` compiles to shifts, 128-bit
vectorised loads, and one block per row. Reported on 100 % dense random square
matrices over F_{2³¹−1}, sizes 1k–20k [observed from the paper's §4]:

| | cubic coefficient a₃ | extrapolated time at N = 11,892 |
|---|---|---|
| A100 80 GB | 2.77 × 10⁻¹² | ≈ 4.7 s |
| RTX 4070 laptop | 2.98 × 10⁻¹¹ | ≈ 50 s |
| 13th-gen i9, single thread | 1.76 × 10⁻⁹ | ≈ 2,950 s (49 min) |

The paper's own summary is "roughly equivalent to 60 CPU cores on a laptop and
600 CPU cores on a workstation", time(N = 10⁴) ≈ 3.6 s, time(N = 10⁵) ≈ 45 min,
and — importantly — the kernels are "predominantly limited by global-memory
bandwidth rather than by arithmetic throughput" [observed: §3.4, §4].

Two things follow, and they point in opposite directions.

- Against: the 4.7 s is for a **dense random** matrix. Our matrix at the same
  order is 4 × 10⁻⁴ dense. To use the GPU you would first *densify* it — ~510 MB
  of mostly zeros — and pay 2,000× the bandwidth to multiply zeros. A sparse
  CPU elimination that never materialises the zeros will beat 4.7 s by a wide
  margin. [inferred]
- For: the comparison that matters is not GPU-dense vs CPU-sparse, it is
  GPU-dense vs **CPU-dense**, which is what a naive implementation on a 12k
  matrix actually does. There the GPU is ~600×. If our code path ever becomes
  dense — and `homology_db/preview.py` densifies boundaries today — the GPU is
  the cheaper fix than rewriting the elimination. [inferred]

**Realistic speedup:** 0.1–10× against a good sparse CPU implementation
(i.e. a loss); 100–600× against single-thread dense CPU elimination on matrices
above ~4,000 on a side. On our current matrices and current timings, the
absolute saving is seconds per complex, not hours. [inferred]

**One blocker that is specific to this project and is not about speed.**
[inferred, but it follows from P5]

A field elimination's *pivot choices determine the basis*, and P5 says the basis
is data: `rings.algebra` holds structure constants in a chosen basis, and a
Steenrod matrix is coordinates in that basis. A GPU implementation with a
different pivot rule would produce a different canonical basis, hence different
structure constants, hence different — mathematically equivalent but
byte-different — Steenrod matrices. That is allowed (P5 says the basis is a
choice, recorded as data), but it means a GPU path is a *re-computation with a
new basis*, not a drop-in speedup. It invalidates every hash binding in the
catalogue. Any GPU elimination must pin its pivot order and be proved to agree
with the CPU path on the whole corpus before it is allowed near a record. This
is a larger engineering cost than the kernel.

### 2.3 Cup products — the tensor contraction

**What the computation actually is.** [observed: §4.1 of
`computing-homology-and-steenrod.md`] On a simplicial complex the
Alexander–Whitney product of cochains is
`(φ ∪ ψ)(σ) = φ(σ_{0..p}) · ψ(σ_{p..p+q})`: for each (p+q)-simplex and each of
its `p+q+1` splits, one multiply. So at the *cochain* level the cup product is a
**sparse** contraction whose cost is
`O(Σ_{p,q} #H^p · #H^q · f_{p+q})`, dominated by the face count. At the
*cohomology* level — the structure constants that get stored — it is a dense
tensor of size `dim H^p × dim H^q × dim H^{p+q}`.

Combining the corpus's largest face count (`f₅ = 3600`, in
`five_manifold:s2-x-poincare-sphere`) with its largest cohomology dimension
(30, in a different record) gives an upper bound of ~3 × 10⁶ multiply-adds for
one degree pair; no single complex is worst on both axes, so the real figure is
lower. Then the images must be *reduced modulo coboundaries*, which is F_p
elimination again — kernel 2, on a matrix with `f_{p+q}` rows. [inferred from the
algorithm]

**Amenability: marginal, and it collapses into 2.2.** The dense part is a batch
of small GEMMs (≤ 30 × 30 × 30) — the shape where cuBLAS has the *most* overhead
and the least advantage, since a CPU BLAS at 30³ is already at cache speed. The
sparse part is an index-gather over simplices: irregular, but each element is
one multiply and one add, i.e. exactly what a GPU is bad at relative to its
peak. [inferred]

**The real cost is not the product, it is the reduction.** That is F_p linear
algebra, so the honest statement is: *cup products inherit whatever kernel 2
achieves, and add nothing of their own.* [inferred]

**Realistic speedup:** ~1× on the products, 1–10× on the reduction if and only
if kernel 2 is fixed. [inferred]

### 2.4 Cup-i and Steenrod squares — the least plausible

**Observed sizes.** The matrices are
`dim H^{n+k} × dim H^n` over F_p. Across the whole corpus the largest is 30 × 30
in one degree, the largest total basis is 40, and every such matrix block in
every record sums to at most 211,139 entries. [observed: §1] The collaborator's
release has 990 computed records; the documented slot counts are 451 computed +
826 zero-by-degree at p = 2, 599 β slots at p ≥ 3 [observed:
`gabriel-cohomology-tables.md` §4]. The *cost* per record is reported as
`cost.wall_ms` — a whole record, not a whole slot [observed: §3.1 of that note].

**Amenability: no, and this is the clearest no in the note.** [inferred]

- The dense linear algebra is 40 × 40. A kernel launch costs more than the
  computation.
- The expensive part is combinatorial, not arithmetic: for each source class of
  degree `n`, evaluate the cup-i formula (Medina-Mardones' Definition 7) on
  every simplex of the relevant degree, over `i` from 0 to `n−k`. The work is
  `O(#classes · #simplices · arity)`, with data-dependent indexing and heavy
  warp divergence — the worst possible GPU workload. [inferred from §5.3(a) of
  `computing-homology-and-steenrod.md`]
- The whole corpus's Steenrod arithmetic is ~10⁵–10⁶ operations. A GPU executes
  10¹²–10¹⁴ integer operations per second. The arithmetic is a rounding error on
  the memory traffic of *reading the triangulation*. [inferred]

**Realistic speedup: below 1×.** The only correct answer for kernel 4 is "this
is already a small computation; do not build a GPU path". [inferred]

---

## 3. What the literature actually reports

Separating "a paper I read" from "a claim I am inferring". Every entry below was
opened or confirmed this session; locators in §10.

| # | Claim | Source | GPU? | Verified |
|---|---|---|---|---|
| 1 | Sparse integer SNF algorithms tuned for boundary matrices; comparison on actual boundary matrices | Dumas, Heckenbach, Saunders, Welker, *Computing Simplicial Homology Based on Efficient Smith Normal Form Algorithms*, in *Algebra, Geometry and Software Systems*, Springer 2003, pp. 177–206 | no | yes (Springer page, abstract) |
| 2 | Sparse integer SNF algorithms, the algorithmic reference | Dumas, Saunders, Villard, J. Symbolic Comput. 32(1–2) (2001) 71–99 | no | yes |
| 3 | Near-optimal SNF | Storjohann, ISSAC 1996, 267–274 | no | yes |
| 4 | Determinant and Smith form via linear system solving | Eberly, Giesbrecht, Villard, FOCS 2000, 675–685 | no | yes (via FLINT refs) |
| 5 | Elementary divisors by p-adic ranks, avoiding the full SNF | Lübeck, J. Symbolic Comput. 33(1) (2002) 57–65 | no | yes (via FLINT refs + algorithm description) |
| 6 | Parallel SNF: CPU cluster algorithms | Jäger, LNCS, EuroPVM/MPI 2003, 170–179 | no | yes |
| 7 | Dense F_p elimination on GPU; ~600 CPU cores on A100; bandwidth-bound | De Laurentis & Franklin, arXiv:2605.25863 (2026) | **yes** | yes (read §3–§4) |
| 8 | GPU Vietoris–Rips persistence; up to 30× over Ripser; apparent pairs up to 99 % | Zhang, Xiao, Wang, SoCG 2020; arXiv:2003.07989 | **yes** | yes (abstract) |
| 9 | FFLAS/FFPACK: dense word-size prime field linear algebra through BLAS, the "delayed reduction" trick | Dumas, Giorgi, Pernet, ACM TOMS 34(3) (2008) | no | yes |
| 10 | Ozaki scheme: error-free matrix multiplication by limb-slicing so that low-precision tensor cores compute an *exact* integer product | Ozaki, Ogita, Oishi, Rump, Numerical Algorithms 59(1) (2012) | yes (later work) | yes |
| 11 | FLINT computes SNF by iterated HNF, and elementary divisors alone by a p-adic method | FLINT 3.7 docs, `fmpz_mat` / algorithms | no | yes |
| 12 | Sage: `elementary_divisors` is "MUCH faster" than `smith_form` | Sage 10.10 reference, `matrix_integer_dense` | no | yes (verbatim) |
| 13 | Magma does integer/rational matrix work by modular and p-adic methods; Smith forms by Steel | Magma overview V2.19, *Linear Algebra and Module Theory* | no | yes |
| 14 | Nemo/OSCAR expose `snf` via AbstractAlgebra, FLINT-backed | Nemo docs | no | yes |
| 15 | Sage's dense F_p / GF(2) matrices are M4RI, M4RIE, LinBox, FLINT — all CPU | Sage reference TOC | no | yes |

**Papers I could not verify, and am therefore not relying on.**

- Any GPU implementation of general integer SNF. I searched (CUDA, "Smith normal
  form", GPU) and found nothing peer-reviewed. **[unverified: absence]**
- Murty, *Efficient Homology Computations on Multicore and Manycore Systems*,
  IISc MTech thesis 2013 — it surfaced in search as a GPU homology
  implementation over simplicial complexes, but the PDF would not open for me.
  **[unverified]** Do not cite it as evidence of a speedup.
- TopoGPU, arXiv:2610.10959 (cubical-complex persistence for images). It exists
  per search; I did not read it, and it is image data, not triangulations.
  **[unverified]**
- Kenzo / effective homology bibliographic details. Named but not pinned, as in
  `computing-homology-and-steenrod.md` §9. **[unverified]**
- Forman's discrete Morse theory (Adv. Math. 134 (1998) 90–145) and the
  Morse-reduction-for-persistence line. I am confident of the former and not of
  the latter's exact citation, so §6.2 names the technique and marks the
  reference **[unverified]**.

**The shape of the literature, stated once.** GPU acceleration in this area is
real and measured for exactly two things: *dense* field linear algebra (Linac,
and the older FFLAS-style work which is CPU), and *sparse boundary-matrix
reduction over a field with a fixed filtration* (Ripser++). Both are
field computations. Neither is integral. The integral column of the table above
is uniformly "no GPU". That is the finding, and it is not for lack of trying —
it is because exact integer elimination is the least GPU-shaped algorithm in
numerical mathematics. [inferred]

---

## 4. Blockers, concretely

| blocker | 1. SNF/Z | 2. F_p | 3. cup | 4. cup-i |
|---|---|---|---|---|
| sequential pivot / gcd chain | fatal | mild (any nonzero pivot) | none | none |
| big-integer growth | fatal | none | none | none |
| native 64-bit integer div/mod on GPU | weak | weak but removable (compile-time prime) | n/a | n/a |
| sparsity defeats dense kernels | 4 × 10⁻⁴ density | 4 × 10⁻⁴ density | sparse gather | sparse gather |
| irregular control flow / divergence | severe | moderate | moderate | severe |
| launch overhead vs work available | small work, so bad | fine if N ≳ 4,000 | 30³ GEMMs: bad | 40 × 40: absurd |
| changes the canonical basis (P5) | yes, by design | **yes** | yes | yes |
| needs a second implementation for cross-check | yes | yes | yes | yes |

Two of these deserve emphasis because they are ours, not the GPU's.

**P5 makes a GPU port a data migration.** Any elimination that picks different
pivots produces a different canonical basis, hence different stored structure
constants and different Steenrod matrices. §2.2.

**The verification contract makes a GPU port expensive in a way that has nothing
to do with speed.** This repository's rule is that a stored value is checkable
and reproducible by hash. A new elimination path means a second implementation
to validate against the first, on all 1,309 records, before any record moves.
For a speedup measured in seconds, that is a bad trade. [inferred]

---

## 5. Realistic speedup ranges

Read the columns: the same GPU result does not transfer across the density gap.

| kernel | published speedup, and on what | our matrix | realistic speedup for us | why |
|---|---|---|---|---|
| 1. SNF over Z | **none published**; parallel CPU SNF only | 2277 × 1174, 3 × 10⁻³ dense; max ~11.9k × 10.8k, 4 × 10⁻⁴ | ≈ 1× (no gain) | sequential gcd, big integers, no GPU algorithm exists |
| 2. F_p elimination | 100–600× vs 1 CPU core (Linac, dense random, N = 1k–20k) | same matrices, same sparsity | 0.1–10× vs sparse CPU (**a loss**); 100–600× vs dense single-thread CPU | densifying costs 2,000× bandwidth; sparse CPU wins |
| 3. cup products | no direct result; cuBLAS on 30³ is overhead-bound | f ≤ 3600, dims ≤ 30 | ~1× on products; inherits 2 on reduction | work per kernel is below launch cost |
| 4. cup-i / Steenrod | none; nothing at this size | ≤ 40 × 40, 211k entries total in the corpus | < 1× (**strictly worse**) | launch overhead exceeds the arithmetic by 10²–10³× |

The honest one-line summary of the table: **the corpus is two to three orders of
magnitude below the size at which a GPU starts to pay, for every kernel except
an integral one that no GPU algorithm addresses.** [inferred]

Where a GPU *would* start to pay, for future reference: dense F_p matrices from
roughly 4,000 on a side, or batches of thousands of independent medium matrices.
The collaborator's `AG_5_3` at 147,015 × 29,647 is past that threshold — but it
is over `GF(2)`, it is a *memory* wall (22 GB), and a GPU has 40–80 GB, so the
correct answer there is a bigger machine or a better algorithm, not a faster
one. [inferred from the recorded measurement]

---

## 6. Alternatives that may beat GPUs — and the one that does

### 6.1 Change the question: elementary divisors, not Smith normal form

**This is the real win.** [inferred, strongly]

We do not need `U` and `V`. P2 needs Betti numbers and torsion orders: rank, and
a short divisibility chain. That is the *elementary divisor* problem, and it is
strictly easier than SNF because you never track unimodular transformations and
you never let entries grow.

Observed support:

- FLINT: "FLINT computes the Smith form by alternating Hermite normal forms,
  optionally with the transformation matrices, and the **elementary divisors
  alone by a p-adic method**." The p-adic method is Lübeck's: from an HNF of the
  row lattice, the valuations of the elementary divisors are read off as a
  sequence of nullities `rank_p` over the primes dividing the pivots. [observed:
  FLINT `fmpz_mat/snf.html`, algorithms page, Lübeck 2002]
- Sage: `elementary_divisors()` — "**This is MUCH faster than the `smith_form()`
  function.**" [observed, verbatim]
- The reason it is faster is exactly the reason a GPU cannot help SNF: the
  expensive part of SNF is coefficient growth, and the p-adic method bounds
  entries at `p` by construction. Removing the growth removes the bottleneck
  without touching the hardware. [inferred]

**What this predicts for the RP⁵ case.** [inferred — a prediction, not a
measurement] The 2277 × 1174 ∂₃ over Z has small invariant factors (RP⁵ torsion
is all order 2). The p-adic method needs the rank mod 2 and a handful of
nullities. Over `GF(2)` that same matrix takes 6.8 s in the collaborator's
pipeline, and most of that is not the elimination. So "did not finish in four
minutes" should become "seconds". The claim to test is cheap: run
`fmpz_mat_elementary_divisors` on that matrix. That is a one-line experiment and
it is the highest-value action in this note.

### 6.2 Shrink the matrix before eliminating

Discrete Morse theory and coreduction collapse free faces and remove matched
pairs; both preserve homology and shrink the boundary matrix before any
elimination. On triangulations this routinely removes most simplices. The
technique is standard; the citation I would attach to the persistence version is
**[unverified]** (Forman 1998 is safe for the theory). [inferred: that this helps
us — we have not measured it, and the 3-manifold models are already small]

### 6.3 Modular / CRT

The idea: compute invariant factors modulo several primes and reconstruct. For
general matrices the reconstruction is the expensive part (Hadamard bounds,
rational reconstruction). **For us it is nearly free**, because the answers are
tiny: the largest absolute coefficient anywhere in the stored products is 142,
and every torsion order in the corpus is at most 35 (the distinct orders are
2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 15, 16, 21, 30, 35). So a CRT reconstruction
over three or four 30-bit primes would be exact and trivial. [inferred, from the
observed coefficient and torsion bounds]

The catch, and it is a real one: a rank computed mod p is a *lower bound* on the
rank over Z, and equality needs a certificate — a nonzero minor of that size,
which the elimination can produce, or a second prime agreeing. This is the same
"never turn absent data into a mathematical zero" discipline the project already
enforces, applied to a linear-algebra algorithm. Two primes agreeing is strong
evidence and is not a proof; a produced minor is a proof. [inferred]

### 6.4 "SNF via homology persistence"

This phrase appears in the brief and I want to be precise about it, because it
sounds like a shortcut and is not one. [inferred]

The persistence reduction algorithm (Edelsbrunner–Letscher–Zomorodian) is
Gaussian elimination on a filtered boundary matrix **over a field**. Over Z the
same reduction must handle non-invertible coefficients, and that is precisely
SNF. So persistence does not compute SNF; persistence *is* the field case of it.
There is a real, modest use for the idea — run the reduction over F_p to get
ranks and pairings cheaply, and reserve the integral work for the boundary maps
in the low degrees where torsion can live — but that is a scheduling trick, not
an algorithm. I would not build on it without a measurement. [inferred]

### 6.5 Effective homology / Kenzo

**Wrong tool, and worth saying why.** [observed: the programme's own
description in `computing-homology-and-steenrod.md` §7] Effective homology
computes invariants of *infinite* objects — `K(π, n)`, loop spaces, Postnikov
towers — by carrying explicit contractions on simplicial algebraic models. It
answers "how do I compute this at all", not "how do I compute this matrix
faster". Our bottleneck is a finite 2277 × 1174 matrix. Kenzo would not touch
it. Do not list it as an alternative to a faster SNF. [inferred]

### 6.6 Ranked verdict on alternatives

| alternative | expected effect on the bottleneck | effort | verdict |
|---|---|---|---|
| elementary divisors instead of SNF (FLINT/Sage p-adic) | **large** (>4 min → seconds, predicted) | one experiment, then a library call | **do this first** |
| sparse elimination / structured ordering | moderate | low, library-supported | do with the above |
| discrete Morse / coreduction preprocessing | moderate, unmeasured | medium | after the above |
| modular CRT with certificate | small (answers are tiny) | low | fold into 6.1 |
| persistence reduction over F_p for ranks | small, and it *is* 6.1's inner loop | low | same thing |
| GPU F_p elimination | 0.1–10× (a loss) unless densified | high | only if a dense 4k+ case appears |
| GPU SNF | 0× — no algorithm | research | **do not** |
| Kenzo | 0× — different problem | high | irrelevant here |

---

## 7. Available implementations: does anything use a GPU today?

[observed, from the documentation read this session]

| system | integral SNF | elementary divisors | F_p elimination | GPU? |
|---|---|---|---|---|
| **FLINT** 3.7 | `fmpz_mat_snf` (iterated HNF), `_kannan_bachem`, `_iliopoulos`, `_transform` | `fmpz_mat_elementary_divisors` (p-adic) | `nmod_mat`, multimodular integer matmul through FLINT gemm | **no** |
| **Sage** 10.10 | `smith_form` | `elementary_divisors` (default `pari`; "MUCH faster") | via FLINT, LinBox `Modular<double/float>`, M4RI (GF(2)), M4RIE (GF(2^e)), PARI | **no** |
| **LinBox** | yes (Smith form) | — | yes, BLAS-backed black-box and dense | **no** |
| **Magma** | Smith forms (Steel); "modular and p-adic methods" | — | yes | **no** |
| **Nemo / AbstractAlgebra / OSCAR** | `snf`, `snf_diagonal`, `snf_transform` | — | `nmod_mat` via FLINT | **no** |
| **Ripser++** | — | — | VR persistence over a field | **yes** (research code) |
| **Linac** | — | — | dense RREF over F_p, CUDA | **yes** (research code) |

**The answer to "do any of them use GPUs today" is no, not one.** [observed] The
only GPU code in this space is research software targeting a different problem
shape: persistence of metric complexes (Ripser++) and dense random field
elimination (Linac). The collaborator's stack — Julia, OSCAR, FpKernel — is
CPU throughout, and its integral path delegates to Polymake [observed, P2].
Since the project's own rules say agreement with Polymake is "definitional, not
evidence", a GPU port would inherit that same weakness and add a third
implementation to reconcile. [inferred]

---

## 8. GPU libraries worth naming, and what each would and would not buy

| library | what it is | buys us | does not buy us |
|---|---|---|---|
| **cuBLAS** | dense GEMM, FP and INT8 tensor cores | fast 30³ batches (useless at our size) and dense F_p GEMM if you implement delayed reduction yourself | any F_p semantics — you write the reduction kernel |
| **cuSPARSE** | SpMV, SpGEMM, sparse triangular solve | possible sparse contraction for cup products | no pivoting, no elimination, no fill-in control → not SNF, not Gaussian elimination |
| **cuSOLVER** | dense LU/QR/Cholesky in FP | nothing here (FP only, and we need exact) | exactness |
| **CUTLASS** | tensor-core GEMM templates | exact integer GEMM via limb slicing (Ozaki) | big integers beyond a fixed limb count |
| **Ozaki-scheme implementations** (ozIMMU, GEMMul8) | error-free FP64/INT GEMM by splitting into low-precision limbs | *exact* integer matrix products on tensor cores for bounded entries | unbounded entry growth, which is what SNF does |
| **CUMP** | double-double / quad-double FP on CUDA | nothing for us — it is FP, not big integers | GMP-class bignum |
| **GMP / MPFR** | CPU bignum | the actual SNF arithmetic | runs on the CPU |

The Ozaki row is the interesting one and the one most likely to be
over-sold: limb slicing *does* give an exact integer product on tensor cores,
which sounds like "GPU big-integer arithmetic solved". It is exact for entries
of bounded bit-width. SNF's intermediate entries are unbounded by construction,
so the limb count grows as the elimination proceeds and the scheme degrades
exactly where SNF needs it. [inferred]

---

## 9. What this means for the project

### Ranked: where effort would pay

1. **Replace general SNF with elementary divisors.** [inferred: highest value,
   lowest risk] Run `fmpz_mat_elementary_divisors` (FLINT) or Sage's
   `elementary_divisors` on RP⁵'s ∂₃ and on the corpus's largest boundary
   matrices. If the predicted "seconds" holds, this closes the integral
   bottleneck — the thing P2 records as unsolved — without new hardware, new
   code paths, or a basis change. It is a library call and a timing, and it
   should be done before any GPU is discussed.
2. **Make the elimination sparse, and shrink the matrix first.** [inferred]
   Boundary matrices are 4 × 10⁻⁴ dense. Order the columns, collapse free
   faces, and eliminate sparsely. This is where the constant factor lives.
3. **Measure before generalising.** [inferred] The corpus has 187 integral
   records; the collaborator's wider 204-space catalogue has six `heavy` spaces
   with no ring record at all. Establish the actual per-matrix time under (1)
   and (2). If nothing exceeds a few minutes, the subject is closed.
4. **If — and only if — a single boundary matrix still takes hours**, consider a
   GPU F_p kernel for the *rank* step, in the Linac shape: densify, one block per
   row, prime as a compile-time constant. Condition: the matrix is ≳ 4,000 on a
   side, because below that the launch and transfer costs eat the win. Also
   accept up front that the pivot rule must be pinned to preserve P5.
5. **Do not build GPU cup-product or Steenrod paths.** [inferred] The work per
   kernel is smaller than the launch overhead, in every record in the corpus.
   This is not a close call.
6. **Do not attempt GPU SNF.** [inferred] No published algorithm; sequential
   pivots; weak big integers; and the problem disappears once (1) is done.

### Is a GPU the right first move?

**No. It is a distraction, and specifically it is a distraction from a library
call.** [inferred]

The integral bottleneck is recorded in P2 as a fact about coefficient growth in
SNF. That framing is correct and it points at an algorithm, not a device. Every
GPU-shaped fact in this note is a fact about a *field* computation of size
≤ 12,000 at density 4 × 10⁻⁴, where a sparse CPU elimination wins and the
absolute times are seconds. The one place a GPU has a published 600× is dense
random F_p elimination at N ≈ 10⁴, and we have no such matrix and no reason to
create one.

If the project ever does need a GPU, the trigger is describable in advance and
it is not "we are slow": *a single boundary matrix over F_p, densified, of order
≳ 4,000, that a sparse CPU elimination cannot finish in the time budget.* Until
that sentence is true of a real model, a GPU is a cost with no measured benefit,
a second implementation to validate, and a basis change to reconcile against
every hash in the catalogue.

### What would change this note

- A measured `elementary_divisors` time on RP⁵'s ∂₃ that is *not* seconds.
- A corpus model with thousands of cohomology classes in one degree (the
  current maximum is 30), which would make kernel 3/4 genuinely dense.
- A boundary matrix over F_p above ~10⁴ on a side at non-trivial density.
- A published GPU SNF. I looked for one and did not find it; if one appears, §2.1
  and §5 change.

---

## 10. Sources and what was checked

Primary, read this session:

- **Dumas, Heckenbach, Saunders, Welker**, *Computing Simplicial Homology Based
  on Efficient Smith Normal Form Algorithms*, in Joswig & Takayama (eds),
  *Algebra, Geometry and Software Systems*, Springer 2003, pp. 177–206,
  doi:10.1007/978-3-662-05148-1_10. Read: title, authors, pages, abstract
  ("we provide a review of several algorithms for the calculation of Smith
  Normal Form of sparse matrices and compare their running times for actual
  boundary matrices"). **The closest published work to our exact problem, and it
  is not a GPU paper.**
- **Dumas, Saunders, Villard**, *On efficient sparse integer matrix Smith normal
  form computations*, J. Symbolic Comput. 32(1–2) (2001) 71–99,
  doi:10.1006/jsco.2001.0451. Bibliographic data confirmed.
- **Storjohann**, *Near optimal algorithms for computing Smith normal forms of
  integer matrices*, ISSAC 1996, 267–274. Confirmed.
- **Eberly, Giesbrecht, Villard**, *On computing the determinant and Smith form
  of an integer matrix*, FOCS 2000, 675–685. Confirmed via FLINT's reference
  list.
- **Lübeck**, *On the computation of elementary divisors of integer matrices*,
  J. Symbolic Comput. 33(1) (2002) 57–65, doi:10.1006/jsco.2001.0492. Confirmed
  via FLINT's reference list and its algorithm description (Proposition 5).
- **Jäger**, *Parallel Algorithms for Computing the Smith Normal Form of Large
  Matrices*, LNCS, EuroPVM/MPI 2003, pp. 170–179. Confirmed (Springer page).
- **De Laurentis & Franklin**, *Linac: linear algebra with CUDA over finite
  fields*, arXiv:2605.25863, 25 May 2026. Read §3–§4: algorithm, the
  compile-time-prime optimisation, the cubic fits, the 60/600-core claims, the
  bandwidth-bound conclusion, memory ceiling formula. All numbers in §2.2 come
  from Table 1 and the surrounding text.
- **Zhang, Xiao, Wang**, *GPU-Accelerated Computation of Vietoris-Rips
  Persistence Barcodes*, SoCG 2020, arXiv:2003.07989. Read: abstract only —
  up to 30× over Ripser, up to 2.0× memory reduction, apparent pairs up to 99 %.
- **Dumas, Giorgi, Pernet**, *Dense linear algebra over word-size prime fields:
  the FFLAS and FFPACK packages*, ACM TOMS 34(3) (2008),
  doi:10.1145/1391989.1391992. Confirmed.
- **Ozaki, Ogita, Oishi, Rump**, *Error-free transformations of matrix
  multiplication by using fast routines of matrix multiplication and its
  applications*, Numerical Algorithms 59(1) (2012),
  doi:10.1007/s11075-011-9478-1. Confirmed.
- **FLINT 3.7.0-dev documentation**, `fmpz_mat` module overview, *Smith normal
  form and elementary divisors*, *Hermite and Smith normal forms* (algorithms).
  Read in full: the iterated-HNF SNF, the p-adic elementary-divisor method, the
  multimodular integer multiplication, and the statement that FLINT computes
  elementary divisors alone by a p-adic method.
- **Sage 10.10 reference**, *Dense matrices over the integer ring*. Read: the
  `elementary_divisors` entry and its "MUCH faster than `smith_form()`" warning,
  the `echelon_form` algorithm list (`flint`, `pari`, `padic`, `ntl`), and the
  TOC showing that dense GF(2)/GF(2^e)/Zmod-n matrices are M4RI, M4RIE, LinBox,
  and FLINT.
- **Magma overview**, *Linear Algebra and Module Theory* (V2.19). Read: integer
  and rational matrix algorithms are "based on modular and p-adic methods";
  Smith forms by Steel.
- **Nemo.jl documentation**, matrices page: `snf`, `snf_diagonal`, `is_snf`,
  FLINT-backed.
- **This repository**: `docs/architecture/computability-premises.md` (P2, P3,
  P4, P6), `docs/research/computing-homology-and-steenrod.md` (§2, §4, §5.3, §7),
  `docs/research/gabriel-cohomology-tables.md` (§3–§4),
  `corpus/computed-rings-v1/rings.json`, `corpus/computed-rings-v1/manifest.json`,
  `corpus/computed-rings-v1/imported-models.json`,
  `homology_db/preview.py` (the current integral path — see the note below),
  `homology_db/chromatic.py` (`owned-cellular-smith-and-modular-rank/1`,
  with `smith_diagonal_state: "not_computed"`).

A finding about our own code, recorded because it changes what "the bottleneck"
means. `homology_db/preview.py:123` implements `smith_invariants` by
**enumerating every k × k minor** and taking gcds, and its own docstring says it
is "not a viable release algorithm for large sparse corpus matrices"
[observed]. `homology_db/chromatic.py` does not compute SNF at all: it records
`smith_diagonal_state: "not_computed"` and imports the integral rows
[observed]. So the 2277 × 1174 measurement in P2 is the *collaborator's*, not
ours, and our own integral path is a prototype that would not survive a
2,277-column matrix. That strengthens rather than weakens the ranking in §9: the
first action is to stop computing SNF by minors, and the fix is a library call
that already exists on both candidate stacks.

Claims from memory, not re-verified this session, deliberately not relied on for
any number in this note: Forman's discrete Morse theory (Adv. Math. 134, 1998);
Edelsbrunner–Letscher–Zomorodian persistence (SoCG 2000 / DCG 2002); Kannan–
Bachem's polynomial bound (already cited in P2); CUDA launch latency figures
(used only as an order-of-magnitude argument); the absence of native 64-bit
integer division on GPU.

## 11. One-paragraph restatement

For SNF the GPU has nothing to offer and no literature to borrow: the algorithm
is a sequential gcd chain with unbounded integers on a matrix of order 10⁴ that
is 4 × 10⁻⁴ dense, and the fix is to stop asking for SNF and ask for elementary
divisors, which FLINT and Sage already compute by a p-adic method that bounds
entry growth — a library call, not a device. For F_p linear algebra the GPU has
a real, measured 600× result, but only on dense random matrices of order 10⁴,
which is not our matrix; against a sparse CPU elimination on our actual data it
loses, and it would change the canonical basis that P5 makes into stored data.
For cup products the dense part is 30 × 30 and the sparse part is an index
gather, so they inherit whatever the F_p kernel does and add nothing. For cup-i
and Steenrod squares the entire corpus's matrix blocks total at most 211,000
entries and the largest is 40 × 40: a kernel launch costs more than the
computation, and the expensive part is combinatorial rather than arithmetic. The
GPU is the wrong tool for the bottleneck, and the bottleneck is a question —
*which* normal form we need — rather than a quantity of arithmetic we cannot
afford.
