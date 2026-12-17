# Verifying the data in homology-db

> **Implemented 2026-12-17.** These record-level checks are now ported into
> the import/CI gate (`scripts/record_checks.py`, `scripts/ring_checks.py`;
> ADR 0016). The authoritative list of implemented checks, their scope and
> limits is `docs/architecture/record-checks.md`. This page remains the
> original research memo.

December 2026. Checked against the cohomology-tables release at `4b3f807` (the atlas's pinned corpus) and its `homotopy-v1.1` branch at `5c0da40`. Companion files: `verification-cohomology-tables.md` and `verification-teocalli.md`.

## Summary

- **Today the atlas checks build identity, not mathematics.** The hash chain proves that site, corpus and database are the same build. The import trusts the upstream `checks` counts.
- **18 record-level checks pass on all 13,532 instances.** They read only the JSON records (no facets, OSCAR, FpKernel or Teocalli) and run in about 35 s of Python, so they can gate every import.
- **Homotopy records pass three independent checks** (638 values): mod-C Hurewicz below and at the connectivity, and the rational ranks of simply connected 4-manifolds. The Cohen–Moore–Neisendorfer splitting confirms M(Z/7,3) π_6 = Z/7 and π_7 = 0.
- **What the checks guard.** Forging one cup-product coefficient at a time, the ring-internal checks catch 89% of forgeries over Z and F_2 and 55% over Q and odd p. The rest need the cochain-level certificates described in `verification-cohomology-tables.md`.
- **Build next.** The checks as an import gate; per-record verdicts and independence counts on each page; literature invariants for the 53 name-matched spaces.

Everything in this file runs on the stored records alone. It is the atlas's own responsibility, and it can run at every import.

## What the database checks today

- Corpus SHA-256 = D1 `meta` = site build (`verify_v01.py`).
- Steenrod slot ledger against instability.
- No dangling product or Steenrod coordinates.
- Every coverage window has rows.
- The projective rule against the 6 computed records it overlaps.

The trust page says the hash chain proves the build, not the values. Two gaps belong to the database:

1. **No mathematical check at import.** The LMFDB keeps such checks per table in `lmfdb.verify`, as `TableChecker` subclasses in four speed classes, including checks across tables ([LMFDB Postgres FAQ](https://github.com/LMFDB/lmfdb/blob/main/Postgres_FAQ.md)).
2. **Model identity.** That a triangulation is the named space (the 53 classical spaces in the atlas's reviewed name table, every Lutz label) is checked only through invariants. The `SU2_SO3` file, whose header gives the homology of S^2 × S^3 for what is the Wu manifold, shows the check matters.

## Record-level consistency checks

18 checks were run over the release (1,386 ring, 1,386 homology and 990 Steenrod records). All 13,532 instances pass. Six of them test properties nothing upstream tests: associativity, duality pairings, torsion annihilation, presentation correctness, Künneth and connected-sum ranks, and 4-manifold invariants.

| Check | What it compares | Instances | Result |
|---|---|---|---|
| Associativity, all basis triples | Ring table with itself | 1,355 records | pass |
| Graded commutativity | Ring table with itself (repeats `check_ring`) | 1,355 records | pass |
| Torsion annihilation: ord(e) · (e · f) = 0 | Z ring table with its own invariant factors | 193 records | pass |
| Poincaré duality pairing perfect (field: full rank; Z: free part unimodular) | Ring table; closedness from FpKernel's combinatorial criterion | 924 records | pass |
| Relations of the stored presentation vanish in the table | Presentation with table | 1,048 records | pass |
| Hilbert function of the presentation equals the stored dimensions, through top + max generator degree | Presentation with group dimensions (Q mod 2^31 − 1) | 891 records | pass |
| Universal coefficients, F_p and Q dimensions from integral homology | Ring records with homology records | 4,782 degrees | pass |
| Universal coefficients over Z: H^k = free(H_k) ⊕ tors(H_(k−1)) | Z ring with Z homology | 797 degrees | pass |
| Euler characteristic | All seven rings with the f-vector | 1,386 records | pass |
| Künneth: Betti numbers and cup-rank profile of X × Y from the factors' records | 17 product spaces with their factors, 6 fields | 102 + 102 | pass |
| Connected sums: Betti numbers, and cup ranks below the top degree, from the summands | 57 connected sums with their summands, 6 fields | 342 + 205 | pass |
| Intersection form symmetric and unimodular | Z ring of the closed orientable 4-manifolds | 9 | pass |
| Even form ⇔ v_2 = 0 | OSCAR's Z ring with FpKernel's Wu class (two code bases) | 9 | pass |
| Rokhlin: even ⇒ σ ≡ 0 mod 16 | Z ring | 5 | pass |
| van der Blij: c · c ≡ σ mod 8, c characteristic | Z ring | 7 | pass |
| Signature of the Z record = signature of the Q record | Two ring records | 7 | pass |
| (b_2, \|σ\|, parity) against the literature | Z ring with known values (K3: 22, 16, even) | 9 | pass |
| Lens linking form at p = 5: ⟨x · βx, [L]⟩ in the square class of (n/5) q | F_5 ring with the F_5 Steenrod record | 4 | pass |

The last check matters beyond its four instances. The upstream forgery analysis found that no check sees β → λβ. At p = 5, multiplying β by a non-square (2 or 3) moves ⟨x · βx, [L]⟩ to the other square class, so this check catches it on L(5,1), L(5,2), L(10,1) and L(10,3). It needs only ⟨x_3, [L]⟩ = ±1, which holds because each stored top-degree representative sits on one facet. At p = 3, 7 and 11, −1 is a non-square and the invariant carries no information.

The Z and Q rings gain most: until now only the unit law and commutativity touched them.

## Homotopy records

Three independent checks that use only homology records and theorems pass on every applicable value of the `homotopy-v1.1` branch. With one literature decomposition, they also confirm M(Z/7,3) π_6 and π_7, two values with no independent check until now.

| Check | Theorem | Instances | Result |
|---|---|---|---|
| Vanishing below the p-connectivity | Serre's mod-C Hurewicz: if X is simply connected and H̃_i(X; F_p) = 0 for i < m, then π_i(X) has no p-torsion for i < m (rationally: no free part) | 468 (p = 2, 3, 5, 7, 11, 13 and Q) | pass |
| Hurewicz at the p-connectivity | π_m ⊗ Z_(p) ≅ H_m ⊗ Z_(p) | 145 | pass |
| Free ranks of simply connected closed 4-manifolds, b_2 ≥ 2 | Rank of π_(n+1) ⊗ Q depends only on b_2 ([arXiv:1303.3328, Thm 4.9](https://arxiv.org/pdf/1303.3328)); computed here from the loop-homology series 1/(1 − b t + t^2) | 25 degrees on 7 spaces | pass |
| M(Z/7,3) π_6 = Z/7, π_7 = 0 | Cohen–Moore–Neisendorfer: ΩP^4(7) ≃ S^3{7} × Ω(P^7(7) ∨ P^9(7) ∨ ⋯) ([statement](https://arxiv.org/pdf/0904.1315)). π_6 = π_5(S^3{7}) ⊕ π_6(P^7(7)) = 0 ⊕ Z/7; π_7 = π_6(S^3{7}) ⊕ π_7(P^7(7)) = 0 ⊕ 0 | 2 | pass, by hand |

The first two checks matter most for the Moore spaces: their homotopy must be q-primary, and M(Z/5,2), M(Z/9,2), M(Z/7,3) and M(Z/8,4) all are. The rank check confirms the free part of CP^2#(S^2×S^2) π_4 = Z^5 ⊕ (Z/2)^5, a value Kenzo never reached.

Two more homotopy checks can run on the stored records:

1. **Rational homotopy for every formal entry.** The minimal model of the stored Q ring gives the free rank of every π_n, in a few lines of code independent of Teocalli; the 4-manifold formula above is its special case.
2. **Freudenthal edges.** At k = 2c + 1 for a c-connected suspension, π_k surjects onto the stable group, which the two-cell exact sequence computes from the stems. For M(Z/8,4) π_7 the stable group has order 16, a quotient of the stored Z/2 ⊕ Z/4 ⊕ Z/16. The constraint is weak, but it costs nothing.

## What the checks guard

A passing check proves little until you know what it would have caught. Forging stored values one at a time measures that, and removing one check at a time shows which checks carry the load.

**Data forgery.** This extends the upstream Steenrod forgery analysis to cup-product structure constants. For every complete ring record with at most 24 classes, each coefficient of each product x · y was changed by +1, y · x was set to match with the graded sign, and associativity, the duality pairing, torsion annihilation, and graded commutativity on diagonal odd squares were re-run.

| Ring | Records | Forgeries | Caught | Caught by associativity alone | by duality alone | by commutativity alone | by torsion annihilation alone |
|---|---|---|---|---|---|---|---|
| Z | 173 | 10,410 | 9,302 (89%) | 6,829 | 554 | 109 | 25 |
| F_2 | 172 | 12,297 | 10,972 (89%) | 9,803 | 710 | — | — |
| Q | 177 | 9,994 | 5,474 (55%) | 3,367 | 169 | 1,023 | — |
| F_3 | 177 | 10,144 | 5,682 (56%) | 3,392 | 269 | 1,067 | — |
| F_5 | 177 | 10,082 | 5,592 (55%) | 3,394 | 224 | 1,036 | — |
| F_7 | 177 | 10,010 | 5,522 (55%) | 3,367 | 209 | 1,031 | — |
| F_11 | 177 | 9,994 | 5,494 (55%) | 3,367 | 189 | 1,023 | — |

The uncaught forgeries fall into two kinds:

- **Products with no identity to break.** Away from 2, the non-orientable 3-manifolds ((S^2 ˜× S^1)#k, N_g × S^1) have H^3 = 0. Their products H^1 × H^1 → H^2 therefore enter no associativity instance and no duality pairing. These records account for most of the gap between F_2 and odd p.
- **Forgeries that give an isomorphic ring.** Changing x · x = x_4 on CP^2 over F_3 to 2x_4 only rescales a basis vector. No record-level check can see this, because the coefficient is wrong only relative to the stored cocycle representatives. Only a cochain-level check catches it. FpKernel already makes that check for every F_p record; for Z and Q it is the certificate in `verification-cohomology-tables.md`.

The 4-manifold checks are not in the guard set above. Measured separately on the Q intersection forms, comparing the signature with the Z record catches 251 of 253 forged K3 entries and all 3 on CP^2#CP^2. It catches few on small forms such as S^2 × S^2 (0 of 3), where a single change keeps the signature.

**Check ablation.** The "alone" columns count forgeries that become invisible when one check is removed. Associativity carries most of the load. The duality pairing is the only guard of products into the top degree. Commutativity catches odd squares away from 2. Torsion annihilation is the sole guard of 25 Z forgeries. A check that is never the sole guard anywhere is redundant for the data, though it may still guard the code.

## Storing and showing verification

Each record should carry the verdict of every check that ran on it: name, result, checker version. Once the certificate checker exists, each record should also carry the certificate's SHA-256, the checker version and the verdict. The checker runs upstream, where the facets are, and the atlas stores what it found. Each page should count the independent checks behind a value (theorem, rational, mod-C, second implementation, certificate) and say "no independent check" where the count is zero, as it now says "no human review recorded". Homotopy records already list their checks per degree, so they can be counted now.

**Verification levels for the review contract.** Issue #46 asks what "check us" means for a reader without a checkout. These levels give each value a statement a reader can act on:

1. **Computed:** a named engine at a pinned commit (every value now).
2. **Consistent:** every record-level check that applies passes.
3. **Cross-checked:** a second implementation or a theorem gives the same value.
4. **Certified:** an independent checker accepted a stored certificate against the facet hash.
5. **Reviewed:** a named person signed off.

At present, F_p rings and p = 2 Steenrod data reach level 3. π_1 triviality has a stored certificate, but only Teocalli's own `verify_certificate` checks it, and level 4 needs a checker outside Teocalli. Nothing reaches level 5.

## Plan

Start here: the checks exist, run in seconds and need no facets, so they can gate the next corpus import. Everything below lives in homology-db (`scripts/`, CI, the schema).

| # | Step | Closes | Size |
|---|---|---|---|
| 1 | Port the record-level checks above (rings, homology, Steenrod, lens linking forms, homotopy) into the import as `TableChecker`-style classes, split into fast and slow; fail the import on any failure | No mathematical check at import | S |
| 2 | Store each check's verdict per record, and show the count of independent checks on each page (schema v0.2) | Readers can see what backs a value | S |
| 3 | Literature invariants for the 53 name-matched spaces (homology, ring, Steenrod, signature, known π_n), checked at import | Model identity | S |
| 4 | Extend the forgery analysis to homology records (forge one invariant factor) and homotopy records (forge one group); publish the caught fraction on the trust page | Unmeasured guard coverage | S |
| 5 | Rational homotopy of the formal entries from the stored Q rings, as a check on every free rank | Free ranks of all formal entries | M |
| 6 | Store certificate verdicts once the checker in `verification-cohomology-tables.md` exists | Certified values shown as such | S |

## Reproducing

The scripts behind every number here are in `homology-db-checks.zip`. They need Python 3 and numpy, and they read only the JSON records.

```
R=cohomology-tables/records    # main at 4b3f807, the atlas's pin
H=homotopy-v1.1/records        # branch homotopy-v1.1 at 5c0da40
python3 -I run.py $R                  # the 18 consistency checks, ~35 s
python3 -I lens_check.py $R           # lens linking forms at p = 5
python3 -I homotopy_checks.py $H $R   # mod-C Hurewicz, 4-manifold rational ranks
python3 -I forge.py $R 24             # cup-product forgery analysis, ~50 s
```

Ring records with more than 24 classes were left out of the forgery run for time.

## Sources

- [homology-db](https://github.com/DaveArcher18/homology-db): `scripts/checks_v01.py`, `scripts/verify_v01.py`, `WORKSTATE.md`, `docs/architecture/homotopy-v1.1-schema-plan.md`; the [trust page](https://homology-db.homology-db.workers.dev/trust/)
- [cohomology-tables](https://github.com/wgabrielong/cohomology-tables): README, `docs/STEENROD.md`; branch `homotopy-v1.1`, `docs/HOMOTOPY.md`
- [LMFDB Postgres FAQ, data validation](https://github.com/LMFDB/lmfdb/blob/main/Postgres_FAQ.md)
- [Homotopy groups and periodic geodesics of closed 4-manifolds](https://arxiv.org/pdf/1303.3328), Theorem 4.9
- [The work of Fred Cohen](https://arxiv.org/pdf/0904.1315), Theorem 3.1 (Cohen–Moore–Neisendorfer)
