---
status: proposed
---

# Steenrod storage: classes, modules and actions

Five tables and one check view added to `schema/v0.1.sql`. Companion to ADR 0008.
The research this rests on is `docs/research/gabriel-cohomology-tables.md` and
`docs/research/computing-homology-and-steenrod.md`; the premise it assumes is
`docs/architecture/computability-premises.md`.

## 0. Why this needed its own decision

Three findings, each from evidence rather than taste.

1. **The operations are not a function of the ring.** `ΣCP²` and `S³ ∨ S⁵` have
   isomorphic mod-2 cohomology rings and different `Sq²`. So they must be stored,
   not derived.
2. **Every stored value is a coordinate vector in a chosen class set.** That set lived
   inside `rings.algebra` with no key and no version, so an operation had nothing to
   point at. A matrix without its classes is not a matrix.
3. **The producer's record is a three-state ledger** per `(op, power, source degree)`
   plus the images. The ledger looked like a table. It is not: two of its three
   states are theorems.

## 1. The chosen classes become rows

`cohomology_generators(space_id, theory_id, degree, position, label)`.

This reverses part of ADR 0008 §5, which kept the whole algebra in JSON. The reason
is that the class set is now *shared* by three consumers — the ring's products, the
Steenrod matrices, and the characteristic classes — and a shared set has to be
addressable. In the corpus it costs about 16,000 rows.

**Basis is not quite the word.** Over a field these classes are a basis. Over `Z`
they are a generating set, and may include torsion classes: `RP²` has a class in
degree 2 whose group is `Z/2`, of rank 0. The table is named for the general case
and the field case is the one Steenrod lives in.

The ring record is the header. One class set per `(space, theory)`, and its rows
cascade from `rings`, because classes only exist where a ring record defines them.

`position` is 1-based in the producer's canonical order. It is an ordinal, not a
fact, but it is the thing the coordinate vectors name.

**Two hashes change role.** `ring_sha256` disappears: it existed to bind Steenrod
coordinates to a class set that lived in a different place. One table means there is
nothing to bind. What survives is `steenrod_modules.generators_sha256`, which detects
a re-import that changed the classes under an unchanged module. It is null for a
stub, because a stub has no classes yet.

## 2. The ledger is derived, not stored

The producer records every slot `(op, power, source degree)` with image degree at
most `dim K`, in one of three states. The temptation was a `steenrod_slots` table.
It is wrong, because the states are not independent facts:

| state | where it comes from |
| --- | --- |
| `computed` | the slot is in range and `k ≤ n` |
| `zero_by_degree` | `k > n` — the instability theorem, `Sq^k x = 0` for `k > |x|` |
| `not computed` | a stub: the whole module, which `coverage` already names |

Storing the middle row means storing arithmetic: a second place to disagree with
mathematics. So the ledger is three things instead:

- **`coverage`** carries the claim, in the vocabulary it already had:
  `aspect = 'steenrod_module'`, `kind = 'vanishes_above'`, `through_degree`,
  `vanishes_above`. For a finite complex these are the same numbers as the
  `groups` row.
- **`slot_rule`** on the module names the enumeration the claim was checked
  against (`'steenrod-slots/1'`). A derivation has a premise, so the premise is a
  column rather than a paragraph.
- **The importer** reconciles the producer's ledger against the rule and fails on a
  mismatch. The record is available at import, so the guarantee survives even
  though the table does not.

**The loss, stated plainly.** A *partial* gap inside the window becomes
unrepresentable. Today it does not occur — a "not computed" is always a whole stub
— and if it appears, the ledger table comes back and this ADR is superseded.

## 3. One row per image, not per term

`steenrod_actions` holds one row per `(op, power, source class)`, with the image as
a JSON array of `[target_position, coefficient]` pairs. `'[]'` is a computed zero,
and the row exists so that "computed and zero" stays distinguishable from "not
computed".

The alternative — one row per non-zero coefficient, plus a marker table for zeros —
buys a foreign key on the target class. It costs a table, 8,400 marker rows, and a
`GROUP BY` to read one image.

The choice was made on what the database can *refuse*, tested rather than argued:

| write | refused? |
| --- | --- |
| a source class that does not exist | **yes**, foreign key |
| `terms` that is not a JSON array | **yes**, `CHECK` |
| `beta` with a power | **yes**, `CHECK` |
| a target degree not above the source | **yes**, `CHECK` |
| a target position that does not exist | no — **detected** by `steenrod_dangling_coordinates` |
| a coefficient outside `F_p` | no — checked by the importer |

So the gap is exactly the payload. `steenrod_dangling_coordinates` expands `terms`
with `json_each` and is empty when every coordinate names a real class; the importer
runs it before commit and the test suite runs it after. That is *detection*, not
prevention, and it is the price of the readable shape.

The shape was kept because it reads as the mathematics — one row says `Sq² x₂ = x₄`
— and because the queries we have name the *source*, not the target. A generated
column can carry a foreign key back into the vector (verified against SQLite) but
only for a fixed number of terms; images reach 12, so it would be worse than the
table it avoids.

## 4. The target degree is a column

An operation sends a homogeneous class to a homogeneous class, so one image has one
target degree. Hoisting it out of the vector makes "which operations land in degree
`m`" a filter rather than a parse, and shortens every row.

## 5. Characteristic classes live with the ring

`characteristic_classes(space_id, theory_id, kind, degree, terms)` for Wu classes
`v_k` and Stiefel–Whitney classes `w_k`, both in degree `k`.

They are elements of the cohomology ring, not operations on it, so they hang off
`rings` rather than `steenrod_modules`. The producer emits them only alongside a
mod-2 module on a closed manifold, which is a fact about the producer, not about
the subject.

## 6. Provenance in a satellite

`computation_provenance(computation_id, input_sha256, git_commit, git_dirty,
run_date, tool_versions)`.

`computations` stays narrow. The four fields worth filtering on are columns; the
variable map of tool versions is JSON. Widening `computations` would put six mostly
null columns on every existing row for the benefit of new ones.

The producer's `checks: pass/fail` are **machine checks**, not review. They are not
stored as `review_state`, so a loader can never read "pass" as "reviewed".

## Rejected alternatives

- **One JSON record per module.** Two tables, no class refactor, and the mathematics
  becomes opaque. Rejected: it cannot answer the query this project requires, and it
  hides the classes, which are the thing every value depends on.
- **A `steenrod_slots` ledger table.** Rejected in §2: it stores a theorem.
- **Classes bound by hash only.** Rejected: they have three consumers and a hash
  gives no join and no cascade.
- **A separate class-set header table.** Redundant once `rings` is admitted as the
  header. A foreign key needs a unique parent key, and `(space, theory)` is already
  unique on `rings`.
- **Characteristic classes as Steenrod terms.** Rejected: `v_k` is not an operation,
  and giving it an `op` value would put two kinds of thing in one table.
- **Per-slot provenance.** Rejected: the whole module comes from one run, and the
  run is already a key on the module.

## What would reverse this

Recorded now, so the decision can be revisited on evidence rather than taste.

- **Term-per-row** becomes right if a query at *position* level appears — "which
  classes lie in the image of `Sq²`" asked by a searcher, or "which products hit the
  fundamental class". The latter is plausible for the ring-products table, and #36
  carries it.
- **The ledger table** comes back if a producer reports `not_computed` for a single
  slot inside a window, rather than a whole stub.
- **Basis versioning** comes back if one `(space, theory)` ever has two bases. Today
  the ring record is the only class set.

## Consequences

- `schema/v0.1.sql` grows from nine tables to fourteen, plus the check view.
- The corpus adds about 8,000 action rows and 16,000 class rows — nothing for D1.
- The required query is a `WHERE`:

  ```sql
  SELECT DISTINCT m.space_id
    FROM steenrod_actions AS a
    JOIN steenrod_modules AS m USING (space_id, theory_id)
   WHERE a.op = 'Sq' AND a.power = 2 AND a.source_degree = 2
     AND a.terms <> '[]';
  ```

- The importer owes three checks: the slot ledger reconciles, every coordinate
  exists, and the module's coverage claim matches the degree window.
- Ring products stay in JSON until #36 decides the coefficient domain. That is the
  last blob of arithmetic in the schema, and it is deliberately last.
