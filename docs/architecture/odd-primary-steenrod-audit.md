# Odd-primary Steenrod: what the corpus actually contains

**Verdict.** Yes: the corpus contains odd-primary Steenrod data as both slots and
image rows, at p = 3, 5, 7 and — for the Bockstein only — p = 11. The corpus has two
populations, and the distinction is the whole answer. In the 198 spaces projected
from `cohomology-tables` at the pinned commit, the data is thin for the documented
dimension reason: 2 non-zero `P` images (CP³ and HP², both `P¹` at p = 3), 6 computed
`P` slots of which 4 have a zero source group and 36 more `P` slots zero by
instability, one `P` slot at p = 5 (zero by instability), and no `P` slots at all at
p = 7 or 11. The 14 derived projective spaces added
by ADR 0010 (CP⁴–CP¹⁰, CP^∞, RP⁶–RP¹⁰, RP^∞) add 111 `P` image rows: 86 non-zero and
25 zero. So across all 212 spaces the corpus holds 88 non-zero `P` images, but only
2 of them were computed upstream; 86 are derived by the atlas's projective rule. The
slots with no image are computed slots whose source group is zero, not uncomputed
slots; no odd-primary record in the corpus is `not computed`.

## 1. Method, and what "zero" means here

All counts are read directly from `corpus/cohomology-tables-v1/spaces/*.json` (212
files), using only fields the corpus stores:

- a **slot** is one entry in `steenrod[<p>].slots`, keyed by `op`, `k`, `degree`,
  `image_degree` and `status`;
- an **image** is one entry in `steenrod[<p>].operations`, a positional array
  `[op, k, source_degree, source_position, image_degree, coefficients]`
  (`scripts/project_cohomology_tables.py:29-33`);
- the **source group's size** is `len(theories["HF_<p>"].cohomology.degrees[d].classes)`
  for the slot's degree `d`;
- `coefficients` is the image's coordinate vector in the target degree's class list;
  a **zero image** is one whose every coefficient is the string `"0"`, including the
  empty vector `[]` (which the producer uses when the target group is zero).

Two predicates recur. A space is **computed** unless
`catalogue_source == "derived:projective"`; the other 14 are **derived**. The
Steenrod records are keyed by prime (`steenrod["2"]` … `steenrod["11"]`); odd-primary
operations live over `HF_3`, `HF_5`, `HF_7`, `HF_11`, not over `HZ`, `HQ` or `HF_2`.

The corpus passes three structural checks, which are also the producer's stated
conventions:

1. every image row's source degree has at least one class, and its
   `source_position` is in range — **0** violations;
2. every image row's coefficient vector has length equal to the number of target
   classes at `image_degree` — **0** violations;
3. for every computed slot, the number of image rows equals the number of source
   classes — **0** violations, across all 212 spaces and all primes.

Check 3 is the strongest single statement: **one row per source basis class in every
computed slot**, exactly as the producer documents. It also proves that a computed
slot with a zero source group has no row, and that this is not an omission: there is
no class to map.

## 2. Counts

### 2.1 All 212 spaces

`slots` are corpus ledger entries, not D1 rows; the canonical store derives them
(§7). "source 0" and "source > 0" count computed slots by whether the theory's
cohomology has any class at the slot's degree. "source classes" is the sum of
`len(classes)` over the computed slots; it equals the image-row count in every row.

| p | op | slots | computed | zero_by_degree | computed, source 0 | computed, source > 0 | source classes | images | zero images | non-zero images |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | P | 289 | 145 | 144 | 75 | 70 | 70 | 70 | 22 | 48 |
| 3 | beta | 767 | 767 | 0 | 275 | 492 | 1734 | 1734 | 1707 | 27 |
| 5 | P | 86 | 51 | 35 | 22 | 29 | 29 | 29 | 3 | 26 |
| 5 | beta | 767 | 767 | 0 | 282 | 485 | 1718 | 1718 | 1696 | 22 |
| 7 | P | 34 | 23 | 11 | 9 | 14 | 14 | 14 | 0 | 14 |
| 7 | beta | 767 | 767 | 0 | 296 | 471 | 1694 | 1694 | 1685 | 9 |
| 11 | P | 2 | 0 | 2 | 0 | 0 | 0 | 0 | 0 | 0 |
| 11 | beta | 767 | 767 | 0 | 312 | 455 | 1678 | 1678 | 1677 | 1 |

No slot in the corpus has status other than `computed` or `zero_by_degree`. There is
no `not computed` slot and no `partially computed` record.

For context at p = 2: 2,518 `Sq` slots (1,029 computed, 1,489 zero-by-degree), 2,151
image rows, of which 1,689 are zero and 462 non-zero. Odd-primary `P` is therefore
113 rows against 2,151 `Sq` rows; odd-primary `beta` is 6,824 rows, overwhelmingly
zero.

### 2.2 The 198 producer-computed spaces only

This is the population the 2026-11-30 meeting used; it reproduces the producer's
documented release counts exactly (see §6).

| p | op | slots | computed | zero_by_degree | computed, source 0 | computed, source > 0 | source classes | images | zero images | non-zero images |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 3 | P | 42 | 6 | 36 | 4 | 2 | 2 | 2 | 0 | 2 |
| 3 | beta | 599 | 599 | 0 | 172 | 427 | 1669 | 1669 | 1642 | 27 |
| 5 | P | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 0 |
| 5 | beta | 599 | 599 | 0 | 179 | 420 | 1653 | 1653 | 1631 | 22 |
| 7 | P | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 7 | beta | 599 | 599 | 0 | 193 | 406 | 1629 | 1629 | 1620 | 9 |
| 11 | P | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 11 | beta | 599 | 599 | 0 | 209 | 390 | 1613 | 1613 | 1612 | 1 |

The 6 computed `P` slots at p = 3 are exactly: CP³ degree 2; HP² degrees 2, 3 and 4;
`not-i-connected-complex-5-2` degree 2; and `sphere-6` degree 2. The four with a zero
source group are HP² degrees 2 and 3, `not-i-connected-complex-5-2` degree 2, and
`sphere-6` degree 2. The two with a source class are CP³ degree 2 and HP² degree 4 —
the two rows, and therefore the two non-zero images.

### 2.3 What the zero rows are

Zero images are not one kind of thing. The corpus stores the producer's full
coordinate vector, so a zero can be:

- `[]` — the target group has no classes (the zero is forced by `H^m = 0`);
- `["0"]` — the target group has one class and the coefficient is zero;
- a longer all-zero vector — the target group has several classes and every
  coefficient is zero.

| p | op | zero rows | `[]` | `["0"]` | longer all-zero |
|---|---:|---:|---:|---:|---:|
| 3 | P | 22 | 0 | 22 | 0 |
| 3 | beta | 1707 | 597 | 475 | 635 |
| 5 | P | 3 | 0 | 3 | 0 |
| 5 | beta | 1696 | 600 | 470 | 626 |
| 7 | P | 0 | 0 | 0 | 0 |
| 7 | beta | 1685 | 607 | 454 | 624 |
| 11 | P | 0 | 0 | 0 | 0 |
| 11 | beta | 1677 | 615 | 438 | 624 |

The `P` zeros are all of the `["0"]` form: every one is a computed zero on a
non-zero target group. All 25 are in derived spaces (§3.3). There are no `[]` `P`
rows because a `P` image lands in an even degree, and every CP^n has one class in
every even degree inside its window.

The source-class distribution makes the same point. Every computed `P` slot has
either 0 or 1 source classes: at p = 3, 75 have 0 and 70 have 1; at p = 5, 22 and
29; at p = 7, 9 and 14. `beta` slots have up to 58 source classes (one space at one
degree in the 212 corpus), which is why 767 `beta` slots produce 1,734 rows at p = 3.
No computed slot with a positive source count lacks its rows.

## 3. Spaces carrying the images

### 3.1 Non-zero `P` images

Format: `P^k(source degree) = coefficient`. For `P`, every source group has exactly
one class, so the coefficient vector has length one and the residue is shown. A
derived record's provenance is `derived:projective` / `projective-rule/1`; a computed
record's is `FpKernel` / `cup-i/medina-mardones-def-7` (see §6.4).

**p = 3 — 48 rows on 10 spaces**

| space | provenance | non-zero images |
|---|---|---|
| complex-projective-space-10 | derived | P¹(2)=1, P¹(4)=2, P¹(8)=1, P¹(10)=2, P¹(14)=1, P¹(16)=2, P²(4)=1, P²(10)=1, P³(6)=1, P³(8)=1 |
| complex-projective-space-3 | computed | P¹(2)=1 |
| complex-projective-space-4 | derived | P¹(2)=1, P¹(4)=2 |
| complex-projective-space-5 | derived | P¹(2)=1, P¹(4)=2 |
| complex-projective-space-6 | derived | P¹(2)=1, P¹(4)=2, P¹(8)=1, P²(4)=1 |
| complex-projective-space-7 | derived | P¹(2)=1, P¹(4)=2, P¹(8)=1, P¹(10)=2, P²(4)=1 |
| complex-projective-space-8 | derived | P¹(2)=1, P¹(4)=2, P¹(8)=1, P¹(10)=2, P²(4)=1 |
| complex-projective-space-9 | derived | P¹(2)=1, P¹(4)=2, P¹(8)=1, P¹(10)=2, P¹(14)=1, P²(4)=1, P²(10)=1, P³(6)=1 |
| complex-projective-space-infinity | derived | P¹(2)=1, P¹(4)=2, P¹(8)=1, P¹(10)=2, P¹(14)=1, P¹(16)=2, P²(4)=1, P²(10)=1, P³(6)=1, P³(8)=1 |
| quaternionic-projective-space-2 | computed | P¹(4)=1 |

**p = 5 — 26 rows, all derived, on 7 spaces**

| space | provenance | non-zero images |
|---|---|---|
| complex-projective-space-10 | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3, P¹(8)=4, P¹(12)=1, P²(4)=1 |
| complex-projective-space-5 | derived | P¹(2)=1 |
| complex-projective-space-6 | derived | P¹(2)=1, P¹(4)=2 |
| complex-projective-space-7 | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3 |
| complex-projective-space-8 | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3, P¹(8)=4 |
| complex-projective-space-9 | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3, P¹(8)=4 |
| complex-projective-space-infinity | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3, P¹(8)=4, P¹(12)=1, P²(4)=1 |

**p = 7 — 14 rows, all derived, on 5 spaces**

| space | provenance | non-zero images |
|---|---|---|
| complex-projective-space-10 | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3, P¹(8)=4 |
| complex-projective-space-7 | derived | P¹(2)=1 |
| complex-projective-space-8 | derived | P¹(2)=1, P¹(4)=2 |
| complex-projective-space-9 | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3 |
| complex-projective-space-infinity | derived | P¹(2)=1, P¹(4)=2, P¹(6)=3, P¹(8)=4 |

**p = 11 — none.** There are two `P` slots at p = 11, both `zero_by_degree`, on
CP¹⁰ and CP^∞ (degree 0, image degree 20, instability 2 > 0). No space has a
non-zero `P` image at p = 11.

Totals: 88 non-zero `P` rows = 2 computed (CP³, HP²) + 86 derived. The derived rows
are 46 + 26 + 14 at p = 3, 5, 7; the p = 5 and p = 7 rows are entirely derived.

### 3.2 Non-zero `beta` images

Format: `source degree/position = coefficient vector` in the target degree's basis.
`beta` has no power; the schema stores power 0. All carriers here are computed
spaces; no derived projective space has a non-zero `beta` image (free field
cohomology has no Bockstein).

**p = 3 — 27 rows on 23 spaces**

| space | non-zero images |
|---|---|
| connected-sum-l31-sum-l31 | 1/1=['1','0'], 1/2=['2','2'] |
| connected-sum-l31-sum-minus-l31 | 1/1=['1','2'], 1/2=['0','2'] |
| connected-sum-s2-twist-s1-sum-2-sum-l31 | 1/3=['1','1'] |
| connected-sum-s2-twist-s1-sum-l31 | 1/1=['2'] |
| connected-sum-s2xs1-sum-2-sum-l31 | 1/3=['2','0','0'] |
| connected-sum-s2xs1-sum-l31 | 1/1=['2','2'] |
| flat-g3 | 1/2=['2','2'] |
| hyperbolic-vol-1-01494161 | 1/1=['0','2'], 1/2=['1','0'] |
| hyperbolic-vol-1-28448530 | 1/1=['1'] |
| hyperbolic-vol-1-41406104-a | 1/1=['1'] |
| hyperbolic-vol-1-44069901 | 1/1=['2'] |
| hyperbolic-vol-1-54356891-b | 1/1=['1'] |
| hyperbolic-vol-1-58316666-a | 1/1=['2'] |
| hyperbolic-vol-1-58316666-b | 1/1=['0','1'], 1/2=['0','1'] |
| hyperbolic-vol-1-58864664-a | 1/1=['2'] |
| hyperbolic-vol-1-58864664-b | 1/1=['1'] |
| hyperbolic-vol-1-64960972 | 1/1=['2'] |
| lens-3-3-1-1 | 1/1=['2'] |
| lens-6-3-1-1 | 1/1=['2'] |
| matching-complex-7 | 1/1=['0','1','1','2','2','2','0','2','1','1','0','2','0','0','2','2','2','0','2','1','0'] |
| moore-3-1 | 1/1=['2'] |
| nil-3 | 1/3=['0','1','0'] |
| polyhedral-octahedron-space | 1/1=['2'] |

**p = 5 — 22 rows on 17 spaces**

| space | non-zero images |
|---|---|
| hyperbolic-vol-0-94270736 | 1/1=['1','4'], 1/2=['4','3'] |
| hyperbolic-vol-0-98136883 | 1/1=['4'] |
| hyperbolic-vol-1-26370924 | 1/1=['3','2'], 1/2=['4','0'] |
| hyperbolic-vol-1-41406104-b | 1/1=['4'] |
| hyperbolic-vol-1-42361190 | 1/1=['4'] |
| hyperbolic-vol-1-52947733 | 1/1=['4'] |
| hyperbolic-vol-1-54356891-a | 1/1=['2'] |
| hyperbolic-vol-1-58864664-a | 1/1=['2'] |
| hyperbolic-vol-1-58864664-b | 1/1=['4'] |
| hyperbolic-vol-1-64960972 | 1/1=['2'] |
| hyperbolic-weber-seifert | 1/1=['3','0','2'], 1/2=['0','2','3'], 1/3=['2','0','4'] |
| lens-10-3-1-1 | 1/1=['2'] |
| lens-10-3-1-3 | 1/1=['1'] |
| lens-5-3-1-1 | 1/1=['4'] |
| lens-5-3-1-2 | 1/1=['1'] |
| moore-5-2 | 2/1=['1'] |
| nil-5 | 1/2=['0','0','4'], 1/3=['0','0','4'] |

**p = 7 — 9 rows on 9 spaces**

| space | non-zero images |
|---|---|
| hyperbolic-vol-1-42361190 | 1/1=['3'] |
| hyperbolic-vol-1-46377664 | 1/1=['3'] |
| hyperbolic-vol-1-54356891-a | 1/1=['4'] |
| hyperbolic-vol-1-54356891-b | 1/1=['2'] |
| hyperbolic-vol-1-58316666-a | 1/1=['3'] |
| hyperbolic-vol-1-75712603 | 1/1=['2'] |
| lens-7-3-1-1 | 1/1=['6'] |
| lens-7-3-1-2 | 1/1=['5'] |
| moore-7-3 | 3/1=['5'] |

**p = 11 — 1 row on 1 space**

| space | non-zero image |
|---|---|
| moore-11-2 | 2/1=['10'] |

Totals: 59 non-zero `beta` rows (27 + 22 + 9 + 1). They sit on 3-manifolds and Moore
spaces, which is where the integral homology has torsion; no derived space carries
one. The other 6,765 `beta` rows are zero.

### 3.3 Stored zero `P` images

All 25 are derived, all coefficient `["0"]`, and all are CP^n. Format
`P^k(source degree) = 0`.

| p | space | zero images |
|---|---|---|
| 3 | complex-projective-space-10 | P¹(6)=0, P¹(12)=0, P²(6)=0, P²(8)=0, P²(12)=0 |
| 3 | complex-projective-space-5 | P¹(6)=0 |
| 3 | complex-projective-space-6 | P¹(6)=0 |
| 3 | complex-projective-space-7 | P¹(6)=0, P²(6)=0 |
| 3 | complex-projective-space-8 | P¹(6)=0, P¹(12)=0, P²(6)=0, P²(8)=0 |
| 3 | complex-projective-space-9 | P¹(6)=0, P¹(12)=0, P²(6)=0, P²(8)=0 |
| 3 | complex-projective-space-infinity | P¹(6)=0, P¹(12)=0, P²(6)=0, P²(8)=0, P²(12)=0 |
| 5 | complex-projective-space-10 | P¹(10)=0 |
| 5 | complex-projective-space-9 | P¹(10)=0 |
| 5 | complex-projective-space-infinity | P¹(10)=0 |

There are no zero `P` images on a computed space: both computed `P` rows (CP³ and
HP²) are non-zero. There are no `P` zero rows at p = 7 or p = 11.

### 3.4 Stored zero `beta` images

6,765 rows in 210 spaces — every space except `point` and `sphere-0`, which have
dimension 0 and therefore no `beta` slot (the slot enumeration is `n = 0 … D−1`).
Per prime the row counts are 1,707 / 1,696 / 1,685 / 1,677 at p = 3 / 5 / 7 / 11,
with the `[]` / `["0"]` / longer breakdown in §2.3. The only spaces with a zero
`beta` image *count* of 0 are `point` and `sphere-0`, and they have no `beta` slot at
all rather than an uncomputed one.

## 4. The shape of the claim

The question has three possible answers, and the corpus gives a mixed one:

- **(a) present as slots and images** — true of the corpus as a whole: 3,479
  odd-primary slots, 6,824 `beta` rows, 113 `P` rows, 88 non-zero `P`.
- **(b) present as slots but thin because the spaces are small** — true of the 198
  producer-computed spaces, and this is the only accurate description of the
  upstream data. There are 6 computed `P` slots at p = 3 (2 with a source class,
  4 with none) and 36 `P` slots zero by instability, one `P` slot at p = 5 (zero by
  instability), and no `P` slot at p = 7 or 11. A non-zero `P^k` needs `2k ≤ n` and `n + 2k(p−1) ≤ D`; for `P¹` that
  is `D ≥ 2p`. The 198 producer-computed spaces have maximum `D = 8`, so p = 5 is
  already out of reach (`D ≥ 10`), p = 7 needs `D ≥ 14`, and p = 11 needs `D ≥ 22`. The corpus
  has no p = 11 `P` image for exactly this reason, even after derivation: the
  largest stored window is CP^∞ at degree 20, one short of 22.
- **(c) absent** — false.

The distinctions that must not be collapsed:

| state | corpus evidence | count |
|---|---|---:|
| computed slot, no source class | slot `computed`, no `operations` row | 106 `P` slots (75 + 22 + 9 at p = 3, 5, 7) |
| computed slot, zero image | slot `computed`, row with `[]` or all-zero vector | 25 `P` rows (all derived) |
| zero by instability | slot `zero_by_degree`, no row | 192 `P` slots (144 + 35 + 11 + 2) |
| zero by dimension | no slot at all (image degree > D) | not countable as slots; the producer's rule |
| not computed | no corpus record | 0 |

The 106 no-entry `P` slots are the critical case: they are **computed** slots with a
zero source group, not uncomputed slots. The same is true of 1,165 `beta` computed
slots with a zero source group at the four odd primes. The producer's own wording is
"A computed slot whose source group is 0 has no entries"
(producer `docs/STEENROD.md:138`), and the corpus agrees row-for-row.

What is genuinely missing from the corpus:

- no non-zero `P` at p = 11, and no `P` slot at all at p = 7 or 11 in the 198
  computed spaces;
- no `P` image on any space with `D < 6` at p = 3 (most of the catalogue: 188 of
  the 198 spaces have `D ≤ 4`);
- no odd-prime cohomology above degree 0 for the derived RP^n/RP^∞ spaces, so their
  `P` and `beta` slots are all computed with zero source groups and carry no rows;
- no producer-computed spaces beyond `D = 8`; the deeper spaces are the atlas's
  derived CP^n, not kernel output;
- no primes beyond 11, and no composites (Adem relations, Cartan, `P^k x = x^p` are
  checked upstream, not stored as operations);
- no `not computed` stubs: the producer's 30 stubs (6 heavy spaces × 5 primes) are
  not projected into this corpus, so their absence is not represented here at all.

## 5. The producer's convention, quoted

The pinned checkout is `4b3f8074ea03681627e048f43a5bcd3f6478ba51`
(`corpus/cohomology-tables-v1/manifest.json:301`). The clone at `/tmp/ct-pinned` is
at that commit. The producer's authoritative description is `docs/STEENROD.md`; the
writer is `FpKernel/src/steenrod_record.jl`; the driver is
`scripts/export_steenrod.jl`.

**(i) Odd-primary operations.** The producer computes, for each of the 198 spaces
with ring records and each p in {2, 3, 5, 7, 11}:

> "at odd p, the Bockstein β : H^n(K; F_p) → H^(n+1)(K; F_p) and the reduced
> powers P^k : H^n(K; F_p) → H^(n+2k(p−1))(K; F_p), for k ≥ 1"
> — `docs/STEENROD.md:24-25`

The slot enumeration is exhaustive within the dimension:

> "There is one entry per operation (op, k, n) whose image degree m is at most
> D = dim K"
> — `docs/STEENROD.md:89-90`

> "**Odd p.** op is `beta` (with k `null`) for 0 ≤ n ≤ D − 1, where m = n + 1;
> these slots are always `computed`. op is `P` for every k ≥ 1 and n ≥ 0 with
> m = n + 2k(p − 1) ≤ D. Its status is `zero_by_degree` exactly when 2k > n.
> Otherwise it is `computed`."
> — `docs/STEENROD.md:100-103`

> "**Trivial slots.** A slot whose source or target group is 0 is `computed`."
> — `docs/STEENROD.md:104-105`

The writer implements the same enumeration (`FpKernel/src/steenrod_record.jl:228-248`):
`P` slots exist only while `2k(p−1) ≤ D`, and each is `zero_by_degree` exactly when
`2k > n`.

**(ii) Zero images: stored, not omitted.** This is stated twice and implemented in
the loop that writes the rows:

> "`computed`: its matrix is stored, zero images included;"
> — `docs/STEENROD.md:45`

> "There is one entry for every source basis class in every computed slot, zero
> images included"
> — `docs/STEENROD.md:124-125`

> "**`coefficients`** are the coordinates of Op(x_i) in the stored basis of H^m.
> They are residue strings `"0"` … `"p−1"`, one per class of H^m, in the stored
> order. They are `[]` when H^m = 0."
> — `docs/STEENROD.md:132-134`

> "A computed slot whose source group is 0 has no entries."
> — `docs/STEENROD.md:138`

The writer's docstring is identical in substance
(`FpKernel/src/steenrod_record.jl:34-36`), and the loop calls
`M = _slot_matrix(...)` and then iterates `for i in 1:n_classes(S, s.n)`, pushing one
entry per source class with the full column `[string(x) for x in M[:, i]]`
(`FpKernel/src/steenrod_record.jl:294-309`). A zero source group makes the loop body
run zero times; a zero image on a non-zero target group still writes a full vector
of zeros.

The release counts in the producer's own docs are:

> "The release holds 1810 entries at p = 2, 1671 at p = 3, 1653 at p = 5, 1629 at
> p = 7 and 1613 at p = 11."
> — `docs/STEENROD.md:142-143`

and the slot counts:

> "* p = 3: 599 β and 6 P computed, 36 P zero by degree;
> * p = 5: 599 β computed, 1 P zero by degree;
> * p = 7 and p = 11: 599 β slots each, all computed."
> — `docs/STEENROD.md:115-120` (bullet structure condensed)

**(iii) Dimension and instability limits.** The producer states the limits three
ways:

> "a nonzero P^k needs 2k <= n and n + 2k(p-1) <= D, hence D >= 2p"
> — `docs/STEENROD.md:177-180` (the `reduced_powers_vanish` rule)

> "On even-degree classes ε = 1. Those are the only classes the catalogue applies
> P^k to."
> — `docs/STEENROD.md:396-397`

> "At p ≥ 5 it needs 2p ≤ D, so D ≥ 10, and every catalogue complex has D ≤ 8."
> — `docs/STEENROD.md:732-734`

The producer also says degrees are `0 .. D` with no stable range and no periodic
extension (`docs/STEENROD.md:370`). The atlas's CP^∞/RP^∞ records are a separate,
derived window with a periodic claim (CP^∞ 0–20, RP^∞ 0–10;
`docs/adr/0010-derived-projective-spaces-and-periodic-coverage.md:73-88`).

**(iv) One provenance wrinkle.** The corpus's per-record `steenrod.*.computation`
says `git_commit: b82b470c…` and `git_dirty: false`, while the manifest pins
`4b3f807…` and the trust page shows the manifest commit. `b82b470` is an ancestor of
`4b3f807`; the Steenrod records were published at `db3120a`, and
`FpKernel/src/steenrod_record.jl` is byte-identical between `b82b470` and `4b3f807`.
The embedded commit is the producer's own provenance for the run, not a contradiction
of the pin, but a reader should not be told the Steenrod bytes were generated at the
manifest commit without that qualification.

## 6. Correction to the 2026-11-30 note

`docs/meetings/2026-11-30-gabriel.md:30-37` says:

> "Of 8,376 action rows, 1,810 are `Sq`, 6,564 are `β`, and only **2** are `P` —
> both `P¹` at p = 3, on CP³ and HP². … The six computed `P` slots all have a zero
> source group, so they correctly have no entries."

Each number, checked against the data:

| claim | verdict | evidence |
|---|---|---|
| 8,376 action rows | **correct for the 198 computed spaces**; current corpus 9,088 | 1,810 + 6,564 + 2; the 198-space subset sums to 8,376 |
| 1,810 `Sq` rows | **correct for 198**; current 2,151 | §2.2; 341 extra from derived |
| 6,564 `β` rows | **correct for 198**; current 6,824 | §2.2; 260 extra from derived |
| 2 `P` rows | **correct for 198**; current 113 | §2.1; 111 extra from derived |
| 2 non-zero `P` images, CP³ and HP² | **correct for the 198 computed spaces only**; current 88 non-zero | CP³ `P¹(2)=1`, HP² `P¹(4)=1`; plus 86 derived |
| 6 computed `P` slots | **correct for 198**; current 219 | 145 + 51 + 23 + 0 at p = 3, 5, 7, 11 |
| 4 with zero source group | **correct for the 6**; current 106 of 219 | the other 2 are CP³ deg 2 and HP² deg 4, which carry the 2 images |
| "the six … all have a zero source group" | **wrong** | only 4 of 6; the sentence contradicts the 2 images named in the same paragraph |
| upstream stores zero images | **correct as a convention**; not instantiated for `P` in 198 | 1,479 zero `Sq` and 6,505 zero `β` rows; the 2 `P` rows are both non-zero, and the 4 zero-source `P` slots have no entries |

**Where the 2 came from.** The 2 is not a count of the 212-space corpus. It is the
pinned producer's `P`-entry count for the 198 spaces that have ring records:
`docs/research/gabriel-cohomology-tables.md:375-381` records the upstream tallies
(990 computed records, 30 stubs, "p = 3, 599 β and 6 P computed with 36 P
zero-by-degree; p = 5, 599 β computed and 1 P zero-by-degree; p = 7 and 11, 599 β
each"), and `docs/research/computing-homology-and-steenrod.md:751-754` repeats "P¹
nonzero on exactly two spaces". The meeting's 8,376 is exactly
1810 + 1671 + 1653 + 1629 + 1613, the producer's documented operation totals. The
atlas's own 198 computed spaces reproduce those numbers exactly (§2.2).

The undercount appears only after the 14 derived projective spaces were added by
ADR 0010 on 2026-12-01, the day after the meeting; the meeting itself lists "add the
projective families" as a next step. Those 14 spaces add 111 `P` rows (86 non-zero,
25 zero), which is why the current count is 88 non-zero `P` images rather than 2.
The previous count was correct for its population at the time; it is stale, not a
misreading of the 198-space data. The one sentence that was wrong even then is "all
six have a zero source group" — 4 of the 6 do, and the 2 that do not are exactly the
2 images the same note reports.

## 7. Conformance with ADR 0009

`docs/adr/0009-steenrod-storage.md` states three conventions. The corpus matches
them at the canonical-store level, with two precision notes.

1. **One row per computed image.** ADR §3: "`steenrod_actions` holds one row per
   `(op, power, source class)`" (`docs/adr/0009-steenrod-storage.md:84-87`). The
   corpus has one row per source basis class in every computed slot: the summed
   source-class counts equal the row counts in every row of §2.1 (70 = 70,
   1,734 = 1,734, etc.), and the per-slot check has 0 mismatches. A computed slot
   with zero source classes has no row, which is the correct reading of "per source
   class", not a missing image.
2. **Zero images stored.** ADR §3: "`'[]'` is a computed zero, and the row exists so
   that 'computed and zero' stays distinguishable from 'not computed'"
   (`docs/adr/0009-steenrod-storage.md:86-87`). The canonical store has `'[]'` for
   every all-zero image: `scripts/import_corpus.py:121-128` drops every `"0"`
   coefficient and writes `[]`. The corpus JSON is richer — it keeps `[]`, `["0"]`
   and longer all-zero vectors — but the importer's compaction is exactly the ADR's
   representation. Current totals: 8,479 all-zero rows of 9,088 (25 `P`, 6,765
   `β`, 1,689 `Sq`), all retained as rows.
3. **Slots derived, not stored.** ADR §2 (`docs/adr/0009-steenrod-storage.md:52-80`)
   and `schema/v0.1.sql:240-260`: there is no `steenrod_slots` table. The module
   carries `slot_rule = 'steenrod-slots/1'`, coverage carries the completeness
   claim, and the importer reconciles the producer's ledger with
   `scripts/checks_v01.py:21-83` and checks one row per source class with
   `scripts/checks_v01.py:131-147`. The corpus keeps the producer's `slots` array as
   import evidence; the canonical store does not. That is the ADR's arrangement.

Precision notes:

- ADR §2's table gives the instability as "`computed`: the slot is in range and
  `k ≤ n`; `zero_by_degree`: `k > n` — the instability theorem, `Sq^k x = 0`"
  (`docs/adr/0009-steenrod-storage.md:58-63`). That is the p = 2 rule only. For odd
  `P` the rule is `2k > n`, implemented in `scripts/checks_v01.py:38-44` and
  documented upstream at `docs/STEENROD.md:100-103`. The corpus follows the
  implemented/upstream rule; the ADR table should be read as the p = 2 case or
  amended.
- ADR 0009's "about 8,000 action rows" (`:175`) and the schema comment's "about
  8,400 rows" (`schema/v0.1.sql:262-263`) are pre-derivation figures. The current
  corpus is 9,088 rows; the convention is unchanged, the count is stale.

## 8. What a reader of the trust page should be told

Odd-primary Steenrod is present: for p = 3, 5, 7 and 11 the corpus stores Bockstein
images and, where the dimension allows, reduced-power slots, with 59 non-zero `β`
images and 88 non-zero `P` images. Only two of those `P` images — CP³ and HP² at
p = 3 — were computed upstream; the other 86 are derived from the CP^n cell
structure by the atlas's projective rule, and p = 11 has no non-zero `P` image
because no stored space reaches the `D ≥ 22` that a non-zero `P¹` requires.

## Appendix: the 14 derived spaces, and how to reproduce the counts

Derived (`catalogue_source == "derived:projective"`): CP⁴, CP⁵, CP⁶, CP⁷, CP⁸,
CP⁹, CP¹⁰, CP^∞, RP⁶, RP⁷, RP⁸, RP⁹, RP¹⁰, RP^∞. The other 198 are the producer's
computed spaces. The derived CP^n carry all 86 non-zero derived `P` rows; the derived
RP^n carry none, because `H^*(RP^n; F_p) = F_p` in degree 0 only for odd p, so every
`P`/`beta` slot there has a zero source group.

Two cautions about the derived P data. First, its coefficients follow the rule's
formula `binom(a, k) mod p` with a window bound
(`scripts/projective_steenrod.py:32-38`); rechecking every derived `P` row in the
corpus against that formula gives 0 disagreements, which is consistency with the
implementation, not an independent proof. Second, ADR 0010's licence is the test
comparison against the six computed projective records (RP²–RP⁵, CP²–CP³), and among
those only CP³ supplies a non-zero `P` image — the one at p = 3. HP², the other
computed non-zero `P`, is not part of the projective-rule validation set. So the 86
derived non-zero `P` images rest on a rule validated at one non-zero `P` row; that is
the honest scope of the derivation, not a defect in the stored data.

To reproduce: load the 212 JSON files, iterate `steenrod[p].slots` and
`steenrod[p].operations`; zero means every coefficient string is `"0"` (empty
included); source classes means `len(theories["HF_"+p].cohomology.degrees[d].classes)`.
The invariants to assert are exactly the three in §1. The producer's own records can
be checked independently in a checkout of the pinned commit at
`records/*.steenrod.json` (1,020 files, 30 stubs; the audit used `/tmp/ct-pinned`):
the 990 computed records reproduce the 198-space table in §2.2, including
the 1,810 / 1,669 / 1,653 / 1,629 / 1,613 split (the docs' 1,671 at p = 3 includes
the 2 `P` entries).
