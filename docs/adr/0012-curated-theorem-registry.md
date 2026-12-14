# The curated theorem registry

Status: accepted. 2026-12-14. Resolves Wayfinder ticket #59 under map #49.

## 0. Why this needed a decision

The first `/theorems/` page was built from the producer's per-route prose. It
hashed each route's theorem sentence and citation into an id, which produced 34
entries for 172 routes: several geometries sharing one theorem stayed separate,
and "Carry-over" — a mechanism — was presented as a theorem. The page was
withdrawn rather than shipped as a mirror of prose.

The atlas still needs one place that says which theorem backs a claim, what that
theorem says, and whether we checked it.

## 1. One hand-authored registry

`corpus/cohomology-tables-v1/theorems.json` is the registry. It carries, in
order, eight entries. Each has one id, one name, one statement, one citation and
a locator where one is meaningful:

1. **Hurewicz** — Theorem 4.32 and Corollary 4.33.
2. **Covering maps and higher homotopy** — Proposition 4.1. The contractible-
   cover consequence is the second sentence of the statement, not a separate
   entry.
3. **Product of spaces** — Proposition 4.2.
4. **Fibration long exact sequence** — Theorem 4.41 and Examples 4.45, 4.47.
5. **Duan–Liang** — circle bundles over 4-manifolds, b₂ = 2.
6. **Hilton–Milnor** — free products, wedges and the `nfg` sums.
7. **Bass** — projective modules over free groups, the free 2-complexes.
8. **Derived projective spaces** — the atlas's projective rule.

Whitehead's theorem is not an entry: the contractible and free-complex cases
follow from covering maps. Carry-over is a mechanism, not a theorem. The
projective rule is the only entry checked by this atlas, against the six computed
projective records; every other entry is cited from the producer and labelled
"not independently checked".

## 2. Route to theorem is data, never a hash

The same file maps route kinds and names to a governing theorem, and maps the
producer's carry-over citations for the computed routes (Duan–Liang, the
fibration sequence for CP² and HP², the product theorem for S³ × S²). Supporting
theorems are listed separately: Hurewicz is named where the producer's reasoning
uses it without resting the claim on it.

Projection attaches `theorem_id` and `supporting_theorem_ids` to each homotopy
block. The importer stores the eight curated rows in `theorems` and uses those
ids for `homotopy_records` and `homotopy_claims`. No prose is hashed, and a
route with a claim but no known theorem fails the registry test rather than
inventing an entry.

## 3. What the page and the space page say

`/theorems/` lists the registry in order, with statement, citation, the number of
spaces each entry reaches, and its label. A theorem-backed status links to its
entry with a tooltip naming the theorem. A carried range names the theorem and
the source space, and says that rows appear only where the record stores a value.
"Not computed", "over budget" and "not finitely generated" stay distinct from
zero.

## 4. Migration and its cost

The first load had 34 prose-hashed theorem rows. The curated delta inserted 8
rows, repointed 172 records and 173 claims, and deleted the 34 old rows: **908
writes**, corpus hash `73e86f03…`. A later display-only change to source names
cost 2 meta writes, hash `500171ca…`.

Deleting the old theorem rows exposed an ordering bug in `d1_delta.py`: deletes
were emitted inside their table's block, before the rows that referenced them
were repointed. The guard now emits every delete after all inserts and updates,
in reverse table order, which is what its documentation already claimed.

## 5. Risks accepted

- The mapping is finite and curated. A new producer route with a claim fails the
  registry test until someone maps it; it is never guessed.
- The statements are our wording of cited results. They are kept short and
  attributed; they are not proofs, and the page says so.
- Counts are computed from the projected spaces, not stored by hand, so the page
  cannot drift from the corpus.
