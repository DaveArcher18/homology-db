# What Gabriel Ong's `cohomology-tables` actually produces

Date: 2026-11-23
Status: source inspection; not a schema decision, corpus admission, or review.
Answers the inspection half of ticket #34 (`Decide how Steenrod operations are
stored`). It records what the upstream repository emits so the schema can receive
it without inventing values.

Upstream: <https://github.com/wgabrielong/cohomology-tables>, default branch
`main`, commit `4b3f8074ea03681627e048f43a5bcd3f6478ba51` at inspection. The
published records name the code commit that produced them,
`b82b470c67563b477045e856dbf5d0ca4d91a9bb`; the two differ by design (see
[Provenance](#6-provenance)).

Method: GitHub API for the tree and raw file URLs for the documents and records
below. Nothing was cloned, and no file in this repository was changed except
this note. File and record counts come from the tree; catalogue and slot tallies
are marked as upstream prose. Where a claim is read from a record I opened, the
record is named. `cache/` (the canonical facet cache) is gitignored and absent
from the tree, so nothing here was regenerated.

## Result in brief

**Output format, in one sentence.** One JSON object per `(space, prime)`,
`records/<stem>.F<p>.steenrod.json`, containing a three-state ledger of every
operation slot `(op, k, source degree)` whose image degree is at most
`dim K`, and, for each computed slot, the coordinate vector of the image of each
basis class in the canonical cohomology basis named by the sibling ring record.

**What it gives us that the prior interoperability note did not.** The
2026-08-05 note planned a mod-2 module storing generator squares `Sq^(2^k)` only,
because that is what Bruner, sseq and SSeqCpp require. Gabriel stores the full
matrix of every `Sq^k` (`k ≥ 1`) on every canonical basis class, over five
prime fields, and the full matrix of `β` and every `P^k` at odd primes. He also
stores the zero images; omission never means zero within the computed range.

**Single biggest mismatch with `schema/v0.1.sql`.** The schema has **no
addressable cohomology basis**. `groups` stores only a rank; the basis lives
inside the opaque `rings.algebra` JSON. Every Steenrod value is a coordinate
vector in that basis, so there is no class row for an action to reference and no
versioned basis for the matrix to be bound to. A Steenrod table cannot be added
without first promoting the basis to rows (or accepting a JSON-blob module with
no relational addressability).

A close second, which changes the meaning of a row rather than its key: the
glossary's **action slot** is defined for "one generator operation `Sq^(2^k)`"
(`GLOSSARY.md`, lines 19–21), while every slot in Gabriel's ledger is an
ordinary `Sq^k` for `k ≥ 1`. His ledger is finer than the glossary's unit, not
coarser; storing it needs no Adem reconstruction, but the vocabulary has to
stop saying `Sq^(2^k)`.

---

## 1. Repository structure

Observed from the tree. Blob sizes are from the API; `records/` is about 54.5 MB
in 3,793 files.

| path | kind | purpose |
|---|---|---|
| `src/` | Julia package | The main package: catalogue, simplicial chain/cochain complexes, canonical bases, cup product tables, homology, reports, JSON record writer. Loads OSCAR. |
| `FpKernel/` | Julia package | Independent Steenrod kernel. Loads only `SHA`, `JSON3`, `Test`; never OSCAR. Reads and re-checks the ring records, then computes `Sq`, `β`, `P^k`, Wu and Stiefel–Whitney classes. |
| `records/` | generated data | 1,386 ring records, 1,386 homology records, 1,020 Steenrod records, one `MANIFEST.tsv` (3,793 files). CC0-1.0. |
| `scripts/` | drivers | `run_tables.jl`, `export_records.jl`, `export_homology.jl`, `export_steenrod.jl`, `steenrod_manifest.jl`, `verify_homology.jl`, source fetchers, facet freezer. |
| `docs/` | prose specs | `STEENROD.md` (the authoritative 61 KB Steenrod record specification), `CANONICALIZATION.md`, `PROVENANCE.md`. |
| `data/steenrod_chains/` | reference data | ComCH's May–Steenrod chain tables, used only by tests and by `terms_sha256` comparisons. CC0-1.0. |
| `oracle/` | Python | Independent standard-library implementation of every `Sq` entry at `p = 2`, plus tests. |
| `test/`, `FpKernel/test/` | tests | Main suite and the FpKernel suite, including the release test that regenerates every record. |
| `catalogue` | code | `src/spaces.jl`: 204 named entries, 198 computable, 6 marked `heavy`. Each is one simplicial model. |

The records are the product. The code is not an installable service: there is no
API endpoint, database, or schema definition in the repository beyond the record
JSON itself. `docs/STEENROD.md` is the schema document; there is no `.json`
schema file, no JSON Schema, and no `.sql`.

Three record families, distinguished only by filename:

```
<slug>_<digest>.F<p>.json              ring + cup products
<slug>_<digest>.homology.<coeff>.json  homology
<slug>_<digest>.F<p>.steenrod.json     Steenrod operations
```

Observed in `FpKernel/src/records.jl`: the digest is
`first(bytes2hex(SHA.sha256(name)), 8)` over the **space name**, not the
triangulation. `RP^4` hashes to `8ddd5cde` and the file is
`RP_4_8ddd5cde.F2.steenrod.json`. The triangulation is bound separately by
`complex.facets_sha256`. So the filename identifies a catalogue entry, not a
model; two models of the same named space would share a stem.

## 2. Input

**The mathematical input is a finite simplicial complex, given as maximal
faces.** Not a CW structure, not a cochain complex, not a triangulation file
format. The README's "Using your own simplicial complex" is explicit:

> Anything that produces an OSCAR `SimplicialComplex` works. Give the **maximal
> faces** — subfaces are implied.
>
> ```julia
> K = simplicial_complex([[1,2,3], [2,3,4], [1,3,4], [1,2,4]])   # ∂Δ³ ≅ S²
> ```
>
> `relabel_facets` renumbers vertices to `1:n` order-preservingly. Worth using:
> the Alexander–Whitney cup product is defined relative to a total order on the
> vertices, and OSCAR wants `1:n`.

The Steenrod kernel's own API takes a `SimplicialComplex` over **canonical
0-based vertex labels**, plus a **stored cohomology basis**:

> * `sq(S, k, (n, i))`, `sq_matrix(S, k, n)`: Sq^k of stored classes in stored
>   coordinates (`S` over F_2), the matrix of size
>   `(n_classes(S, n + k), n_classes(S, n))`
> * `bockstein(S, (n, i))`, `bockstein_matrix(S, n)`: β in stored coordinates,
>   for every p (2 included)
> * `power(S, k, (n, i); koszul)`, `power_matrix(S, k, n; koszul)`: P^k (odd p)

`S` there is `StoredCohomology`: representatives, labels, and the echelon
coboundary basis. A caller who already has one can compute operations directly.
But **the released record format cannot be produced from an arbitrary complex in
one step**: `FpKernel.steenrod_record` accepts only a `GateResult`, and the gate
reads a ring record from disk:

```julia
passed(g) && !isnothing(g.record) && !isnothing(g.cohomology) ||
  throw(ArgumentError("the gate did not pass ... no Steenrod record is built " *
                      "from a basis the gate has not verified"))
```

and then demands the sibling integral homology record before building anything:

> the homology record first: without it no record is built, so nothing is
> computed for nothing

So the practical input to *his artefact* is a **ring record plus homology record
plus the canonical facet cache**, or a run of the main package
`simplicial_cohomology_ring(name, K, R)` followed by the exporter. The ring
record, in turn, contains the chosen homogeneous basis and one cocycle
representative per class. The complex itself is not in the record: it is named
by a rebuild recipe (`source.invocation`, `source.kind`, `source.url` where
applicable) and a SHA-256 over the canonical facets, and `export_steenrod.jl`
reads the facet cache `cache/canonical/`.

For our purposes:

- **Observed:** the operations are matrices in a *chosen basis with cocycle
  representatives*, not functions of the complex alone. The basis is canonical
  for his pipeline (Smith normal form), but it is a choice.
- **Observed:** the input complex is not distributed. `docs/PROVENANCE.md`:
  "This repository **redistributes no simplicial complexes**." A Steenrod record
  carries `complex.facets_sha256`, `f_vector`, `n_vertices`, `n_facets`,
  `dimension` and `canonicalization`, never a facet list.
- **Inferred:** a consumer cannot recompute a record from the repository alone
  without re-fetching or rebuilding the input; the record is a result, not a
  self-contained computation.

## 3. Output format

### 3.1 Top-level keys of a computed record

From `docs/STEENROD.md` "The record", confirmed against
`records/RP_4_8ddd5cde.F2.steenrod.json` and
`records/CP_3_13288718.F3.steenrod.json`.

| key | observed content |
|---|---|
| `schema` | literal `"cohomology-tables/steenrod-record/1"` |
| `space` | catalogue display name, e.g. `"RP^4"`, `"L(3,1)"` |
| `topological_type` | human description, e.g. `"real projective 4-space"` |
| `coefficients` | `"F_2"`, `"F_3"`, `"F_5"`, `"F_7"`, `"F_11"` |
| `ring_record` | `{"file": "<stem>.F<p>.json", "sha256": "<64 hex>"}`; binds the basis |
| `homology_record` | `{"file": "<stem>.homology.Z.json", "sha256": "<64 hex>"}` |
| `complex` | six keys copied from the ring record: `canonicalization`, `dimension`, `f_vector`, `facets_sha256`, `n_facets`, `n_vertices` |
| `vertex_order_convention` | fixed text: Alexander–Whitney with respect to ascending canonical 0-based labels |
| `status` | `"computed"` or `"partially computed"` |
| `slots` | ledger, one entry per `(op, k, source degree)` with image degree `≤ dim K` |
| `operations` | one entry per source class in every computed slot |
| `zero_by_degree` | list of `{"rule", "statement"}` rules that apply |
| `manifold` | **p = 2 only**: `{"closed": bool, "criterion": text, "failed"?: text}` |
| `wu`, `stiefel_whitney` | p = 2 closed manifold: list of `{"degree", "coefficients"}` for degrees `0..D`; otherwise the string `"not_applicable"` |
| `method` | formulas as prose, references, chain metadata, what the checks read |
| `checks` | check name → `"pass"` / `"fail"` / `"not_applicable"` |
| `provenance` | code and run identity (see §6) |
| `cost` | `{"wall_ms": <integer>}` |

At odd `p` the `manifold` key is absent entirely; `wu` and
`stiefel_whitney` are present but `"not_applicable"`.

### 3.2 `slots`: the ledger

Exact entry shape:

```json
{"op": "Sq" | "beta" | "P", "k": <int> | null, "degree": <int>,
 "image_degree": <int>, "status": "computed" | "zero_by_degree" | "not computed",
 "reason": "<text, present iff status != computed>"}
```

The enumeration is fixed in `FpKernel/src/steenrod_record.jl`:

```julia
function _steenrod_slots(D::Int, p::Int)
  if p == 2
    for k in 1:D, n in 0:(D - k)
      push!(slots, (op = "Sq", k = k, n = n, m = n + k, zero = k > n))
    end
  else
    for n in 0:(D - 1)
      push!(slots, (op = "beta", k = nothing, n = n, m = n + 1, zero = false))
    end
    k = 1
    while 2k * (p - 1) <= D
      for n in 0:(D - 2k * (p - 1))
        push!(slots, (op = "P", k = k, n = n, m = n + 2k * (p - 1), zero = 2k > n))
      end
      k += 1
    end
  end
  return slots
end
```

Consequences, all observed or directly implied by that code:

- `Sq^0` and `P^0` are never listed; the identity is implicit.
- At `p = 2` there is no `beta` slot; `β = Sq^1` there, and a check compares them.
- At odd `p`, a `beta` slot exists for every source degree `0..D-1` and is
  always `computed` (possibly on a zero group).
- A slot is `zero_by_degree` exactly by instability: `k > n` for `Sq`, `2k > n`
  for `P`. Its `reason` is one of the two fixed strings.
- Slots with a zero source or target group are `computed`, not omitted.
- Order is `(k, n)` at `p = 2`; `beta` by `n`, then `P` by `(k, n)` at odd `p`.

### 3.3 `operations`: the coordinates

Exact entry shape:

```json
{"op": "Sq" | "beta" | "P", "k": <int> | null,
 "a": {"degree": <int>, "index": <int, 1-based>, "label": "<stored label>"},
 "image_degree": <int>,
 "coefficients": ["<residue>", ...]}
```

> `coefficients` are the coordinates of `Op(x_i)` in the stored basis of `H^m`.
> They are residue strings `"0"` … `"p−1"`, one per class of `H^m`, in the
> stored order. They are `[]` when `H^m = 0`.

So there are two different "zeros" in the artefact, and they are not the same
encoding:

| encoding | meaning |
|---|---|
| `coefficients: []` | the target group `H^m` is zero; there is no basis to write in |
| `coefficients: ["0", "0", ...]` | the target group is nonzero and the image is the zero element (a proven zero) |
| no `operations` entry at all | the slot is `zero_by_degree`, or the source group is zero (so there is no class to act on) |

`a.index` counts from 1 within the degree and is exactly the ring record's
`cohomology[m].basis_labels` order. `a.label` repeats the label. There is no
`n_classes` or target-rank field; the length of `coefficients` is the target
dimension, and `[]` has to be read as zero-dimensional, not unknown.

Matrices are not emitted as matrices. A consumer reconstructs the matrix of one
slot by grouping entries on `(op, k, image_degree)` and ordering by `a.index`;
the columns are the source classes, the rows the target basis classes.

### 3.4 A real checked-in example

`records/RP_4_8ddd5cde.F2.steenrod.json` (verbatim, reduced to the fields that
matter). `D = 4`; `H^0..H^4` are each `F_2` with one class, labelled `1`, `x1`,
`x2`, `x3`, `x4`.

```json
"status": "computed",
"slots": [
  {"degree": 0, "image_degree": 1, "k": 1, "op": "Sq",
   "reason": "instability: Sq^k x = 0 for k > |x|", "status": "zero_by_degree"},
  {"degree": 1, "image_degree": 2, "k": 1, "op": "Sq", "status": "computed"},
  {"degree": 2, "image_degree": 3, "k": 1, "op": "Sq", "status": "computed"},
  {"degree": 3, "image_degree": 4, "k": 1, "op": "Sq", "status": "computed"},
  {"degree": 0, "image_degree": 2, "k": 2, "op": "Sq",
   "reason": "instability: Sq^k x = 0 for k > |x|", "status": "zero_by_degree"},
  {"degree": 1, "image_degree": 3, "k": 2, "op": "Sq",
   "reason": "instability: Sq^k x = 0 for k > |x|", "status": "zero_by_degree"},
  {"degree": 2, "image_degree": 4, "k": 2, "op": "Sq", "status": "computed"},
  {"degree": 0, "image_degree": 3, "k": 3, "op": "Sq",
   "reason": "instability: Sq^k x = 0 for k > |x|", "status": "zero_by_degree"},
  {"degree": 1, "image_degree": 4, "k": 3, "op": "Sq",
   "reason": "instability: Sq^k x = 0 for k > |x|", "status": "zero_by_degree"},
  {"degree": 0, "image_degree": 4, "k": 4, "op": "Sq",
   "reason": "instability: Sq^k x = 0 for k > |x|", "status": "zero_by_degree"}
],
"operations": [
  {"a": {"degree": 1, "index": 1, "label": "x1"}, "coefficients": ["1"],
   "image_degree": 2, "k": 1, "op": "Sq"},
  {"a": {"degree": 2, "index": 1, "label": "x2"}, "coefficients": ["0"],
   "image_degree": 3, "k": 1, "op": "Sq"},
  {"a": {"degree": 3, "index": 1, "label": "x3"}, "coefficients": ["1"],
   "image_degree": 4, "k": 1, "op": "Sq"},
  {"a": {"degree": 2, "index": 1, "label": "x2"}, "coefficients": ["1"],
   "image_degree": 4, "k": 2, "op": "Sq"}
],
"zero_by_degree": [
  {"rule": "instability", "statement": "Sq^k x = 0 for k > |x|"},
  {"rule": "dimension",
   "statement": "an operation whose image degree exceeds the dimension D = 4 is zero; such operations are not listed in slots"}
]
```

That is `Sq^1 x1 = x2`, `Sq^1 x2 = 0`, `Sq^1 x3 = x4`, `Sq^2 x2 = x4`. Note
`Sq^1 x2` is a **stored** zero on a nonzero target group, not an omission.

An odd-prime example, `records/L_3_1_70992b5f.F3.steenrod.json`, `D = 3`,
`H^0..H^3` each `F_3`:

```json
"slots": [
  {"degree": 0, "image_degree": 1, "k": null, "op": "beta", "status": "computed"},
  {"degree": 1, "image_degree": 2, "k": null, "op": "beta", "status": "computed"},
  {"degree": 2, "image_degree": 3, "k": null, "op": "beta", "status": "computed"}
],
"operations": [
  {"a": {"degree": 0, "index": 1, "label": "1"},  "coefficients": ["0"],
   "image_degree": 1, "k": null, "op": "beta"},
  {"a": {"degree": 1, "index": 1, "label": "x1"}, "coefficients": ["2"],
   "image_degree": 2, "k": null, "op": "beta"},
  {"a": {"degree": 2, "index": 1, "label": "x2"}, "coefficients": ["0"],
   "image_degree": 3, "k": null, "op": "beta"}
],
"zero_by_degree": [
  {"rule": "dimension", "...": "..."},
  {"rule": "reduced_powers_vanish",
   "statement": "every P^k vanishes on this complex for degree reasons: a nonzero P^k needs 2k <= n and n + 2k(p-1) <= D, hence D >= 2p; here D = 3"}
]
```

`β x1 = 2·x2`. The coefficient is a residue in the stored basis; `2 = −1` here,
so replacing `x2` by `−x2` changes the string. The invariant statement is that
`β : H^1 → H^2` is an isomorphism. This is a concrete reminder that the matrix
is basis-dependent and the basis identity is part of the datum.

### 3.5 Stubs

A heavy space has no ring record, so no basis. Its record has exactly seven
keys:

```json
{"schema": "cohomology-tables/steenrod-record/1",
 "space": "<name>", "coefficients": "F_<p>",
 "status": "not computed",
 "ring_record": null,
 "not_computed_because": "no ring record: the catalogue marks <name> heavy ...",
 "provenance": {...}}
```

There is no `topological_type`, `complex`, `slots`, `operations`, `checks`,
`method` or `cost`. Thirty such stubs exist (six spaces × five primes). The
distinction between "not computed" and "zero" is explicit and load-bearing.

## 4. What is represented

Observed from `docs/STEENROD.md`, `FpKernel/src/steenrod_record.jl`, and the
records named above.

| question | answer |
|---|---|
| **Operations** | p = 2: `Sq^k`, `k ≥ 1` (all k, not only `2^i`); `Sq^0` implicit identity. Odd p: `β` (Bockstein of `0 → Z/p → Z/p² → Z/p → 0`) and `P^k`, `k ≥ 1`; `P^0` implicit identity. No `β` slot at p = 2. |
| **Coefficients** | Prime fields only: `F_2`, `F_3`, `F_5`, `F_7`, `F_11`. No integral, no `Z/p²`, no `GF(p^n)` in the release. |
| **Basis** | The **entire canonical homogeneous basis** of the sibling ring record, every class in every degree, not merely algebra generators. The ring record's `basis_labels` and `cocycle_representatives` define it. |
| **Degrees** | Cohomological, nonnegative, `0 .. D` where `D = dim K`. `H^m = 0` for `m > D`; no stable range, no periodic extension. |
| **Action maps** | Each slot is a linear map `H^n → H^m` stored column by column on the chosen basis: `Sq^k : H^n → H^{n+k}`, `β : H^n → H^{n+1}`, `P^k : H^n → H^{n+2k(p−1)}`. |
| **Composites** | Not stored. Adem relations, Cartan, `Sq^n x = x²`, `P^k x = x^p` are *checked*, not serialised. A consumer that wants `Sq^3` at p = 2 already has it, because all `k` are stored; it does not need Adem. |
| **Extra classes** | At p = 2 on closed `F_2`-homology manifolds: Wu classes `v_k` and Stiefel–Whitney classes `w = Sq(v)`, as coordinate lists by degree. These are characteristic classes, not Steenrod operations; they are shipped in the same file. |

Observed counts in the release, from upstream docs and the tree: 990 computed
records (198 spaces × 5 primes), 30 stubs, 1,020 files, 204 per prime. The
documented slot totals are 451 computed + 826 zero-by-degree at p = 2; at
p = 3, 599 `β` and 6 `P` computed with 36 `P` zero-by-degree; at p = 5, 599
`β` computed and 1 `P` zero-by-degree; at p = 7 and 11, 599 `β` each, all
computed. The documented operation-entry counts are 1,810 / 1,671 / 1,653 /
1,629 / 1,613 for p = 2 / 3 / 5 / 7 / 11. I did not recount all records; these
are upstream tallies, and the records I opened are consistent with them.

**Odd primes and even classes.** `_steenrod_slots` enumerates `P^k` for every
source degree `n`, odd or even. `docs/STEENROD.md` also says, in the sign
discussion, "On even-degree classes ε = 1. Those are the only classes the
catalogue applies `P^k` to." In the records I opened, every nonzero `P` entry
has even source degree (CP^3 at p = 3: `P^1 x2 = x6`), and every odd-degree `P`
slot I saw was `zero_by_degree` by instability (`2k > n`). Whether the "even
only" sentence is a corpus observation or an intended restriction is **not
resolved by the repository**; the code path would compute an odd-degree `P`
where `2k ≤ n` and the target degree fits. This is an open question for
Gabriel, listed in §8.4 and §9.

## 5. Completeness and absence

This is the best-developed part of his format and the part our schema should
copy rather than paraphrase.

**Three states, never zero by default** (`docs/STEENROD.md`):

> * `computed`: its matrix is stored, zero images included;
> * `zero_by_degree`: it vanishes for a stated reason, either instability or an
>   image degree above the dimension;
> * `not computed`: with a reason.

A record's `status` is `computed` when every operation is `computed` or
`zero_by_degree`, `partially computed` when some is `not computed`, and
`not computed` for a stub. In the release every record is complete: 990
`computed`, none `partially computed`, 30 `not computed` stubs, and no operation
is `not computed`.

**The ledger is exhaustive within the dimension.** `slots` contains every
`(op, k, n)` whose image degree `m ≤ D`. Therefore:

- An operation absent from `slots` has `m > D`. The `dimension` rule states it
  is zero, because `H^m = 0` for `m > D`. This is a derived zero, not an
  unknown, and the rule is present on all 990 computed records.
- An operation absent from `operations` is either a `zero_by_degree` slot or a
  computed slot whose source group is zero. It is never an unresolved slot.
- A zero image on a nonzero target group is a stored `"0"` coefficient, not an
  omission.
- A stub is the only `not computed` state, and it has an explicit
  `not_computed_because`.

So, **for a computed record, absence means zero**, but only because (a) the
slot enumeration is deterministic and documented, (b) the dimension rule is
stored in the record, and (c) zero images are stored. It is not the "omitted
means zero" convention of Bruner/sseq/SSeqCpp that the 2026-08-05 note warns
about; the difference is that the ledger and the zero images make the claim
checkable.

**What is missing for a machine contract.** There is no single explicit
`complete` boolean, no `through_degree` field, and no machine-readable statement
of the slot-enumeration rule. A consumer has to know the rules from
`docs/STEENROD.md` or `_steenrod_slots`, then check that `status` is `computed`
and that `slots` matches the rule. The `zero_by_degree` entries are prose
statements with fixed `rule` tokens (`instability`, `dimension`,
`reduced_powers_vanish`), not a scope declaration. `coverage` in our schema
needs exactly that scope, so this is a concrete ask (§8.4).

**What is not claimed.** The checks are consistency checks on the record's own
data (Adem, Cartan, `Sq^1 = β`, ranks against integral torsion, Wu's formula,
etc.), not a completeness proof and not human review. Upstream is explicit:
`checks` are `pass` / `fail` / `not_applicable`, and `not_applicable` means
nothing the check compares could be made to fail, or its precondition does not
hold. A `pass` must not be imported as `human_reviewed`.

## 6. Provenance

Every computed record carries the same shape (`docs/STEENROD.md`, confirmed in
the records):

| key | observed |
|---|---|
| `generator` | `"scripts/export_steenrod.jl"` |
| `fpkernel_version` | `"1.0.0"` (from `FpKernel/Project.toml`) |
| `git_commit` | `"b82b470c67563b477045e856dbf5d0ca4d91a9bb"` |
| `git_dirty` | `false` (whether `FpKernel/` and the exporter differed from that commit) |
| `source_sha256` | SHA-256 over `"<relpath>\t<sha256>\n"` for `FpKernel/Project.toml`, `FpKernel/src/*.jl`, `scripts/export_steenrod.jl` |
| `source_files` | the 16 relpaths covered |
| `julia_version` | `"1.12.7"` |
| `date` | `"2026-11-19"` (UTC) |

The record also binds its inputs:

- `ring_record.sha256`: the bytes of the ring record whose basis the coordinates
  use. `FpKernel` re-hashes the file and refuses a mismatch.
- `homology_record.sha256`: the integral homology record the checks read.
- `complex.facets_sha256`: the canonicalised input complex. With `f_vector`,
  `n_vertices`, `n_facets`, `dimension`, `canonicalization`.
- `cost.wall_ms`: a measurement, not a property; excluded from reproducibility.

The algorithm is recorded as **prose**, not an id: `method.Sq` gives
Medina-Mardones' cup-`i` formula (arXiv:2105.08025, Def. 7); `method.β` the
integral lift; `method.P` the Kaufmann–Medina-Mardones May–Steenrod chain, its
sign, references, and `chains` metadata with `terms_sha256` matched to ComCH
reference tables. A citation can be derived from this, but there is no
`algorithm_id` string and no parameter block.

Reproducibility: a re-run from the same clean commit, Julia, and inputs writes
the same bytes except `provenance.date` and `cost`. The record does not contain
the facet list, so the input is reproduced through the ring record's
`source.invocation` / `source.url` plus the cache, not from the Steenrod file
alone.

Licensing, relevant to import: the package and `FpKernel` are
GPL-3.0-or-later; `records/` and `data/steenrod_chains/` are CC0-1.0;
`oracle/` is GPL-3.0-or-later; the input complexes carry no asserted licence.
The records can be imported; the code should not be vendored without handling
GPL. `CITATION.cff` gives the software citation: Ong, Wern Juin Gabriel,
`cohomology-tables`, version 1.0.0, released 2026-11-19,
`https://github.com/wgabrielong/cohomology-tables`.

## 7. Conventions

Observed from `docs/STEENROD.md` "Conventions and signs" and the records.

- **Unreduced cohomology.** `H^0` has the unit class labelled `"1"`; for a
  connected complex it is one-dimensional. The point record has `H^0 = F_2`,
  basis `["1"]`. Zero groups are present as degree rows with an empty basis
  (`"group": "0"`, `"invariant_factors": []`), not omitted.
- **Grading.** Cohomological, nonnegative integers, `0 .. dim K`. No negative
  or stable grading. The `P^k` chain discussion uses ComCH's homological
  `q = −n`, `s = −k` only internally; the record's `degree` is cohomological.
- **Basis ordering.** Per degree, the ring record's canonical order, numbered
  from 1. Labels are strings such as `"1"`, `"x1"`, `"x2_1"`; the label is
  stable within the record but not across models or bases. Coordinates are in
  that order, one residue per target basis class.
- **Operations are on classes, not cochains.** Each image is checked to be a
  cocycle before coordinates are taken; the output is a matrix on `H^*`. The
  cochain representatives live in the ring record (`cocycle_representatives`),
  not the Steenrod record.
- **Cup product / signs.** Alexander–Whitney with no sign,
  `(α ∪ β)(v_0 … v_{a+b}) = α(v_0 … v_a)·β(v_a … v_{a+b})`, with respect to
  the ascending canonical 0-based vertex order. Coboundary
  `(δα)(σ) = Σ_i (−1)^i α(d_i σ)`.
- **Squares.** `Sq^k x = x ∪_{n−k} x`; `Sq^0 = id`; `Sq^n x = x²` on `|x| = n`;
  `Sq^k x = 0` for `k > |x|` (instability).
- **Bockstein.** Integral lift: read residues as an integer cochain `A`, take
  `δA`, check `p | δA`, reduce `(δA)/p mod p`, no extra sign. The same code
  serves every `p`; at `p = 2` it is compared with `Sq^1`, not stored as `β`.
- **Reduced powers.** `P^k` by the May–Steenrod chain with Koszul sign
  `ε = (−1)^{n·p(p−1)/2}` (so `ε = (−1)^n` at `p = 3, 7, 11`, `ε = 1` at
  `p = 5`); `P^k x = x^p` when `|x| = 2k`; `P^k x = 0` for `2k > |x|`.
  The sign was decided by suspension tests, not guessed. The `p = 5` chain
  identity holds only up to factor order; evaluation is unaffected. No `p = 5`
  chain is evaluated in the release.
- **Basis dependence is real.** Upstream records the HP^2 example: at `p = 3`,
  `P^1 u = c·u²` with `c = 1` in the stored basis; replacing `u` by `−u` gives
  `c = −1 = 2`. The invariant fact is that `P^1 : H^4 → H^8` is an isomorphism.
  The same applies to the `β x1 = 2` example above. Any schema that stores the
  coefficient must also store the basis, or the coefficient is meaningless.
- **No reduced/unreduced ambiguity.** Unreduced throughout; there is no reduced
  variant in the record.

## 8. Comparison with `schema/v0.1.sql`

### 8.1 Fields that map cleanly

| Gabriel | `schema/v0.1.sql` | notes |
|---|---|---|
| `coefficients: "F_p"` | `theories` row `HF_p`, `params = '{"p": p}'`, `kind = 'ordinary'` | A new prime is a row insert, as the schema intends. |
| `space` + `topological_type` | `spaces.id` / `spaces.name` | He has one model per catalogue entry by policy, so the type-level key happens to be usable. `topological_type` is a description, not an id. |
| ring record `cohomology[].group`, `basis_labels` length | `groups.rank` over `HF_p` | Over a field, rank = dimension = number of basis classes. `group: "F_3^22"` with 22 labels maps to rank 22. Zero groups map to rank 0 rows. |
| ring record `structure_constants_complete` | `rings.multiplication_complete` | `true`/`false` is a direct boolean. |
| omitted structure constants | `rings.omitted_products = 'zero'` | Observed: `structure_constants` lists only nonzero products (RP^4: 15 entries for 5 classes, 25 pairs; `rand2_n25`: empty list, `complete: false`). Omitted pairs are zero, so `'zero'` is honest, not `'unknown'`. |
| `status = "computed"` + `zero_by_degree.dimension` | `coverage` row `aspect = 'steenrod_module'`, `kind = 'complete'`, `through_degree = D`, `vanishes_above = D` | Approximate: `through_degree` does not say "all `(op, k, n)` with `m ≤ D`"; see §8.2. |
| `fpkernel_version`, `julia_version`, `git_commit`, `date` | `computations.software_version`, `detail` | Only one software-version slot; the rest would have to go into `detail` or new columns. |
| `CITATION.cff`, repository URL | `citations` | A software citation row. |
| licence | none | No licence field in v0.1; the import note has to live in `citations` or docs. |

One schema detail to settle before a bulk import: the `rings` CHECK reads
`multiplication_complete = 0 OR omitted_products IS NOT NULL`. As written, a
**complete** ring (`1`) must still supply `omitted_products`, and an incomplete
one (`0`) need not. That looks inverted relative to the table's comment. It does
not block the Steenrod import, but the loader will hit it on Gabriel's 1,355
complete ring records; confirm whether the constraint or the intent is wrong.

### 8.2 Fields with nowhere to go

1. **Basis classes.** `groups` has `(space, theory, variant, degree, rank)` and
   no class. `rings.algebra` is JSON with a basis inside it, but no key. There
   is no row to hang `a.index`, `a.label`, or a target position on.
2. **Actions and their images.** No table has an operation, a power, a source
   class, a target class, or a coefficient. `coverage.aspect = 'steenrod_module'`
   is only a coverage label; no data table references it.
3. **Per-slot state.** `coverage` is one row per `(space, theory, variant,
   aspect)`. His ledger is per `(op, k, n)` and distinguishes `computed`,
   `zero_by_degree`, `not computed`. A single `complete` row cannot express
   "these slots are computed, these vanish for instability, this one is not
   computed", and cannot distinguish a zero source group from a proven zero.
4. **Completeness scope.** `coverage.through_degree` is one integer with no
   statement of which arities it covers. His claim is "all slots with target
   degree `≤ D`", plus "all operations with target degree `> D` are zero because
   `H^m = 0`". The second half is the `dimension` rule; the first half is the
   enumeration. Neither is representable without a convention note.
5. **Model / input binding.** `spaces` deliberately stores no models. His
   matrix is bound to `complex.facets_sha256`, `canonicalization`, and a ring
   record hash. `computations` has no input hash, no artifact hash, no
   `git_dirty`, no `source_sha256`. `detail` is free text.
6. **Check results.** Eleven named checks at p = 2, five at odd p, each
   `pass`/`fail`/`not_applicable`. No table or column.
7. **Wu and Stiefel–Whitney classes.** No home. They are not Steenrod
   operations and should not be forced into the action table.
8. **Odd-primary vocabulary.** `GLOSSARY.md` defines a Steenrod module as
   "graded mod-2" and an action slot as `Sq^(2^k)`. Both need revision before
   the schema can name `β` and `P^k`, and before the slot unit matches his
   ordinary `Sq^k` ledger.
9. **The ring basis and the Steenrod basis are the same basis.** Because both
   live in different opaque JSON blobs (ours would be in `rings.algebra`, his in
   the ring record referenced by hash), nothing prevents them from drifting.
   The import has to bind them, or duplicate the basis with a hash.

### 8.3 Assumptions in our schema that his output does not meet

1. **"The homotopy type is the unit; models and triangulations are not stored."**
   The *operation* is homotopy invariant, but the *matrix* is not: it is
   coordinates in a chosen basis. To store his output faithfully we need a
   module version that binds `(space, theory, basis, model hash)`. The schema can
   keep the type as the subject and add the version as an artefact; it cannot
   attach the matrix to the type alone without losing the basis.
2. **"`rank` is enough for a field group."** It is enough for the group, not for
   anything that acts on individual classes. Every Steenrod value is
   class-indexed.
3. **"One ring per `(space, theory)`."** True for his current catalogue, which
   has one model per entry; false in general, and false across a re-export that
   changes the canonical basis. The `rings` primary key has no version column,
   so a corrected basis would overwrite the old one — contrary to the
   repository rule against overwriting a corrected assertion.
4. **"`coverage` says what the rows can be trusted to say."** It can say
   "complete through degree `D`" for groups. It cannot say which operation slots
   are resolved, or that the unlisted ones are zero for a stated reason.
5. **"Provenance attaches to a computation, not to each group."** His provenance
   attaches to the *record version* and includes input and source hashes. Our
   `computations` row is space-level and has no artefact identity, so two
   re-exports of the same space/prime are indistinguishable.
6. **"`review_state` is the editorial state."** His `checks: pass` is not
   review. The honest import state is `imported_unreviewed`; the machine checks
   are separate evidence and should not advance `review_state`.
7. **"A missing row is never zero."** Good rule. His format satisfies it *within
   a computed record* only because the ledger and zero images are present. If we
   import only the `operations` array and discard `slots`, we would recreate the
   very ambiguity the rule forbids. The loader must import the ledger.

### 8.4 What to ask Gabriel to add or change

Prioritised. Each is a field or a clarification, not a redesign.

1. **A machine-readable basis block and `basis_sha256`.** For each degree:
   `degree`, `position` (1-based), `label`, group/rank. He already has all of
   this in the ring record; the ask is to repeat it (or a hash of it) in the
   Steenrod record, so an importer does not have to parse the ring record's
   layout. `ring_record.sha256` already binds the bytes; a basis hash makes the
   class identity explicit.
2. **An explicit completeness object.** Replace reliance on prose with, for
   example:
   `"completeness": {"kind": "complete", "target_degrees": [0, D],
   "slots_enumerated": "all (op,k,n) with image_degree <= D",
   "beyond_dimension": "zero", "counts": {"computed": ..., "zero_by_degree": ..., "not_computed": 0}}`.
   Keep `zero_by_degree` for the reasons; add the scope.
3. **A target dimension on each operation entry.** `target_rank: <int>` (or
   `image: null` for `H^m = 0`) so that `coefficients: []` cannot be confused
   with a zero vector, and so a consumer need not consult the ring record to
   interpret an empty list. Similarly, state the convention for `Sq^0`/`P^0`
   in a machine field, e.g. `"identity_implicit": ["Sq^0", "P^0"]`.
4. **A stable space id and the model/source in the Steenrod record.** `space`
   is a display name; `topological_type` is prose. Add a `catalogue_key` (or
   similar) and copy `source` (or a `model_id`) from the ring record, so the
   Steenrod record alone identifies its input, not only via the ring hash.
   `complex.facets_sha256` is already the model binding; naming it as such and
   including the rebuild recipe would close the gap.
5. **An explicit slot enumeration rule, or a `slot_rule` version string.**
   `"slot_rule": "steenrod-slots/1"` plus the text would let us reject an
   unknown future rule instead of silently misreading the ledger.
6. **Clarify `P^k` on odd-degree classes.** The code enumerates them; the doc
   says the catalogue applies `P^k` only to even-degree classes. State whether
   this is a theorem/convention or an accident of the corpus, and include a
   test case if odd-degree `P^k` is intended.
7. **A per-record content hash in `MANIFEST.tsv`.** The manifest has
   `steenrod_ranks` and `stiefel_whitney` but no `steenrod_sha256` column. A
   hash per record would let an importer bind the exact bytes without walking
   the directory, mirroring `ring_record.sha256` and `homology_record.sha256`.
8. **Human-review status, or an explicit statement that there is none.** The
   docs are honest that `checks` are machine checks. A field
   `"review": "machine_checked"` would make it impossible for a loader to
   mistake `checks: pass` for review.
9. **Optional: separate the Wu/Stiefel–Whitney block.** They are a different
   kind of object; a sibling file or a clearly separate top-level key with its
   own applicability rule would keep the Steenrod module clean.
10. **Optional: a small JSON Schema or a schema version history.** The `schema`
    string exists; a published schema would settle field presence (`manifold`
    only at p = 2, `wu`/`sw` as string or list) without prose.

None of these require recomputing an operation; they are metadata additions and
can be a re-export of the existing results.

### 8.5 What the new tables should look like

Given his actual output, a Steenrod module is **a basis plus a ledger plus
matrices**, versioned as a whole. The minimum honest shape is five tables and
one provenance extension. This is a sketch for the ADR, not a migration.

Design choices, in order of importance:

- **One module row per `(space, theory, basis)`**, not per `(space, theory)`.
  The basis hash is part of the identity.
- **Basis rows are first-class**, because actions reference them by position.
  If `rings` later grows a `ring_basis`, these should be the same rows; until
  then, `steenrod_basis` is the normalized basis and the ring JSON must be
  checked against it by hash.
- **The slot ledger is a table**, not a coverage row. It is the only place that
  can say "this `(op, k, n)` is zero for instability" versus "not computed".
- **An action row exists for every source class of every computed slot**, even
  when the image is zero. Terms are separate rows. This mirrors
  `ring_product_terms` in `spikes/data-contract/schema.sql` and preserves the
  zero/unknown distinction: action row + no terms = proven zero; no action row =
  the slot was not computed.
- **`k = 0` is a sentinel for `β`**, because SQLite/D1 permits `NULL` in a
  non-integer primary key and treats NULLs as distinct; a nullable `k` in the
  key would allow duplicate `β` slots. Use `power INTEGER NOT NULL` with
  `power = 0` meaning "no power index" and a `CHECK` that ties it to `op`.
- **Characteristic classes are a separate table** keyed to the same module,
  with an explicit applicability flag (`manifold_closed`), not rows in the
  action table. If zero coefficients are omitted, the module also needs a
  `characteristic_classes_complete` claim; otherwise a missing row is unknown,
  not zero.
- **Completeness lives on the module row**, because `coverage` is keyed by
  `(space, theory, variant, aspect)` and cannot distinguish module versions.
  Keep the `coverage` row as a space-level summary if desired, but the
  authoritative scope is the module.

```sql
-- One immutable Steenrod-module version: the basis plus the action tables.
-- Two re-exports in different bases are two rows, never an update.
CREATE TABLE steenrod_modules (
  id                       TEXT PRIMARY KEY,   -- 'RP^4:HF_2:gabriel-2026-11-19'
  space_id                 TEXT NOT NULL REFERENCES spaces(id),
  theory_id                TEXT NOT NULL REFERENCES theories(id),
  variant                  TEXT NOT NULL DEFAULT 'cohomology'
                             CHECK (variant = 'cohomology'),
  computation_id           TEXT NOT NULL REFERENCES computations(id),
  -- basis binding
  basis_sha256             TEXT NOT NULL,      -- over the steenrod_basis rows
  ring_record_sha256       TEXT,               -- upstream ring_record.sha256
  -- model binding; the coordinates are not a property of the type alone
  model_facets_sha256      TEXT,
  canonicalization         TEXT,
  -- p = 2 closed-manifold decision; NULL = not decided or not applicable
  manifold_closed          INTEGER CHECK (manifold_closed IN (0, 1)),
  manifold_criterion       TEXT,
  -- completeness of the ledger
  complete_through_degree  INTEGER NOT NULL CHECK (complete_through_degree >= 0),
  beyond_degree            TEXT NOT NULL CHECK (beyond_degree IN ('zero', 'unknown')),
  slot_rule                TEXT,               -- 'steenrod-slots/1'
  -- machine checks, kept apart from editorial review
  checks                   TEXT,               -- JSON: name -> pass/fail/not_applicable
  review_state             TEXT NOT NULL
                             CHECK (review_state IN ('imported_unreviewed',
                                                     'human_review_pending',
                                                     'human_reviewed')),
  UNIQUE (space_id, theory_id, basis_sha256)
);

-- The homogeneous basis the coordinates are taken in. Position is 1-based,
-- matching the upstream a.index and basis_labels order.
CREATE TABLE steenrod_basis (
  module_id  TEXT NOT NULL REFERENCES steenrod_modules(id) ON DELETE CASCADE,
  degree     INTEGER NOT NULL CHECK (degree >= 0),
  position   INTEGER NOT NULL CHECK (position >= 1),
  label      TEXT NOT NULL,
  PRIMARY KEY (module_id, degree, position),
  UNIQUE (module_id, degree, label)
);

-- Every (op, power, source degree) with image degree <= D, including the ones
-- that are zero by instability and the ones on a zero group. power = 0 is beta.
CREATE TABLE steenrod_slots (
  module_id      TEXT NOT NULL REFERENCES steenrod_modules(id) ON DELETE CASCADE,
  op             TEXT NOT NULL CHECK (op IN ('Sq', 'P', 'beta')),
  power          INTEGER NOT NULL CHECK (power >= 0),
  source_degree  INTEGER NOT NULL CHECK (source_degree >= 0),
  image_degree   INTEGER NOT NULL CHECK (image_degree >= source_degree),
  status         TEXT NOT NULL CHECK (status IN ('computed',
                                                 'zero_by_degree',
                                                 'not_computed')),
  reason         TEXT,
  PRIMARY KEY (module_id, op, power, source_degree),
  CHECK (op <> 'beta' OR power = 0),
  CHECK (op =  'beta' OR power >= 1),
  CHECK (status = 'computed' OR reason IS NOT NULL)
);

-- One row per source class of every computed slot, zero images included.
-- The parent row is what makes an empty image a proven zero.
CREATE TABLE steenrod_actions (
  module_id       TEXT NOT NULL,
  op              TEXT NOT NULL,
  power           INTEGER NOT NULL,
  source_degree   INTEGER NOT NULL,
  source_position INTEGER NOT NULL,
  PRIMARY KEY (module_id, op, power, source_degree, source_position),
  FOREIGN KEY (module_id, op, power, source_degree)
    REFERENCES steenrod_slots(module_id, op, power, source_degree)
    ON DELETE CASCADE,
  FOREIGN KEY (module_id, source_degree, source_position)
    REFERENCES steenrod_basis(module_id, degree, position)
);

-- The nonzero coordinates of one action, in the stored target basis.
-- Residues are integers 1..p-1; the target degree is the slot's image_degree.
CREATE TABLE steenrod_action_terms (
  module_id       TEXT NOT NULL,
  op              TEXT NOT NULL,
  power           INTEGER NOT NULL,
  source_degree   INTEGER NOT NULL,
  source_position INTEGER NOT NULL,
  term_index      INTEGER NOT NULL CHECK (term_index >= 0),
  target_degree   INTEGER NOT NULL,
  target_position INTEGER NOT NULL,
  coefficient     INTEGER NOT NULL CHECK (coefficient > 0),
  PRIMARY KEY (module_id, op, power, source_degree, source_position, term_index),
  FOREIGN KEY (module_id, op, power, source_degree, source_position)
    REFERENCES steenrod_actions(module_id, op, power, source_degree, source_position)
    ON DELETE CASCADE,
  FOREIGN KEY (module_id, target_degree, target_position)
    REFERENCES steenrod_basis(module_id, degree, position)
);

-- p = 2, closed F_2-homology manifolds only. Separate from the Steenrod action:
-- a class is not an operation. Applicability is on the module
-- (manifold_closed); no rows alone must not be read as "all zero".
CREATE TABLE characteristic_classes (
  module_id   TEXT NOT NULL REFERENCES steenrod_modules(id) ON DELETE CASCADE,
  class_kind  TEXT NOT NULL CHECK (class_kind IN ('wu', 'stiefel_whitney')),
  degree      INTEGER NOT NULL CHECK (degree >= 0),
  position    INTEGER NOT NULL CHECK (position >= 1),
  coefficient INTEGER NOT NULL CHECK (coefficient > 0),
  PRIMARY KEY (module_id, class_kind, degree, position),
  FOREIGN KEY (module_id, degree, position)
    REFERENCES steenrod_basis(module_id, degree, position)
);
```

Provenance. His keys do not fit `computations` as it stands. Either widen it:

```sql
ALTER TABLE computations ADD COLUMN input_sha256   TEXT;  -- facets_sha256
ALTER TABLE computations ADD COLUMN source_sha256  TEXT;  -- FpKernel source tree
ALTER TABLE computations ADD COLUMN git_commit     TEXT;
ALTER TABLE computations ADD COLUMN git_dirty      INTEGER;
ALTER TABLE computations ADD COLUMN run_date       TEXT;
```

or add a `computation_provenance` table keyed by `computation_id`, which keeps
the existing table narrow. `software`/`software_version` hold
`"FpKernel 1.0.0"`; `algorithm_id` should be a stable string (for example
`"gabriel-fpkernel/1.0.0"`) and the formula texts should stay in `detail` or a
separate note, not be re-parsed.

`coverage`. The module row's `complete_through_degree` and `beyond_degree`
carry the version-specific claim. The existing `coverage` row with
`aspect = 'steenrod_module'` can summarise the space ("a module version exists
over `HF_2`"), but it must not be the only completeness record. If the ADR
wants `coverage` to remain authoritative, its primary key needs a module/version
discriminator; otherwise the same `(space, theory)` with two bases would have one
coverage row for two different completeness scopes.

#### Worked example in the proposed shape

RP^4 over `F_2`, from the record above. `D = 4`, basis: `(0,1,'1')`,
`(1,1,'x1')`, `(2,1,'x2')`, `(3,1,'x3')`, `(4,1,'x4')`.

`steenrod_slots`:

| op | power | source | image | status |
|---|---|---|---|---|
| `Sq` | 1 | 0 | 1 | `zero_by_degree` (instability) |
| `Sq` | 1 | 1 | 2 | `computed` |
| `Sq` | 1 | 2 | 3 | `computed` |
| `Sq` | 1 | 3 | 4 | `computed` |
| `Sq` | 2 | 0 | 2 | `zero_by_degree` |
| `Sq` | 2 | 1 | 3 | `zero_by_degree` |
| `Sq` | 2 | 2 | 4 | `computed` |
| `Sq` | 3 | 0 | 3 | `zero_by_degree` |
| `Sq` | 3 | 1 | 4 | `zero_by_degree` |
| `Sq` | 4 | 0 | 4 | `zero_by_degree` |

`steenrod_actions` plus terms (all coefficients 1 mod 2):

| op | power | source | image | terms |
|---|---|---|---|---|
| `Sq` | 1 | 1 | 2 | `(2,1) = 1` |
| `Sq` | 1 | 2 | 3 | none (zero image) |
| `Sq` | 1 | 3 | 4 | `(4,1) = 1` |
| `Sq` | 2 | 2 | 4 | `(4,1) = 1` |

The second row is the important one: it exists, has no terms, and therefore
records a proven zero. If the import had dropped it, "no row" would be
indistinguishable from "not computed".

L(3,1) over `F_3`: one `β` slot per degree 0, 1, 2, all `computed`; actions
`(0,1) -> 0`, `(1,1) -> 2·(2,1)`, `(2,1) -> 0`. `P` has no slot because
`D = 3 < 2p = 6`; the `reduced_powers_vanish` rule says why. In the module row,
`beyond_degree = 'zero'`, `complete_through_degree = 3`.

### 8.6 A minimal alternative, and why it is worse

The precedent in v0.1 is to keep algebra in `rings.algebra` JSON "because nothing
in v0.1 filters on product structure". The same argument could be made here: one
`steenrod_records(module_id, record_json)` table, import the upstream file
verbatim, normalise later. That is cheap and lossless, and it would satisfy the
"don't invent values" rule immediately.

It is worse for the questions this database exists to answer. "Which spaces have
`Sq^1 ≠ 0`?", "which have a nonzero Bockstein at `p = 3`?", "is `P^1` an
isomorphism on `H^4`?" all require filtering on `op`, `degree`, and image, which
a JSON blob cannot do without a scan and a JSON1 query. The upstream data is
small (about 8 MB for 1,020 records; roughly 8,400 action columns in total), so
normalising costs little. The ADR should choose rows if these queries are in
scope, and a blob only as a staging table.


11. **Where do the cohomology groups live?** [raised 2026-11-25 while importing]
    The records emit `cohomology[].basis_labels` and the structure constants, but no
    per-degree group. Over a field the class count is the dimension, so nothing is
    lost. Over `Z` the position is subtler: `RP^2` has a class in degree 2 with
    `H^2 = Z/2`, rank 0, and the torsion is visible only in a relation (`2*x2`).
    So the information is present, distributed across the presentation rather than
    stated per degree. Worth asking him to confirm that reading, and whether he
    would emit a per-degree group as convenience. The loader currently derives
    cohomology over `Z` from homology by universal coefficients, and the two agree
    on every space checked.

## 9. Open questions and what could not be verified

- **Generated artefacts not visible without the cache.** `cache/canonical/`
  (facet files and `index.tsv`) is gitignored and not in the tree. I did not
  regenerate anything. The records' `facets_sha256` values are observed; the
  underlying complexes are not, by design.
- **The 22-versus-31 product count.** `README.md` says 31 ring records have
  incomplete multiplication tables, and in the same document's Steenrod section
  says "where stored: 22 of the records store none". I did not reconcile the two
  tallies, and I did not download all 1,386 ring records. The mapping rule is the
  same either way: read `structure_constants_complete` per record; do not infer
  from a prose tally.
- **Odd-degree `P^k`.** As above: code enumerates, doc says even classes only,
  and the release exercises only even classes for nonzero `P`. Needs Gabriel's
  confirmation.
- **The exact meaning of `partially computed`.** The schema allows it; the
  release contains none. A future record could have a `not_computed` slot, and
  the current builder "never leaves a slot `not computed`: an operation that
  fails throws, and the pair gets no record." So `partially computed` appears
  to be reserved for a future writer. Our schema should still carry the state.
- **`space` uniqueness.** The catalogue enforces unique names
  (`catalogue()` "checks that names stay unique"), and `record_prefix` hashes the
  name. I did not audit all 204 names. If a future catalogue reuses a name for a
  different model, the stem would collide; the `facets_sha256` would differ.
- **The `manifold` criterion is `F_2`-homology only.** A space can pass it and
  not be a topological manifold; the record's text says "connected closed
  `F_2`-homology manifold". Do not import `closed: true` as "manifold" without
  the qualifier. The Wu/SW classes are computed under that criterion.
- **Review.** Nothing here is human-reviewed. `checks: pass` is machine
  evidence. The import state should be `imported_unreviewed` until a named
  reviewer accepts a pinned record hash.

## References

All fetched 2026-11-23 from `wgabrielong/cohomology-tables` at commit
`4b3f8074ea03681627e048f43a5bcd3f6478ba51`.

- `README.md` — catalogue, record families, Steenrod overview, limitations.
- `docs/STEENROD.md` — the authoritative Steenrod record specification
  (schema, slots, operations, completeness, conventions, checks, provenance).
- `docs/PROVENANCE.md` — why no complexes are stored; source and licence status.
- `docs/CANONICALIZATION.md` — the canonical facets hash and vertex order.
- `FpKernel/src/FpKernel.jl` — the API and conventions; `steenrod_record.jl` —
  the writer and slot enumeration; `records.jl` — `record_prefix`, the stem
  hash; `gate.jl` — the ring-record gate.
- `scripts/export_steenrod.jl` — the driver; `--gate-only`, `--out`,
  `--records`, `--cache`.
- `CITATION.cff` — software citation, version 1.0.0, 2026-11-19.
- Records opened: `point_251fecd5.F2.steenrod.json`,
  `RP_4_8ddd5cde.F2.steenrod.json`, `CP_3_13288718.F3.steenrod.json`,
  `L_3_1_70992b5f.F3.steenrod.json`, plus the matching ring records
  `RP_4_8ddd5cde.F2.json`, `point_251fecd5.F2.json`,
  `K3_54c41e04.F3.json`, `rand2_n25_940a06f7.F2.json`.
- Prior internal note: `docs/research/steenrod-module-interoperability-2026-08-05.md`
  (mod-2 generator-square contract for Bruner/sseq/SSeqCpp). This note does not
  supersede it; it records a different upstream, whose unit is the full
  `Sq^k` matrix.
- `GLOSSARY.md` — current Steenrod entries (mod-2, `Sq^(2^k)`, action slot,
  completeness, import evidence).
- `schema/v0.1.sql` — `theories`, `groups`, `group_torsion`, `rings`,
  `coverage`, `computations`.
- `spikes/data-contract/schema.sql` — the earlier `ring_basis` and
  `ring_product_terms` shape, which the proposed tables mirror.
