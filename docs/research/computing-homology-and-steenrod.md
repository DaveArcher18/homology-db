# Computing homology, cohomology, and Steenrod operations: what a space must give you

Date: 2026-11-23
Status: reference note. Primary-source synthesis plus one worked example of each
computation. Feeds #34 (Steenrod storage) and #35 (infinite subjects). Decides no
schema change.

Audience: a developer with a strong general engineering background and
undergraduate topology. The goal is not to make you a homotopy theorist. It is to
make you able to answer, for any proposed datum in this database, *what had to
exist in the input for that datum to be computable at all*, and *what is lost
when we store only the answer*.

## How to read the tags

Three words are used with fixed meanings throughout:

- **[computable]** — an algorithm exists that takes a finite presentation and
  returns the thing. Not "cheap"; just "the input is sufficient".
- **[stored]** — this repository would hold the value as data.
- **[assumed]** — the value is not derivable from what we hold, and not computed
  by us; it is imported from a source or asserted, with provenance.

A fact can be more than one of these. Where the distinction matters, it is said
explicitly.

---

## 0. The short answer

There is a ladder. Each rung adds exactly one kind of structure to the input, and
nothing lower down substitutes for it.

| To compute | The input must provide | The answer is |
|---|---|---|
| Betti numbers and torsion of `H_n(X; Z)` | a finite free chain complex over `Z`: finitely many generators per degree and explicit integer boundary matrices with `∂∂ = 0` | the isomorphism class of a finitely generated abelian group, per degree |
| `H^n(X; Z)` | the same chain complex — dualise it | the same kind of group, shifted by one (universal coefficients) |
| the cup product ring `H^*(X; R)` | the same chain complex **plus** a cochain-level diagonal (Alexander–Whitney, or any `E_∞`-coalgebra structure) | a graded ring **with a chosen basis** |
| `Sq^k` and `β`, `P^k` | the same, **plus** a coherent system of homotopies between the diagonal and its swap: the cup-`i` products, or equivalently May–Steenrod chains at odd `p` | linear maps, i.e. matrices, **in a named basis** |
| an Adams `E_2` page `Ext_A(F_p, H^*(X))` | the *complete* unstable `A`-action on `H^*(X; F_p)`, not a finite sample of operations | a bigraded object that a finite operation table does not determine |

The one-sentence version: **a Steenrod operation needs a cochain-level model with
a coherent diagonal — a chosen chain complex, a chosen cup-product formula, and a
named cohomology basis — whereas a homology group needs only a chain complex and
is indifferent to every choice made along the way.**

That asymmetry is the whole document. Everything below is the argument for it.

---

## 1. The input is a finite presentation

### 1.1 What a homology computation actually consumes

A computation never sees a topological space. It sees integer matrices.

For a finite simplicial complex `K` with `f_n` simplices in dimension `n`, the
simplicial chain complex is

```
        ∂_d              ∂_2              ∂_1
0 ──→ C_d ───→ ⋯ ───→ C_2 ───→ C_1 ───→ C_0 ──→ 0
```

where `C_n ≅ Z^{f_n}` is free on the `n`-simplices and `∂_n` is the signed
incidence matrix

```
∂_n [v_0 … v_n] = Σ_i (−1)^i [v_0 … v̂_i … v_n].
```

The single algebraic identity that makes the whole theory work is `∂_n ∘ ∂_{n+1}
= 0`. It is not an extra assumption: it follows from the alternating signs, and it
is what makes `im ∂_{n+1} ⊆ ker ∂_n` so that `H_n = ker ∂_n / im ∂_{n+1}` is
defined. (Hatcher, *Algebraic Topology*, §2.1.)

Notice how little this needs: a finite list of simplices, and their faces. There
is no metric, no smooth structure, no embedding. A finite simplicial complex is
already a complete set of instructions.

**The three admissible presentations, and what each one gives you.**

- **Finite simplicial complex.** Best case. The boundary matrices are determined
  by the face poset with signs; the Alexander–Whitney diagonal is an explicit
  formula on ordered vertex lists; cup-`i` products likewise. Everything in this
  document is computable directly.
- **Finite CW complex.** Chain groups are free on the cells, but `∂_n` is not
  determined by the cell poset: it needs the *degrees* of the attaching maps
  `S^{n-1} → X^{(n-1)}`. This is why the repository's GLOSSARY distinguishes a
  *finite regular-CW Model* (where incidence numbers are forced to be ±1 by the
  face relation, so the poset does reconstruct the chain complex) from an
  arbitrary cell presentation, and why it demands a *regularity witness* rather
  than accepting `d² = 0` as evidence. `d² = 0` is a consistency check on
  numbers you already have; it cannot invent the numbers.
- **Finite simplicial set.** Gives a finite chain complex through the normalized
  (Moore) chains, by the Dold–Kan correspondence. Its advantage is that the
  Alexander–Whitney map is natural and formula-defined using the degeneracies, so
  products come for free; its cost is that a "finite" simplicial set can still
  have many degenerate simplices, which must be quotiented out.

All three are *finite presentations of a homotopy type*: finitely much data,
from which a finite amount of algebra follows.

### 1.2 Finite type

A space is of **finite type** if `H_n(X; Z)` is a finitely generated abelian
group for every `n`. This is weaker than "homotopy equivalent to a finite CW
complex":

- `CP^∞` and `RP^∞` are of finite type (`H_n` is `Z` or `Z/2` in each degree) but
  are not homotopy equivalent to any finite complex, because their homology is
  nonzero in infinitely many degrees.
- An infinite wedge of circles is *not* of finite type: `H_1 = ⊕_∞ Z` is not
  finitely generated.

The distinction matters twice over. First, a finite complex gives chain groups
that are zero above its dimension, so the computation terminates with a proof of
termination. An infinite finite-type complex does not: you get a finite answer in
each degree and never finish all degrees. That is exactly what the schema's
`coverage` table already models — `kind = 'complete'` for the terminating case,
`kind = 'window'` or `'periodic'` for the others, with `through_degree` making the
window explicit. A missing row is never a zero. (See `schema/v0.1.sql` and ADR
0008.)

Second, `spaces.kind` in the current schema is `'finite'` or `'infinite'`, where
`'infinite'` means "not homotopy equivalent to a finite CW complex". That single
value therefore covers both `CP^∞` (finite type, computable degree by degree,
needs only a window) and an infinite wedge of circles (not finite type, `rank` is
literally not an integer, cannot be stored in `groups` at all). Ticket #35 will
have to split it. That is a finding of this note, not a proposal.

### 1.3 Why some spaces have no finite presentation

Three separate obstructions, often confused:

1. **Not of finite type, as above.** If `H_n` is infinitely generated, no finite
   complex has that homotopy type, and no window of `groups` rows describes it.
2. **Of finite type, but infinite-dimensional.** No finite presentation, but
   every degree is a finite computation. Windows and periodicity claims are the
   honest encoding.
3. **Not homotopy equivalent to any CW complex.** Spaces with pathological local
   structure, such as the Warsaw circle. Outside the schema entirely.

And one deeper obstruction that is not about size at all:

4. **Even for finite complexes, the homotopy type is not a computable invariant
   of the presentation.** This is not a limitation of our tooling. Every finitely
   presented group is `π_1` of a finite 2-complex, and the word problem for
   finitely presented groups is undecidable (Novikov 1955; Boone 1958; textbook
   treatment in Rotman, *An Introduction to the Theory of Groups*, 4th ed., Ch.
   12, "The Word Problem"). So no algorithm decides whether a finite complex is
   simply connected, hence none decides its homotopy type.

Point 4 is the reason this database stores *invariants of* homotopy types rather
than homotopy types, and the reason it is legitimate to do so: homology, the
cohomology ring, and the Steenrod module are all computable from a finite
presentation even though the homotopy type is not. **Computable invariants of an
undecidable object** is the whole design brief.

---

## 2. Homology from a chain complex

### 2.1 The computation

`H_n = ker ∂_n / im ∂_{n+1}`. Both are subgroups of the free group `C_n ≅ Z^{f_n}`,
so `H_n` is a finitely generated abelian group, hence by the classification
theorem is determined by

- its **free rank** `b_n` (the `n`-th Betti number), and
- a finite list of **torsion orders** `d_1 | d_2 | ⋯ | d_k`, each `> 1`.

**Smith normal form** is the algorithm that produces both at once. For an integer
matrix `A` there are invertible integer matrices `U`, `V` (unimodular: determinant
±1) with

```
U A V = diag(d_1, d_2, …, d_r, 0, …, 0),     d_1 | d_2 | ⋯ | d_r,  d_i ≥ 1.
```

The `d_i` are the invariant factors; `r` is the rank of `A` over `Q`. Unimodular
changes of basis do not change cokernels or kernels, so if `A` is the matrix of
`∂_n : C_n → C_{n-1}` then

```
H_{n-1} ≅ coker(∂_n) ≅ Z^{f_{n-1} − r} ⊕ Z/d_1 ⊕ ⋯ ⊕ Z/d_r     (discarding d_i = 1)
H_n     ≅ ker(∂_n)   ≅ Z^{f_n − r}.
```

Two practical consequences that are worth memorising, because they make the whole
computation a matter of two ranks and one list:

- **Betti number:** `b_n = f_n − rank ∂_n − rank ∂_{n+1}`. Only ranks, which are
  cheap (rational Gaussian elimination, or better).
- **Torsion in degree `n`:** comes from the invariant factors `> 1` of
  `∂_{n+1}`. Torsion in `H_n` is a statement about the *next* boundary map.

So a full integral homology computation is one Smith normal form per boundary
matrix, read twice: once for its kernel (contributing a free rank to `H_n`) and
once for its cokernel (contributing torsion and free rank to `H_{n-1}`).

Over a field `F`, the same formulas collapse to `dim H_n = f_n − rank ∂_n − rank
∂_{n+1}`, with rank computed by ordinary elimination. No invariant factors, no
coefficient growth, no torsion. This is the entire reason "over `F_2`" is a
different cost regime from "over `Z`" (see §8).

### 2.2 Worked example: the Klein bottle

Model it as a CW complex with one 0-cell `v`, two 1-cells `a`, `b`, and one 2-cell
`σ` attached along the word `a b a^{-1} b`. Then

- `∂_1 = 0` (one vertex), so `∂_1` is the `1 × 2` zero matrix;
- `∂_2 σ = a + b − a + b = 2b`, so `∂_2` is the `2 × 1` matrix with column
  `(0, 2)^T` in the basis `(a, b)`.

Smith normal form of `∂_2 = [0, 2]^T` is `diag(2)` together with a zero row. With
`f_0 = 1`, `f_1 = 2`, `f_2 = 1`:

| degree | rank ∂_n | rank ∂_{n+1} | `b_n` | torsion from ∂_{n+1} | `H_n` |
|---|---|---|---|---|---|
| 2 | 1 | 0 | `1 − 1 − 0 = 0` | none | `0` |
| 1 | 0 | 1 | `2 − 0 − 1 = 1` | `Z/2` | `Z ⊕ Z/2` |
| 0 | 0 | 0 | `1 − 0 − 0 = 1` | none | `Z` |

So `H_*(Klein) = (Z, Z ⊕ Z/2, 0)`. The `Z/2` is the twist: it is `2b = 0`,
detected as the invariant factor `2` of `∂_2`, and it shows up in degree 1 because
`∂_2` maps *into* degree 1.

Two details that trip people up and are worth stating explicitly:

- **Unit invariant factors are not torsion.** For a circle presented with two
  vertices `v_0, v_1` and two edges `e_0 = (v_0 → v_1)`, `e_1 = (v_1 → v_0)`,
  the matrix of `∂_1` (rows = vertices, columns = edges) is

  ```
  [ −1   1 ]
  [  1  −1 ]
  ```

  whose Smith form is `diag(1, 0)`. The invariant factor `1` contributes
  `Z/1 = 0`, i.e. nothing: `H_0 = Z`, `H_1 = Z`. A correct implementation must
  drop `d_i = 1`, and a database must never record an order-1 torsion summand —
  `group_torsion` already enforces this with `CHECK (order_value > 1)`.

- **The choice of model does not change the answer, but it does change the
  matrices.** Subdivide the circle differently and you get different `C_n` and
  different `∂_n`, hence a different Smith normal form, hence a different
  sequence of elementary operations. The *groups* are canonically isomorphic; the
  *matrices* are not. Hold that thought until §5, where it becomes the central
  problem.

### 2.3 What the answer throws away

`H_*(X; Z)` is a much smaller object than the chain complex that produced it. The
map

```
finite presentation  ⟶  chain complex  ⟶  graded abelian group
```

loses, at the first arrow, everything about the attaching maps beyond their
degrees; and at the second arrow, everything about *which* cycles represent
*which* classes. For homology that loss is exactly right: the group is the
invariant. It is precisely the loss that later makes cup products and Steenrod
operations underdetermined, so this is the first place the document's theme
appears.

**[stored]** The schema's `groups` row (`rank`, per degree) plus `group_torsion`
rows (`order_value`, ordered by `position`) is exactly the classification data of
a finitely generated abelian group. Nothing is missing. For integral homology the
database is *complete* at the level of isomorphism type — the only thing it cannot
express is infinite rank (§8).

---

## 3. Cohomology

### 3.1 The dual complex

Given a chain complex `(C_*, ∂)`, set `C^n = Hom(C_n, Z)` and define the
coboundary `δ: C^n → C^{n+1}` by `(δφ)(c) = φ(∂c)`. Because `∂∂ = 0`, `δδ = 0`.
Then `H^n = ker δ / im δ`. Nothing new is needed at the input: **cohomology is
computed from the same chain complex, transposed.** This is the reason a database
that stores one variant could in principle derive the other.

The subtlety is that the derived thing is only an isomorphism class.

### 3.2 Universal coefficients, and the Ext term

For a chain complex of free abelian groups there is a natural short exact sequence
(Hatcher §3.1, Theorem 3.2)

```
0 → Ext(H_{n−1}(X), Z) → H^n(X; Z) → Hom(H_n(X), Z) → 0
```

which splits, though **not canonically**. With `Ext(Z, −) = 0` and
`Ext(Z/m, Z) = Z/m`, this says:

```
H^n(X; Z) ≅ (free part of H_n)  ⊕  (torsion part of H_{n−1}).
```

Two structural facts follow, and both are load-bearing for the database:

1. **Torsion in cohomological degree `n` is torsion in homological degree
   `n − 1`.** Cohomology does not merely mirror homology; it shifts the torsion.
2. **The splitting is not canonical.** `H^n` is determined up to isomorphism by
   `H_{n−1}` and `H_n`, but there is no preferred way to write a class as
   "free part plus Ext part". Any operation whose data is a *map between groups
   with chosen bases* therefore inherits a choice that the groups themselves do
   not have.

Over a field `F`, `Ext_F` vanishes, so `H^n(X; F) ≅ Hom_F(H_n(X; F), F)`: the
cohomology is literally the dual vector space, same dimension in the same degree.
This is why "over a field, homology and cohomology carry the same information"
is true at the level of groups and false at the level of *rings* — see §4.

### 3.3 The worked example that makes the point

`RP^3`. Its integral homology is

```
H_0 = Z,   H_1 = Z/2,   H_2 = 0,   H_3 = Z.
```

Apply the sequence degree by degree:

```
H^0 = Hom(H_0, Z) ⊕ Ext(H_{−1}, Z) = Z
H^1 = Hom(H_1, Z) ⊕ Ext(H_0, Z)    = 0 ⊕ 0            = 0
H^2 = Hom(H_2, Z) ⊕ Ext(H_1, Z)    = 0 ⊕ Z/2          = Z/2
H^3 = Hom(H_3, Z) ⊕ Ext(H_2, Z)    = Z ⊕ 0            = Z
```

So `H_2(RP^3) = 0` while `H^2(RP^3) = Z/2`, and the `Z/2` is the one from `H_1`,
one degree down. There is no class in `H_2`; the cohomological class is a
*functional on 1-cycles* that detects the failure of `2·(generator)` to bound.
This is the sharpest available illustration that cohomology is not "homology with
the index reversed", and it is the reason the schema's `variant` column is
`'homology' | 'cohomology'` rather than a sign on the degree (ADR 0008, §2).

### 3.4 What this means for storage

**[computable]** For finitely generated homology, every cohomology group with
coefficients in a PID is a function of the stored homology data. In that narrow
sense, `groups` rows with `variant = 'cohomology'` are redundant.

**[stored]** The schema stores them anyway, deliberately: `variant` is explicit,
and the project rule is that derivable does not mean stored. That is the right
call, for a reason that §4–§6 make unavoidable — the cohomology *rows* are not
where the interesting cohomological content lives. The interesting content is the
product and the operations, and those need more than the groups.

---

## 4. Cup products

### 4.1 What extra structure is needed

The cochain complex alone does not know how to multiply. To define `∪` one needs
a **diagonal approximation**: a chain map

```
Δ: C_*(X) → C_*(X) ⊗ C_*(X)
```

that is a chain-level stand-in for the topological diagonal `x ↦ (x, x)`. Given
`Δ`, define `(φ ∪ ψ)(c) = (φ ⊗ ψ)(Δ c)`.

For a simplicial complex, the standard choice is the **Alexander–Whitney** map,
which on an ordered simplex splits it at every position:

```
Δ[v_0 … v_n] = Σ_i [v_0 … v_i] ⊗ [v_i … v_n]
```

which gives the familiar formula

```
(φ ∪ ψ)[v_0 … v_{p+q}] = φ[v_0 … v_p] · ψ[v_p … v_{p+q}].
```

(Hatcher §3.2.) For general spaces one invokes the Eilenberg–Zilber theorem: a
natural diagonal exists and is unique up to coherent chain homotopy. Hatcher §3.B
proves this by the acyclic models method, and that is exactly the right place to
understand the *shape* of the answer: the diagonal is not unique, only canonical
up to a system of homotopies.

That "up to homotopy" is not a technicality to be waved away. It is the entire
content of §5.

### 4.2 Why products cannot come from Betti numbers

Because Betti numbers are a strictly weaker invariant than the ring. The clean
example, with identical integral homology in every degree:

| | `H_0` | `H_1` | `H_2` | `H_3` | `H_4` |
|---|---|---|---|---|---|
| `S^2 × S^2` | `Z` | `0` | `Z^2` | `0` | `Z` |
| `S^2 ∨ S^2 ∨ S^4` | `Z` | `0` | `Z^2` | `0` | `Z` |

In `S^2 × S^2`, the class in `H^4` is the product of the two `H^2` classes:
`H^*(S^2 × S^2; Z) = Z[a, b]/(a^2, b^2)` with `a ∪ b` generating `H^4`. In the
wedge, `H^4` is generated by a class that is not a product of anything, and
`a ∪ b = 0`. The graded groups agree; the rings do not; the spaces are not
homotopy equivalent.

(A caution about a pair that is often quoted for this purpose: `CP^2` and
`S^2 ∨ S^4` do *not* have the same homology — `H_4` is `0` for the first and `Z`
for the second — so that pair already separates on groups alone. The pair above
is the one that makes the point.)

**[assumed / imported]** No amount of group data recovers the product. If a
source reports a ring, the ring must be stored as ring data.

### 4.3 What the database must therefore record

A graded ring in the abstract is still not enough, for two reasons that are easy
to miss:

- **The ring needs a basis to be written down.** "`H^*(X; F_2) = F_2[x]/(x^3)`" is
  basis-free, but a multiplication *table* is not: it is a list of structure
  constants `c^k_{ij}` relative to an ordered homogeneous basis. Change the basis
  and the table changes.
- **The table needs a completeness flag.** A table that silently omits products
  is indistinguishable from one that records them as zero. The schema already
  knows this: `rings.multiplication_complete` plus `omitted_products ∈ {'zero',
  'unknown'}` with the `CHECK (multiplication_complete = 0 OR omitted_products IS
  NOT NULL)` constraint is precisely the right contract. It is the same
  discipline the GLOSSARY calls *Steenrod action completeness*, applied one rung
  lower.

**[stored]** `rings.algebra` (JSON: basis, generators, products, relations) plus
the completeness flags holds a cup-product ring. This is adequate for §4 and
insufficient for §5 — not because the ring is wrong, but because §5 needs
something the ring is not.

---

## 5. Steenrod operations

### 5.1 What they are

For each prime `p` there are natural transformations

```
Sq^k : H^n(X; F_2) → H^{n+k}(X; F_2)                    (p = 2)
β    : H^n(X; F_p) → H^{n+1}(X; F_p)                    (p odd, the Bockstein)
P^k  : H^n(X; F_p) → H^{n+2k(p−1)}(X; F_p)              (p odd, reduced powers)
```

characterised by axioms (Steenrod–Epstein, *Cohomology Operations*, Ch. I for
`p = 2` and Ch. III for odd `p`):

1. `Sq^n(x) = x ∪ x` for `|x| = n`, and `P^k(x) = x^p` for `|x| = 2k`;
2. `Sq^0 = id`, `P^0 = id`;
3. **instability:** `Sq^k x = 0` for `k > |x|`, and `P^k x = 0` for `2k > |x|`;
4. the **Cartan formula:** `Sq^k(x ∪ y) = Σ_{i+j=k} Sq^i x ∪ Sq^j y`, and
   similarly for `P`;
5. the **Adem relations**, which express any composite `Sq^a Sq^b` with `a < 2b`
   as a sum of admissible monomials (Mosher–Tangora Ch. 3; Steenrod–Epstein Ch.
   VIII).

They are *not* ring homomorphisms — axiom 4 is a derivation-like formula, not
multiplicativity — and they are not determined by the ring (§5.2). What they
constitute is an action of the **Steenrod algebra** `A` on `H^*(X; F_p)`, making
cohomology an unstable `A`-module. For the Adams spectral sequence the input is
`Ext_A(F_p, H^*(X))`, so the module structure, not the ring, is the object of
interest for stable questions.

Two facts that constrain what any stored table can look like:

- **`A` is generated as an algebra by the `Sq^{2^i}`** (resp. `P^{p^i}` and `β`).
  So a module action is pinned down by the generator operations plus Adem. This
  is why a compact canonical form can store `Sq^{2^k}` on a basis and derive the
  rest. The atlas does not take that trade: it stores every `Sq^k` and `P^k`, so a
  reader never has to run Adem to interpret a row.
- **Instability makes many slots zero for free.** On a class of degree `n`, only
  `k ≤ n` can be nonzero. Any honest record must distinguish "zero because of
  degree" from "zero because computed" from "not computed" — the distinction the
  collaborator's records make with the three states `computed`, `zero_by_degree`,
  `not computed`.

### 5.2 Why the graded ring does not determine them

The standard example, and the one the cup-`i` literature uses: **`ΣCP^2` versus
`S^3 ∨ S^5`** (Laplante-Anfossi and Williams, *From higher Bruhat orders to
Steenrod cup-i coproducts*, FPSAC 2024, use exactly this pair to motivate cup-`i`
products).

- Cohomology over `F_2`: both have `F_2` in degrees `0, 3, 5` and nothing else.
- Products: in `ΣCP^2`, any product of two positive-degree classes lands in
  degree `6` or `8`, where the group is zero. In `S^3 ∨ S^5`, likewise. So in
  both cases **every product of positive-degree classes is zero** — the graded
  rings are isomorphic, indeed both are "the trivial multiplication on two
  generators".
- `Sq^2` on the degree-3 class: for `ΣCP^2`, suspension commutes with Steenrod
  operations, so `Sq^2(σa) = σ(Sq^2 a) = σ(a ∪ a) ≠ 0` in degree 5. For
  `S^3 ∨ S^5`, the degree-3 class is pulled back from the inclusion `S^3 ↪ S^3 ∨
  S^5`, and `H^5(S^3) = 0`, so by naturality `Sq^2 = 0`.

Same graded ring, different Steenrod module, non-homotopy-equivalent spaces. The
ring is a quotient of the information; the `A`-module is the information.

### 5.3 What cochain-level data the standard algorithms need

Every approach below computes the same invariant. They differ in *how much
structure they demand of the input*, which is exactly the question this document
is about.

**(a) Cup-`i` products.** Steenrod's original construction (Steenrod, *Products
of cocycles and extensions of mappings*, Ann. of Math. 48 (1947) 290–320):
one chooses explicit cochains `φ_i` approximating the diagonal with a coherent
failure of symmetry, defines

```
(u ∪_i v)(e) = (u ⊗ v)( φ(d_i ⊗ e) ),     e ∈ C_{p+q−i}
```

and then sets `Sq^k x = x ∪_{n−k} x` for `|x| = n`. Mosher–Tangora Ch. 2 (pp.
12–21) gives the acyclic-carrier construction of the `φ_i` and the squaring
operations; Medina-Mardones (arXiv:2105.08025, *New formulas for cup-i products
and fast computation of Steenrod squares*, Comput. Geom. 2022) gives an explicit
fast formula, Definition 7 of that paper, which is the one the collaborator's
kernel implements. González-Díaz and Real (*Computation of cohomology operations
on finite simplicial complexes*, Homology Homotopy Appl. 5 (2003); and *A
combinatorial method for computing Steenrod squares*, J. Pure Appl. Algebra 139
(1999) 89–108) give the finite-complex algorithms in the same tradition.

*Demands of the input:* a finite simplicial (or cubical) complex, **and** a fixed
formula for the `∪_i`. The formula is not determined by the complex; different
formulas give different cochains representing the same cohomology operation. Also
required, at the end: a basis of `H^*` in which to express the answer.

*Output shape:* for each `k` and each `n`, a matrix over `F_p` whose columns are
the images of the chosen basis of `H^n` in the chosen basis of `H^{n+k}`. The
matrix is basis-dependent; the linear map is not.

**(b) The Eilenberg–Zilber map and acyclic models.** Rather than choose `φ_i` by
hand, one proves a natural diagonal exists and is unique up to coherent homotopy
(Hatcher §3.B). This is the *conceptual* statement of what Steenrod operations
need: a diagonal exists, but only up to homotopy, and the cup-`i` products are
precisely the coherence data recording how badly a chosen diagonal fails to be
symmetric. `Sq^k` is extracted from that failure (`∪_0` is the Alexander–Whitney
product, `∪_i` its successive homotopies). Read this way, §5.3(a) is not a trick; it is the only possible
construction.

*Demands of the input:* nothing beyond a chain complex, *to know that the
operations exist*. To compute them, the coherence data must be made explicit —
which is precisely what (a) does.

**(c) Algebraic models for Eilenberg–MacLane spaces.** `Sq^k` corresponds to a
class `ι_k ∈ H^{n+k}(K(F_2, n); F_2)`, and for `x: X → K(F_2, n)` one has
`Sq^k x = x^*(ι_k)`. Serre (*Cohomologie modulo 2 des complexes
d'Eilenberg–MacLane*, Comment. Math. Helv. 27 (1953)) computed

```
H^*(K(F_2, n); F_2) = F_2[ Sq^I ι_n : I admissible, excess(I) < n ],
```

which makes the operations computable *in principle* from an algebraic model of
the Eilenberg–MacLane space.

*Demands of the input:* an algebraic model of an infinite object — a simplicial
or free resolution model of `K(F_2, n)` with its `A`-action — plus a
cochain-level representative of the classifying map `X → K(F_2, n)`. The second
item is, in practice, the same information as (a). Hatcher's construction in §4.L
(Steenrod Squares and Powers) is the readable version of this route: build the
operations out of maps between products of Eilenberg–MacLane spaces.

**(d) May–Steenrod chains at odd `p`.** At `p = 2` the cup-`i` products suffice.
At odd `p` the operations are built from the homology of symmetric groups, and the
computable version is a family of **multioperations** on the surjection operad:
Kaufmann and Medina-Mardones, *Cochain level May–Steenrod operations*, Forum Math.
33 (2021) 1507–1526 (arXiv:2010.02571). For each `(p, k, n)` one needs a single
chain-level object living on the standard `N`-simplex with `N = n + 2k(p−1)`,
against which one evaluates `P^k`.

*Demands of the input:* strictly more than (a) — a `p`-fold product up to
coherent homotopy, i.e. a whole operadic structure, not one binary product. This
is also where normalisation constants enter. The collaborator's kernel pins a
Koszul sign `ε = (−1)^{n·p(p−1)/2}`, so `ε = (−1)^n` at `p = 3, 7, 11` and
`ε = 1` at `p = 5`; it pins the chain's normalising coefficient, whose signs run
`+1, −1, −1, +1` for `n = 2, 3, 4, 5` at `p = 3`; and it states that the sign was
**fixed by suspension tests, not guessed** (`docs/STEENROD.md`, "How the sign was
decided"). Note the consequence: the *cohomology operation* is canonical, but the
*chain-level representative* is not, and its normalisation is a convention that
has to be recorded.

**(e) The Serre spectral sequence.** For a fibration `F → E → B` with computable
`E_2` page, Steenrod operations on `E` can be transported by transgression and by
the `A`-module structure on the spectral sequence.

*Demands of the input:* a fibration with known base and fibre, and enough of the
differential pattern to compute `E_∞`. This is **strictly more** than `H^*(E)`
— the spectral sequence is a machine for computing the operations, not a
consequence of them. Useful when the space is built as a fibration (loop spaces,
classifying spaces, Postnikov stages); useless as a way to recover operations from
a table.

### 5.4 The practical shape of a computation

For a finite simplicial complex, the collaborator's pipeline is the clean
reference: build the cochain complex; compute `H^*(−; F_p)` with a canonical basis
and store cocycle representatives; compute the Alexander–Whitney products
(`structure_constants`); compute `Sq^k` by the cup-`i` formula over `F_2`;
compute `β` by integer lift (`β[A] = (δA)/p` reduced mod `p` — the integral
Bockstein of `0 → Z/p → Z/p^2 → Z/p → 0`); compute `P^k` by May–Steenrod chains;
express every image in the stored basis. Each Steenrod record **binds by SHA-256
to the ring record whose basis it uses**, and the basis is named by labels and
cocycle representatives.

That binding is the answer to the database question, in one line: *the operation
is an invariant; the record is a matrix; a matrix without the basis and the model
it came from is not checkable.*

---

## 6. What this implies for a database

### 6.1 The table that is the point

| To know this | You must have stored this | The v0.1 schema today | What the schema cannot tell you |
|---|---|---|---|
| `b_n`, `H_n` torsion, `H_*` over `F_p` | a chain complex: finite free groups per degree, integer `∂` matrices, `∂∂ = 0` | `groups` (rank per degree) + `group_torsion` (orders) + `coverage` (window/vanishing) + `computations` (which run produced it) | nothing, for finite-type spaces — this is complete at the level of isomorphism type |
| `H^n` groups | the same chain complex | `groups` rows with `variant = 'cohomology'` | nothing, given the UCT; redundant but deliberately explicit |
| the cup-product ring | the chain complex **plus** a diagonal, i.e. a model with a face structure or an explicit `Δ` | `rings.algebra` (JSON basis/generators/products/relations) + `multiplication_complete` + `omitted_products` | whether the JSON's basis is *the* basis (nothing versions it), and which model produced it |
| `Sq^k`, `β`, `P^k` as matrices | all of the above, **plus** a cup-`i` / May–Steenrod construction, **plus** a named homogeneous basis with cocycle representatives | `coverage.aspect = 'steenrod_module'` can *claim* coverage, but no table stores the module | everything: there is nowhere to put the action |
| the `A`-module as an abstract object | the same, up to a chosen basis | GLOSSARY defines a *Steenrod module* with a versioned basis and an action convention | no schema object corresponds to it yet |
| `Ext_A(F_p, H^*(X))` | the complete unstable action; a finite sample is not enough | nothing | everything |
| anything for an arbitrary space | a *model*, not a homotopy type | `spaces` is deliberately the homotopy type; models live in the artifact layer | a matrix without its model is unverifiable |

Three consequences deserve to be spelled out.

**The schema's unit is right, and it is also the problem.** ADR 0008 makes a row
of `spaces` a homotopy type, because every invariant stored is homotopy
invariant. That is correct mathematics. But every *computed instance* of a
Steenrod operation is a matrix that depends on (i) a model, (ii) a cochain-level
formula, and (iii) a basis. The invariant lives at the top of the ladder; the
evidence lives at the bottom. The resolution the repository already has the
vocabulary for is that models and derived artifacts are separate immutable,
versioned objects (`Model artifact`, `Derived artifact`, `Computation run` in the
GLOSSARY), and a `steenrod_module` record must reference one of those plus a basis
identity — not merely sit beside a `space_id`.

**`coverage` currently promises a table that does not exist.** `coverage.aspect`
admits `'steenrod_module'`, with no `CHECK` preventing a claim of
`kind = 'complete'` for an aspect that has no storage. That is a real hazard: a
`complete` claim is exactly the kind of assertion that, in the GLOSSARY's words,
"permits omitted external-format actions to mean zero". Until #34 lands, a
`coverage` row with `aspect = 'steenrod_module'` should be treated as an unbacked
claim.

**The GLOSSARY's Steenrod module is mod 2 only; the mathematics is not.** The
definition says "a graded mod-2 cohomology module", but `β` and `P^k` live at odd
`p`, the collaborator ships all five of `p = 2, 3, 5, 7, 11`, and `theories`
already admits `HF_p` for any `p` as a row insert. Either the definition should
be widened to "graded `F_p` cohomology module with `p` explicit", or the odd-prime
records need a differently named concept. This note does not edit the GLOSSARY;
it records the discrepancy.

### 6.2 Computable, stored, assumed — the same content, sorted

| | Homology | Cohomology ring | Steenrod module |
|---|---|---|---|
| **computable from a finite presentation?** | yes, always (Smith normal form) | yes, given a model with faces | yes, given a model **and** a fixed cup-`i`/May–Steenrod construction |
| **canonical?** | yes, up to unique isomorphism | yes as a graded ring; **no** as a table | yes as a linear map on each `H^n`; **no** as a matrix |
| **stored in v0.1?** | yes, completely | yes, in JSON, without basis identity | no |
| **assumed / imported?** | one thing only: that the model really presents the named type (a *Model assertion*, per the GLOSSARY) | completeness of the multiplication | the whole action, plus the normalisation conventions (`p = 2` cup-`i` formula, odd-`p` Koszul sign, integral-lift normalisation of `β`) |
| **verifiable by a check?** | Euler characteristic, UCT cross-check against cohomology, rank against Betti numbers | unit law, graded commutativity, Adem-consistency of anything derived | Adem, Cartan, `Sq^n x = x²`, `ββ = 0`, `rank β = #{v_p(d) = 1}`, Wu/Stiefel–Whitney identities |

The last row is the one that matters for an evidence-bearing database. A stored
homology group is checkable only against another computation of the same group
(Euler characteristic is a weak but real guard). A stored Steenrod module is
checkable against *structural identities* — Adem, Cartan, the Wu formula — which
is much stronger evidence, and is why a Steenrod record can carry a per-record
`checks` block that a homology row cannot. The collaborator's release reports 2091
`pass`, 0 `fail`, 4047 `not_applicable` over 990 records, and states plainly that
`not_applicable` is not `pass` and that `pass` does not mean "could have failed"
(`docs/STEENROD.md`, "What a pass means"). That is the standard this project
should hold on import.

---

## 7. Honest limits

**Where computation stops being possible.**

- **Undecidability, not difficulty.** Homotopy type, simple connectivity, and
  homotopy equivalence of finite complexes are undecidable (§1.3). Any schema
  whose subject is a homotopy type is therefore a schema of *recorded* facts, not
  of decided ones. This is a feature, not a defect, but it must be stated.
- **Not of finite type.** Infinite rank cannot be stored in `rank INTEGER`. Nor
  can an infinite torsion list. Spaces like `⋁_∞ S^1` (`H_1 = ⊕_∞ Z`) are outside
  the schema's expressive range, not merely outside its computation budget.
- **Finite type, infinite dimension.** `CP^∞`, `RP^∞`, `K(Z, n)`. Each degree is
  finite; the sequence is not. Only windows and periodicity claims are honest.
  `coverage.kind = 'window' | 'vanishes_above' | 'periodic'` already covers this
  for groups; there is no analogous mechanism yet for Steenrod modules, whose
  windows would need to be specified in `(n, k)` pairs, not just `n`.
  None of this makes such spaces *uncomputable*: the effective-homology
  programme (Sergeraert and collaborators; the Kenzo system) computes
  `H_*(K(π, n))` from simplicial algebraic models carrying explicit
  contractions. What it does not produce is a finite chain complex, so the
  computation can be run but the *result* still has to be stored as a window.

**Where computation works but costs too much.**

Smith normal form is polynomial-time in the input encoding (Kannan and Bachem,
*Polynomial algorithms for computing the Smith and Hermite normal forms of an
integer matrix*, SIAM J. Comput. 8 (1979)), but the constants are dominated by
coefficient growth in the intermediate matrices. The collaborator's measurements
are the most useful public evidence of where that bites, and they are worth
recording because they are about *their* hardware and *their* sizes, not a
theorem:

- Integral SNF of `RP^5`'s third boundary matrix (2277 × 1174) did not finish in
  four minutes; the same space over `GF(2)` takes 6.8 s. Their integral path
  therefore delegates to Polymake, and they say explicitly that agreement with
  Polymake is "definitional, not evidence" (`README`, "What is *not*
  independent").
- Over `Z`, `HMT_32` takes 1039 s for the cohomology ring against 6.9 s over
  `GF(7)` — a factor of 150, entirely from canonical bases via SNF.
- `AG_5_3` exceeded one hour over `GF(2)` at 22 GB resident, with a 147015 × 29647
  dense boundary matrix: a memory wall, not an algorithmic one.
- Six spaces are marked `heavy` and have **no** ring record at all, hence no
  Steenrod record, only `not computed` stubs.

Two lessons. First, the cost of a ring is driven by the *size of the cohomology*,
not the size of the complex: `Hom_C6_compl_K5_small` has 5418 faces, integral
homology in 0.01 s, and 60 cohomology classes, giving 3600 cup products. Second,
the cost of a Steenrod module is driven by the ring's basis size squared (the
matrices are dense in general), so a basis that is convenient for the ring may be
catastrophic for the operations.

**Where the literature is the only source.**

- **Steenrod module structure of spectra**, including `tmf` and the 49 spectra of
  the cw49 corpus: these are infinite modules over the Steenrod algebra,
  imported from an external computation, with no finite presentation at all. The
  project's own interoperability note already treats them as profile modules
  admitted as records rather than as finite assertions.
- **Unstable Steenrod modules of spaces with no small model.** If no ring record
  exists, no basis exists, so no matrix can be expressed. This is not a gap to be
  filled by cleverness; it is a definitional dead end.
- **Operations in generalised cohomology theories.** `theories.kind =
  'generalised'` admits `KU` and others; power operations in those theories
  (Adams operations, etc.) are a different and less standardised subject. Nothing
  in this note transfers to them.
- **Odd-primary operations beyond `p = 11`.** More a data-coverage statement than
  a mathematical one, but worth saying: the shipped corpus has `β` for
  `p = 3, 5, 7, 11` and `P^1` nonzero on exactly two spaces. Anyone reading a
  `complete` claim should know what it is complete *over*.

**What the database must never claim.** Given the above:

1. Never infer a cup product from a group.
2. Never infer a Steenrod operation from a ring.
3. Never infer zero from an absent row — in either direction: absence of a
   torsion row is not "torsion-free", and absence of a `Sq` entry is not
   "`Sq = 0`" *unless* a `coverage` row claims the module is complete through
   that degree. Absence is only zero when the claim says so; the three states in
   the collaborator's records exist so the claim can be checked at import.
4. Never present a Steenrod matrix without the basis, the model, and the
   construction that produced it.
5. Never present `not_applicable` as `pass`.

---

## 8. A checklist for anyone importing Steenrod data

Ask these of any proposed `steenrod_module` record. Each one corresponds to a
specific mathematical requirement above, and a "no" means the record cannot be
checked.

1. Which spatial model, and is it pinned by content hash? (Needed: a chain
   complex. §2.)
2. Which cohomology basis, by label *and* by cocycle representative, and is the
   basis versioned? (Needed: a basis to write a matrix in. §5.3.)
3. Which prime `p`, and is `p` a parameter of the theory row? (§5.1.)
4. Which convention: cup-`i` formula at `p = 2`, May–Steenrod chains at odd `p`,
   Koszul sign, `β` normalisation? (All are conventions, not theorems. §5.3(d).)
5. Is the slot set explicitly enumerated, with `computed` / `zero_by_degree` /
   `not computed` distinguished per `(op, k, n)`? (§5.1.)
6. Does the completeness claim cover the whole basis, or a stated window in
   `(n, k)`? (§7.)
7. Which checks passed, and were any `not_applicable` reported as `pass`? (§6.2.)
8. Does the record bind to the ring record it uses, by hash? (So that a change to
   the basis invalidates it rather than silently reinterpreting it. §5.4.)

---

## 9. Sources, with the locators this note actually used

Primary, chapter-level:

- **Hatcher, *Algebraic Topology* (CUP 2002; free at
  `pi.math.cornell.edu/~hatcher/AT/ATpage.html`).** §2.1 for chain complexes and
  `∂∂ = 0`; §3.1 for Ext and the universal coefficient sequence (Theorem 3.2);
  §3.2 for the cup product and the Alexander–Whitney formula, and for the ring
  computations for `RP^n` and `CP^n`; §3.B for acyclic models and the
  Eilenberg–Zilber theorem; **§4.L "Steenrod Squares and Powers" (pp. 487 ff.)**
  for the Eilenberg–MacLane construction of the operations.
- **Steenrod–Epstein, *Cohomology Operations*, Annals of Mathematics Studies 50
  (1962).** Ch. I (axioms for `𝒜(2)`), Ch. III (axioms at odd `p`), Ch. II
  (construction of the reduced powers), Ch. VIII (Adem relations, existence and
  uniqueness; pp. 123–124 for the extension from finite regular cell complexes to
  singular and Čech theory, which is what licenses computing on a small model —
  Mosher–Tangora Ch. 2 relies on exactly this).
- **Mosher–Tangora, *Cohomology Operations and Applications in Homotopy Theory*
  (1968).** Ch. 1 (cohomology operations as natural transformations); **Ch. 2,
  pp. 12–21** (the acyclic carrier theorem, the explicit construction of the
  cup-`i` products, the squaring operations, compatibility with coboundary and
  suspension); Ch. 3 (Cartan formula, Adem relations); Ch. 6 (the Steenrod
  algebra).
- **Steenrod, *Products of cocycles and extensions of mappings*, Ann. of Math. 48
  (1947) 290–320.** The original cup-`i` construction.
- **Serre, *Cohomologie modulo 2 des complexes d'Eilenberg–MacLane*, Comment.
  Math. Helv. 27 (1953).** The `A`-module structure of `H^*(K(F_2, n); F_2)`.
- **Adem (1952)** for the relations; **Wu (1952)** for the Wu formula used in the
  Stiefel–Whitney checks.

Computational, giving algorithms and measurements:

- **Medina-Mardones, *New formulas for cup-i products and fast computation of
  Steenrod squares*, arXiv:2105.08025 (Comput. Geom. 2022).** Definition 7 is the
  formula used by the collaborator's kernel.
- **Kaufmann and Medina-Mardones, *Cochain level May–Steenrod operations*, Forum
  Math. 33 (2021) 1507–1526, arXiv:2010.02571.** The odd-primary chain-level
  construction.
- **González-Díaz and Real**, *A combinatorial method for computing Steenrod
  squares*, J. Pure Appl. Algebra 139 (1999) 89–108; *Computation of cohomology
  operations on finite simplicial complexes*, Homology Homotopy Appl. 5 (2003).
- **Laplante-Anfossi and Williams, *From higher Bruhat orders to Steenrod cup-i
  coproducts*, FPSAC 2024.** Source for the `ΣCP^2` versus `S^3 ∨ S^5` example as
  the standard illustration.
- **Kannan and Bachem**, SIAM J. Comput. 8 (1979), for polynomial-time Smith and
  Hermite normal forms.
- **wgabrielong/cohomology-tables**, read 2026-11-23. `docs/STEENROD.md` is the
  authoritative description of its records (conventions and signs, the three
  states, the eleven `p = 2` and five odd-`p` checks, the forgery analysis, the
  statement that `P^k` rests on suspension tests because there is no second route
  at odd `p`). The `README` supplies the cost measurements quoted in §7. Its
  204-space catalogue, 990 computed Steenrod records, 3792 JSON records, and
  per-record SHA-256 binding to the ring record that names the basis are the
  concrete form of everything §5–§6 argues for.

Secondary, textbook:

- **Rotman, *An Introduction to the Theory of Groups*, 4th ed., Ch. 12 ("The Word
  Problem")** for undecidability of the word problem, cited in §1.3.

Claims I checked against a source rather than asserting from memory: the section
and chapter numbering for Hatcher §4.L, the Mosher–Tangora chapter contents, the
Steenrod–Epstein chapter list and its pp. 123–124, the arXiv identifiers and
journal data for Medina-Mardones and for Kaufmann–Medina-Mardones, the existence
of the González-Díaz–Real papers, and Rotman Ch. 12. The Klein bottle and
two-vertex-circle matrix computations in §2.2 were worked out here and should be
re-checked by anyone relying on them.

Claims marked uncertain in the text, deliberately not given a locator: the exact
bibliographic form of the effective-homology literature (Sergeraert's programme,
implemented in Kenzo), which is named without a citation because I did not verify
a precise entry; and the statement that homotopy equivalence of finite complexes
is undecidable, which is standard but which I state as a consequence of the
simple-connectivity case rather than citing a specific theorem.

---

## 10. The answer, restated

For homology you need a **finite free chain complex with explicit integer
boundaries**: finitely many generators per degree, the matrices, and `∂∂ = 0`.
That is the whole input, and the output — rank plus torsion orders per degree — is
the whole invariant. The schema stores it correctly and completely.

For cohomology you need the same chain complex, dualised. Nothing extra. The
answer is determined by the universal coefficient theorem, with a non-canonical
splitting that the groups themselves do not notice.

For cup products you need the chain complex **plus a diagonal on cochains**. The
product is still an invariant of the space, but it is not visible in the groups
(`S^2 × S^2` and `S^2 ∨ S^2 ∨ S^4`), and it cannot be computed without choosing a
model and a diagonal.

For Steenrod operations you need the chain complex, the diagonal, **and the
coherent homotopies that make the diagonal symmetric up to all higher coherence**
— the cup-`i` products, or at odd `p` the May–Steenrod multioperations. Then you
need a named homogeneous basis with cocycle representatives, because the answer is
a matrix. The ring does not determine it (`ΣCP^2` versus `S^3 ∨ S^5`), the model
does determine it, and the matrix is not the invariant — the linear map is.

**What a Steenrod operation needs that a homology group does not: a cochain-level
model carrying a coherent diagonal — an explicit choice of chain complex, of
cup-`i` (or May–Steenrod) construction, and of cohomology basis — where a homology
group needs only the chain complex and is indifferent to every choice made along
the way.**
