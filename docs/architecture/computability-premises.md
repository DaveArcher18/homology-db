# Computability premises

What the atlas is allowed to assume about computation. Every stored value is the
result of an offline run; the Worker never computes. These premises say which runs
are *possible*, which are *affordable*, and where the difference bites.

Each premise states what is guaranteed, what is not, and what the schema does about
it. Detail and locators: `docs/research/computing-homology-and-steenrod.md`.

## P1 — Every atlas space has a finite presentation

*Guaranteed.* A finite simplicial complex (a triangulation), or a finite CW complex
that can be triangulated. All 194 spaces in the v0.1 corpus are
`complete_finite_cw`; the collaborator's records are keyed by a complex.

*Not guaranteed.* That the presentation is small, or that every mathematical space
of interest has one. `⋁_∞ S¹` has infinite rank and no finite presentation.

*Consequence.* The subject is the homotopy type; the presentation is an input. The
schema stores the *result*, never the triangulation (ADR 0007), and `spaces.kind`
distinguishes finite from infinite.

## P2 — Homology and cohomology are computable from it

*Guaranteed.* From the finite chain complex `C_*(K; Z)`: the boundary matrices are
integer matrices, and Smith normal form gives the Betti numbers and the torsion
orders. Cohomology follows from the dual complex, or from the universal coefficient
theorem.

*Not guaranteed.* Speed. SNF is polynomial-time (Kannan and Bachem, 1979) but the
constants come from coefficient growth. Recorded measurements: integral SNF of one
`RP^5` boundary matrix (2277 × 1174) did not finish in four minutes, where the same
computation over `GF(2)` took 6.8 s.

*Consequence.* "Computable" does not mean "computed". Six corpus spaces are marked
`heavy` and have no ring record at all.

## P3 — Cup products are computable from it

*Guaranteed.* A finite simplicial complex comes with an ordering of its vertices, so
the Alexander–Whitney diagonal is explicit on simplicial cochains. The cup product
is then a matrix multiplication, and its structure constants are integers (or
residues, or rationals, according to the theory).

*Not guaranteed.* That products are recoverable from the groups, or from the Betti
numbers. They are not: `S² × S²` and `S² ∨ S² ∨ S⁴` have identical integral
homology and non-isomorphic rings.

*Consequence.* Products are data, not a derivation. The schema stores them.

## P4 — Steenrod operations are computable from it, one prime at a time

*Guaranteed.* For a finite simplicial complex and a fixed prime `p`, the cup-`i`
construction gives explicit cochains, hence the matrices of `Sq^k` (`p = 2`) and of
`P^k` and `β` (odd `p`), on a chosen basis. Published algorithms exist
(González-Díaz–Real; Medina-Mardones' fast formula) and the collaborator's kernel
implements one.

*Not guaranteed.*

- **That a single computation gives all primes.** The Steenrod algebra is one
  object, but a computation is per prime. "All primes" means "any prime you ask
  for, computed separately". The shipped corpus covers `p ∈ {2, 3, 5, 7, 11}`.
- **That a naive construction is correct.** Cup-`i` products are only defined up to
  coherent homotopy; a non-coherent choice produces plausible wrong answers. The
  construction must be named, not just the algorithm.
- **That the answer is independent of the basis.** The linear map is; the matrix is
  not.
- **That operations exist in generalised theories.** `KU` power operations are a
  different and less standardised subject. Nothing here transfers.

*Consequence.* A Steenrod record carries its basis, its construction and its prime.
A `complete` claim is always complete *over* something.

## P5 — The result is basis-dependent, so the basis is data

*Guaranteed.* For a finite complex, a canonical basis can be produced by Smith
normal form over `Z` and by row reduction over a field.

*Not guaranteed.* That the basis is canonical over `Q`: any `Q`-basis is admissible,
and different choices give different structure constants. Nor that two runs chose
the same basis.

*Consequence.* The basis becomes rows, and a module records a hash of the basis it
was computed in. Without this, a coordinate vector is meaningless.

## P6 — Computability is not affordability

*Guaranteed.* Nothing about cost.

*Observed, not proved.* The cost of a ring is driven by the size of its cohomology,
not the size of the complex: a 5418-face complex takes 0.01 s for integral homology
and yields 60 classes, hence 3600 products. The cost of a Steenrod module is driven
by the square of the basis size, because the matrices are dense. A basis convenient
for the ring can be catastrophic for the operations.

*Consequence.* Coverage, not optimism. A module that was too expensive is a stub,
and a stub is a recorded state — which is why `steenrod_modules` has a row even when
it has no operations.

## P7 — What is outside these premises

- **Spaces with no finite presentation.** Not computable here, and some are not
  storable (`rank` is an `INTEGER`). #35.
- **Integral Steenrod operations.** The Bockstein spectral sequence is a different
  object from `β` mod `p`. Not stored.
- **Coefficients beyond `Z`, `Q`, `F_p`.** `Z/p²` and generalised theories need a
  different representation of a "group". #36.
- **Homotopy type itself.** Homotopy equivalence of finite complexes is undecidable.
  The atlas records claims; it does not decide them.

## What this licenses

| Claim the schema makes | Rests on |
| --- | --- |
| a group row is the whole group at that degree | P2 |
| a ring record's products are the ring | P3 |
| a Steenrod matrix is the module | P4, P5 |
| a `complete` coverage row means nothing is missing | P4 and the enumeration rule |
| a stub is honest | P6 |

If any premise fails for a space, the answer is `coverage`, never a zero.
