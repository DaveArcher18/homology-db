# First Bockstein E1/E2 spike

Status: throwaway research spike on branch `research/bockstein-ext-rs`. No D1
or production write. Input is `corpus/cohomology-tables-v1/spaces/*.json`.

## Method

`bockstein.py` computes the first Bockstein differential `d_1 = beta` on the
stored cohomology basis and `E_2 = ker(beta) / im(beta)`.

- At `p = 2`, `beta = Sq^1`: stored operation `op="Sq", k=1`.
- At odd `p`, `beta`: stored operation `op="beta", k=null`.
- Graded bases and class order come from
  `theories.HF_p.cohomology.degrees` (the `classes` list of each degree).
- Stored operation tuples are `[op, k, source_degree, source_index,
  image_degree, coefficients]`. Each coefficient vector is a column in the
  target degree's canonical basis order.
- For degree `n`, `dim E_2^n = dim C^n - rank(beta^n) - rank(beta^{n-1})`,
  where `beta^n: C^n -> C^{n+1}`. Every known adjacent pair is checked for
  `beta^n @ beta^{n-1} = 0`.
- `zero_by_degree` slots are stored proven zero maps. `zero_by_vanishing`
  means the target degree is past `coverage.upper_vanishing_starts_at` for a
  `complete_finite_cw` space. Absent slots, unknown/not-computed statuses,
  missing operation entries, malformed coefficients, and degrees outside the
  recorded basis without a vanishing bound remain `null`/unknown, not zero.
- Steenrod `status: "derived"` is reported as `provenance: "derived"`, separate
  from `computed` records.

One-command rerun of synthetic linear-algebra self-tests plus the full corpus
aggregate and validation:

```text
python3 prototype/bockstein/bockstein.py --all --self-test
```

The per-space output below is also available as JSON with `--json`.

## Representative space runs

Commands and measured output:

```text
$ python3 prototype/bockstein/bockstein.py --space real_projective_space:4 --prime 2
space real_projective_space:4  prime 2  steenrod=computed  status=complete
deg  E1  beta_in      beta_out     E2
  0    1  zero_boundary(0) zero_by_degree(0) 1
  1    1  zero_by_degree(0) computed(1)   0
  2    1  computed(1)   computed(0)   0
  3    1  computed(0)   computed(1)   0
  4    1  computed(1)   zero_by_vanishing(0) 0
E2 dimensions by degree: [1, 0, 0, 0, 0]

$ python3 prototype/bockstein/bockstein.py --space complex_projective_space:2 --prime 2
space complex_projective_space:2  prime 2  steenrod=computed  status=complete
deg  E1  beta_in      beta_out     E2
  0    1  zero_boundary(0) zero_by_degree(0) 1
  1    0  zero_by_degree(0) computed(0)   0
  2    1  computed(0)   computed(0)   1
  3    0  computed(0)   computed(0)   0
  4    1  computed(0)   zero_by_vanishing(0) 1
E2 dimensions by degree: [1, 0, 1, 0, 1]

$ python3 prototype/bockstein/bockstein.py --space lens:3:3:1-1 --prime 3
space lens:3:3:1-1  prime 3  steenrod=computed  status=complete
deg  E1  beta_in      beta_out     E2
  0    1  zero_boundary(0) computed(0)   1
  1    1  computed(0)   computed(1)   0
  2    1  computed(1)   computed(0)   0
  3    1  computed(0)   zero_by_vanishing(0) 1
E2 dimensions by degree: [1, 0, 0, 1]

$ python3 prototype/bockstein/bockstein.py --space brieskorn_sphere:2:3:7 --prime 2
space brieskorn_sphere:2:3:7  prime 2  steenrod=computed  status=complete
deg  E1  beta_in      beta_out     E2
  0    1  zero_boundary(0) zero_by_degree(0) 1
  1    0  zero_by_degree(0) computed(0)   0
  2    0  computed(0)   computed(0)   0
  3    1  computed(0)   zero_by_vanishing(0) 1
E2 dimensions by degree: [1, 0, 0, 1]

$ python3 prototype/bockstein/bockstein.py --space complex_projective_space:10 --prime 2
space complex_projective_space:10  prime 2  steenrod=derived  status=complete
deg  E1  beta_in      beta_out     E2
  0    1  zero_boundary(0) zero_by_degree(0) 1
  1    0  zero_by_degree(0) computed(0)   0
  2    1  computed(0)   computed(0)   1
  3    0  computed(0)   computed(0)   0
  4    1  computed(0)   computed(0)   1
  5    0  computed(0)   computed(0)   0
  6    1  computed(0)   computed(0)   1
  7    0  computed(0)   computed(0)   0
  8    1  computed(0)   computed(0)   1
  9    0  computed(0)   computed(0)   0
 10    1  computed(0)   computed(0)   1
 11    0  computed(0)   computed(0)   0
 12    1  computed(0)   computed(0)   1
 13    0  computed(0)   computed(0)   0
 14    1  computed(0)   computed(0)   1
 15    0  computed(0)   computed(0)   0
 16    1  computed(0)   computed(0)   1
 17    0  computed(0)   computed(0)   0
 18    1  computed(0)   computed(0)   1
 19    0  computed(0)   computed(0)   0
 20    1  computed(0)   zero_by_vanishing(0) 1
E2 dimensions by degree: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1]

$ python3 prototype/bockstein/bockstein.py --space complex_projective_space:infinity --prime 2
space complex_projective_space:infinity  prime 2  steenrod=derived  status=partial
deg  E1  beta_in      beta_out     E2
  0    1  zero_boundary(0) zero_by_degree(0) 1
  1    0  zero_by_degree(0) computed(0)   0
  2    1  computed(0)   computed(0)   1
  3    0  computed(0)   computed(0)   0
  4    1  computed(0)   computed(0)   1
  5    0  computed(0)   computed(0)   0
  6    1  computed(0)   computed(0)   1
  7    0  computed(0)   computed(0)   0
  8    1  computed(0)   computed(0)   1
  9    0  computed(0)   computed(0)   0
 10    1  computed(0)   computed(0)   1
 11    0  computed(0)   computed(0)   0
 12    1  computed(0)   computed(0)   1
 13    0  computed(0)   computed(0)   0
 14    1  computed(0)   computed(0)   1
 15    0  computed(0)   computed(0)   0
 16    1  computed(0)   computed(0)   1
 17    0  computed(0)   computed(0)   0
 18    1  computed(0)   computed(0)   1
 19    0  computed(0)   computed(0)   0
 20    1  computed(0)   unknown(-)    ?
unknown (1): beta_out: target degree 21 not in recorded basis and no upper-vanishing bound
```

Nonzero beta examples: `RP^4` at `p=2` has `rank(beta^1)=1` and
`rank(beta^3)=1`; `L(3,1)` at `p=3` has `rank(beta^1)=1`. Zero beta examples:
`CP^2` at `p=2` and `Brieskorn Sigma(2,3,7)` at `p=2` have all beta ranks zero
on their stored bases. `CP^10` is a derived record (not upstream computed);
`CP^infinity` is derived and partial because its recorded range ends at degree
20 with no upper-vanishing bound.

## All-spaces measured aggregate

Command: `python3 prototype/bockstein/bockstein.py --all --self-test`

```text
self-test: ok
corpus /Users/dave/projects/homology-db/corpus/cohomology-tables-v1/spaces
spaces 212

prime 2
  complete records 206 (spaces 206), partial records 6 (spaces 6), skipped records 0 (spaces 0)
  provenance complete {'computed': 194, 'derived': 12} partial {'computed': 4, 'derived': 2}
  unknown E2 degrees 6; beta^2=0 checks 973; nonzero beta degree maps 125
  unknown reason (1): beta_out: target degree 11 not in recorded basis and no upper-vanishing bound
  unknown reason (1): beta_out: target degree 21 not in recorded basis and no upper-vanishing bound
  unknown reason (4): beta_out: target degree 4 not in recorded basis and no upper-vanishing bound
  nonzero-beta example connected_sum:s2-twist-s1-sum-10: E2={'0': 1, '1': 10, '2': 9, '3': 0}
  nonzero-beta example connected_sum:s2-twist-s1-sum-11: E2={'0': 1, '1': 11, '2': 10, '3': 0}
  nonzero-beta example connected_sum:s2-twist-s1-sum-12: E2={'0': 1, '1': 12, '2': 11, '3': 0}
  zero-beta example brieskorn_sphere:2:3:7: E2={'0': 1, '1': 0, '2': 0, '3': 1}

prime 3
  complete records 206 (spaces 206), partial records 6 (spaces 6), skipped records 0 (spaces 0)
  provenance complete {'computed': 194, 'derived': 12} partial {'computed': 4, 'derived': 2}
  unknown E2 degrees 6; beta^2=0 checks 973; nonzero beta degree maps 23
  unknown reason (1): beta_out: target degree 11 not in recorded basis and no upper-vanishing bound
  unknown reason (1): beta_out: target degree 21 not in recorded basis and no upper-vanishing bound
  unknown reason (4): beta_out: target degree 4 not in recorded basis and no upper-vanishing bound
  nonzero-beta example connected_sum:l31-sum-l31: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  nonzero-beta example connected_sum:l31-sum-minus-l31: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  nonzero-beta example connected_sum:s2-twist-s1-sum-2-sum-l31: E2={'0': 1, '1': 2, '2': 1, '3': 0}
  zero-beta example brieskorn_sphere:2:3:7: E2={'0': 1, '1': 0, '2': 0, '3': 1}

prime 5
  complete records 206 (spaces 206), partial records 6 (spaces 6), skipped records 0 (spaces 0)
  provenance complete {'computed': 194, 'derived': 12} partial {'computed': 4, 'derived': 2}
  unknown E2 degrees 6; beta^2=0 checks 973; nonzero beta degree maps 17
  unknown reason (1): beta_out: target degree 11 not in recorded basis and no upper-vanishing bound
  unknown reason (1): beta_out: target degree 21 not in recorded basis and no upper-vanishing bound
  unknown reason (4): beta_out: target degree 4 not in recorded basis and no upper-vanishing bound
  nonzero-beta example hyperbolic:vol:0.94270736: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  nonzero-beta example hyperbolic:vol:0.98136883: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  nonzero-beta example hyperbolic:vol:1.26370924: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  zero-beta example brieskorn_sphere:2:3:7: E2={'0': 1, '1': 0, '2': 0, '3': 1}

prime 7
  complete records 206 (spaces 206), partial records 6 (spaces 6), skipped records 0 (spaces 0)
  provenance complete {'computed': 194, 'derived': 12} partial {'computed': 4, 'derived': 2}
  unknown E2 degrees 6; beta^2=0 checks 973; nonzero beta degree maps 9
  unknown reason (1): beta_out: target degree 11 not in recorded basis and no upper-vanishing bound
  unknown reason (1): beta_out: target degree 21 not in recorded basis and no upper-vanishing bound
  unknown reason (4): beta_out: target degree 4 not in recorded basis and no upper-vanishing bound
  nonzero-beta example hyperbolic:vol:1.42361190: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  nonzero-beta example hyperbolic:vol:1.46377664: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  nonzero-beta example hyperbolic:vol:1.54356891_a: E2={'0': 1, '1': 0, '2': 0, '3': 1}
  zero-beta example brieskorn_sphere:2:3:7: E2={'0': 1, '1': 0, '2': 0, '3': 1}

prime 11
  complete records 206 (spaces 206), partial records 6 (spaces 6), skipped records 0 (spaces 0)
  provenance complete {'computed': 194, 'derived': 12} partial {'computed': 4, 'derived': 2}
  unknown E2 degrees 6; beta^2=0 checks 973; nonzero beta degree maps 1
  unknown reason (1): beta_out: target degree 11 not in recorded basis and no upper-vanishing bound
  unknown reason (1): beta_out: target degree 21 not in recorded basis and no upper-vanishing bound
  unknown reason (4): beta_out: target degree 4 not in recorded basis and no upper-vanishing bound
  nonzero-beta example moore:11:2: E2={'0': 1, '1': 0, '2': 0, '3': 0}
  zero-beta example brieskorn_sphere:2:3:7: E2={'0': 1, '1': 0, '2': 0, '3': 1}
```

Counts by prime are the same structurally: 212 spaces each have a `HF_p`
basis and Steenrod record at all five stored primes. Per prime: 206 spaces have
complete first Bockstein data, 6 are partial (the two periodic spaces
`CP^infinity`, `RP^infinity` and four no-coverage `N_g x S^1` records whose top
outgoing beta is outside the recorded basis), and 0 spaces are skipped for a
missing theory or Steenrod record. Derived records: 12 complete + 2 partial per
prime. Every known `beta^2` composition checked (973 per prime) is zero.

## Caveats

- This is only the first Bockstein differential `d_1 = beta` and its `E_2`
  page over the stored primes. No higher Bockstein pages or coefficient lifts
  are stored here, so none are computed.
- The six partial spaces keep their unknown top-degree `E_2` as `unknown`, not
  zero. Missing slots or records are never synthesized.
- `derived` Steenrod records are provenance-labelled derived, not upstream
  computed data.
- No D1 write, import, deployment, commit, or production change. This spike
  makes no claim about Adams `E_2` or higher spectral sequence pages.
