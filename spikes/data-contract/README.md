# Data contract spike

Status: throwaway probe. Not a production schema and not a migration plan.

This spike asks one question: can one honest, queryable contract describe the
current atlas without turning missing data into a mathematical zero or hiding
which evidence supports an assertion?

The answer is mostly yes, but only if the contract makes two things explicit
that the current JSON blurs:

1. an abelian group over `Z` and an abelian group over a field are encoded
   differently;
2. a Completeness region is not a single "last computed degree".

## Files

| File | Purpose |
| --- | --- |
| `contract.py` | Standard-library dataclasses and validators for the v0.1 contract |
| `validate_fixture.py` | Validates the real 20-space fixture and prints a machine-readable report |
| `schema.sql` | Normalized SQLite schema, indices, and derived views |
| `load.py` | Refuses invalid data, then loads a validated fixture into SQLite |
| `queries.py` | Six representative topologist queries with actual output |
| `postgres.sql` | Postgres DDL sketch and differences from SQLite |

Everything is standard-library Python 3.11+. No install step.

```sh
python3 spikes/data-contract/validate_fixture.py spikes/fixture/atlas-fixture.json
python3 spikes/data-contract/load.py spikes/fixture/atlas-fixture.json \
  --db /tmp/homology-contract.sqlite3 --replace
python3 spikes/data-contract/queries.py --db /tmp/homology-contract.sqlite3
```

## The fixture

`spikes/fixture/atlas-fixture.json` is real data extracted from the current
`dist/atlas.html` bootstrap: snapshot metadata plus 20 Conceptual spaces. It is
not a hand-written sample. It contains:

- 20 Conceptual spaces
- 1,078 Homology assertions
- 190 cohomology-ring records
- 724 cohomology group records
- 20 Models and 20 Evidence records
- 0 Certificates (the contract has a placeholder; the corpus has none)

The full artifact has 194 Conceptual spaces, 10,934 Homology assertions, and
1,309 computed plus 65 classical ring records. The fixture is the probe; the
full document is the next validation target.

## Contract rules

The contract follows the glossary's **Knowledge state** and **Completeness
region** vocabulary.

- `knowledge_state = exact` is the only state that can make `is_zero` true.
- `unknown`, `not_computed`, and `not_applicable` are distinct values. None of
  them is `0`.
- An integral group stores `free_rank` and zero or more torsion orders.
- A field-coefficient group stores `dimension` only. Torsion does not exist over
  a field; that absence is structural, not unknown.
- An absent torsion row for an integral group means "no torsion recorded for
  this exact group". It never means a zero group unless `free_rank` is also
  recorded as zero.
- A ring product is zero only when the ring says
  `multiplication.complete = true` and `omitted_products = "zero"`. Both fields
  are stored, so a future incomplete ring cannot inherit that meaning.
- Evidence is linked per Homology assertion. A Corpus-level `release_status` is
  not promoted into a per-record review verdict.

## Actual validation output

```text
$ python3 spikes/data-contract/validate_fixture.py spikes/fixture/atlas-fixture.json --summary-only
{
  "counts": {
    "certificates": 0,
    "cohomology_groups": 724,
    "cohomology_rings": 190,
    "evidence": 20,
    "homology_assertions": 1078,
    "models": 20,
    "spaces": 20
  },
  "encodings": {
    "cohomology": {"field_dimension": 647, "integral": 77},
    "homology": {"field_dimension": 924, "integral": 154}
  },
  "knowledge_states": {"exact": 1078},
  "review_states": {
    "human_review_pending": 50,
    "imported_unreviewed": 140
  },
  "coverage_kinds": {"complete_finite_cw": 20},
  "issue_counts": [],
  "summary": {
    "errors": 0,
    "warnings": 0,
    "reliability_cross_check_states": {"single_system": 20}
  }
}
```

The fixture passes the structural contract with **zero errors and zero
warnings**. That is a real result, but it is not a clean bill of health. The
fixture is internally consistent because it was projected from one pipeline.
The hard problems are semantic, not malformed JSON.

## Load output

```text
$ python3 spikes/data-contract/load.py spikes/fixture/atlas-fixture.json \
    --db /tmp/homology-contract.sqlite3 --replace
{
  "database": "/tmp/homology-contract.sqlite3",
  "spaces": 20,
  "homology_assertions": 1078,
  "cohomology_rings": 190,
  "cohomology_groups": 724,
  "models": 20,
  "evidence": 20,
  "warnings": 0
}
```

The 1,078 Homology assertions produce 1,078 `homology_assertion_evidence`
links. Provenance survives the load.

## What the real data forced

### 1. Two group encodings are both normal

| Coefficient system | Encoding | Homology assertions |
| --- | --- | ---: |
| `Z` | `integral` (`free_rank` + torsion) | 154 |
| `Q`, `F2`, `F3`, `F5`, `F7`, `F11` | `field_dimension` (`dimension`) | 924 |

A schema with one nullable `free_rank` column would either lose the field
dimension or pretend a field group has an integral rank. The spike therefore
uses a discriminated encoding with a `CHECK` constraint. A `not_computed`
integral group may leave `free_rank` null, but the Knowledge state must say so.

### 2. A Completeness region is a region, not a cutoff

`point` has `computed_through_degree = 0` and
`upper_vanishing_starts_at = 1`. `S^1` has 1 and 2. They are completely known.

A naive query `computed_through_degree >= 2` returns 18 of 20 spaces and
silently drops the point and the circle. The corrected query treats an explicit
vanishing bound as completeness too, and labels the basis:

| Basis | Spaces |
| --- | ---: |
| materialized through degree 2 | 18 |
| vanishing bound at or below degree 2 | 2 (point, S^1) |
| total complete through degree 2 | 20 |

This is the clearest example of why the current `homology_coverage` object
should become a proper Completeness region with both a materialized range and a
vanishing statement.

### 3. Review state is not the same as release status

All 20 Evidence records have `release_status =
development_corpus_not_externally_reviewed` and no per-record `review_state`.
The current cohomology rings do carry `review_state`:

| Review state | Ring records |
| --- | ---: |
| `imported_unreviewed` | 140 |
| `human_review_pending` | 50 |

The contract keeps `review_state` and `release_status` as separate fields. It
records `not_recorded` for missing per-record review instead of copying the
Corpus-level release status downward.

### 4. "Single system" is not the same as "no cross-check"

Every fixture space has exactly one distinct `algorithm_id`. The
`reliability` prose on some Evidence records claims a cited family cross-check,
for example:

```text
exact_owned_computation_with_cited_family_cross_check
```

That prose is not a second Computation run. The derived
`space_reliability` view therefore reports `single_system` for all 20 spaces.
This is honest but incomplete: the contract needs a separate cross-check claim
(or a second algorithm reference) before it can report `multiple_systems`.

### 5. Uncertainty states are untested

Every Homology assertion in the fixture is `exact`. There are no `unknown`,
`bounded`, `conjectural`, or `not_computed` rows to validate. The contract has
the states, but the fixture cannot prove that the frontend renders them well.
The next fixture should deliberately include one unresolved or not-computed
slot. Do not infer that the corpus has no uncertainty just because this sample
does not.

### 6. Omitted products mean zero only with a completeness claim

The ring records say:

```json
"multiplication": {
  "complete": true,
  "omitted_products": "zero",
  "scope": "all_nonunit_ordered_basis_pairs"
}
```

The schema stores `multiplication_complete` and `omitted_products` beside the
JSON algebra. A query may treat an absent product as zero only when both agree.
This is the same rule as Steenrod action completeness, applied to cup products.

### 7. Duplicate ring records are intentional, not duplicates to merge

The 2-torus has 12 cohomology-ring records: five literature records
(`human_review_pending`) and seven external-engine records
(`imported_unreviewed`), including two records for each of `Q` and `F2`.

They are different claims with different provenance, not a single ring to
deduplicate. The schema must allow multiple rings per space, coefficient, and
convention, and the frontend must show the source. A Postgres unique constraint
on that tuple would reject the real fixture.

### 8. The full corpus was not validated

The 20-space fixture is clean. The 194-space document may contain shapes the
fixture does not. The next step is to run this validator against a projected
full document, not to declare the contract finished.

## Actual query output

Six queries run against `/tmp/homology-contract.sqlite3`.

### Two-primary torsion in integral `H^2`

The query treats `order_value % 2 = 0` as 2-primary torsion. This includes
`Z/2` and the 2-primary part of `Z/4`.

| Space | Torsion order |
| --- | ---: |
| Klein bottle | 2 |
| `M(Z/4,1)` | 4 |
| `RP^2` | 2 |
| `RP^3` | 2 |

`RP^3` appears because `H^2(RP^3; Z) = Z/2` by the universal coefficient
theorem, even though `H_2 = 0`. A frontend that only queries homology would
miss this.

### Prescribed `H_1` and `H_2`

`H_1 = Z^2` and `H_2 = Z` returns exactly one space:

```text
torus:2    H_1 = Z + Z    H_2 = Z
```

### Nontrivial cup product `H^1 x H^1 -> H^2`

17 space/coefficient pairs have at least one nonzero structure constant. The
3-torus and the 2-torus each contribute seven coefficients; the Klein bottle,
`RP^2`, and `RP^3` contribute one each (`F2` only for the last three).
Example rows:

```text
flat:t3     F2   8 nonzero terms   x1_1 * x1_2 = 1 * x2_1
torus:2     Z    2 nonzero terms   x1_1 * x1_2 = -1 * x2
klein_bottle F2  4 nonzero terms   a * a = 1 * w
```

The `Z` torus example preserves the sign. A schema that normalized only
`F2` products would lose it.

### Completeness through degree 2

All 20 spaces qualify, 18 by materialization and 2 by vanishing bound. See the
Completeness region discussion above.

### Single-system computation with no cross-check

All 20 spaces report `single_system`. The result is a warning about the current
evidence model, not a claim that the mathematics is wrong.

### Encoding summary

Seven coefficient systems, with `Z` integral and the other six field-valued.
This is the table a frontend or query layer needs before it can compare groups
across coefficients.

## Schema decisions

The spike recommends these decisions for the first production schema:

1. **Keep the normalized core, not one JSON blob.** Spaces, Models, Evidence,
   Homology assertions, cohomology rings, group values, torsion, basis, and
   product terms are separate tables. The JSON algebra stays available for
   display and future fields, but queries do not parse it.
2. **Discriminate group encodings.** `encoding` is a column with a `CHECK`,
   not an inference from a nullable column. This prevents the most dangerous
   silent conversion in the current data.
3. **Store torsion as rows, not a string.** `torsion_orders` becomes
   `homology_torsion` and `cohomology_torsion` with `order_value` and
   `multiplicity`. The display string is derived, not authoritative.
4. **Model the Completeness region explicitly.** Keep the materialized range
   and the upper vanishing bound, and make queries use both. Do not collapse
   them into one integer.
5. **Link provenance per assertion.** `homology_assertion_evidence` preserves
   the Evidence reference. A future `computation_run` table should carry the
   algorithm, software version, parameters, and output hash.
6. **Separate review state from release status.** Both are useful; neither
   substitutes for the other.
7. **Keep Certificates as a visible gap.** The placeholder is better than
   pretending a chain hash plus a review label is a proof.
8. **Do not add a claim fingerprint yet.** The current fixture has one
   assertion per Homology slot. The append-only editorial model in the
   glossary is a later design, not something to fake in v0.1.

## SQLite versus Postgres

The SQLite spike is the executable one. The Postgres DDL sketch differs in four
ways:

- real `BOOLEAN` values instead of `0`/`1`;
- `JSONB` and `TEXT[]` for structured provenance and aliases;
- `string_agg` instead of `GROUP_CONCAT`;
- regex checks on 64-character chain hashes.

Postgres can enforce the composite foreign key from `ring_product_terms` to
`ring_basis` directly. SQLite does too when `PRAGMA foreign_keys = ON`, which
the schema sets.

The operational recommendation is not settled. SQLite is enough for a static
read model and local queries; Postgres becomes useful when editorial writes,
concurrent review, and full-text search arrive. That is a hosting decision, not
a contract decision.

## Recommendation

Adopt the normalized core, with the two-encoding rule and the explicit
Completeness region, as the first production schema.

Do **not** start by rewriting the exporter or the frontend around this spike.
First run the validator against the full 194-space projected document and add
an adversarial fixture with `unknown`, `not_computed`, a missing torsion record,
and an incomplete ring multiplication. The contract is only useful if it can
show those states without inventing a value.

After that, the first production slice is:

1. `project_atlas_document()` produces the full JSON document from the current
   corpus;
2. the validator reports every issue with a stable path;
3. `load.py` writes the same document into the schema;
4. the new frontend reads the projected document, not `dist/atlas.html`.

That keeps the mathematical data and provenance intact while giving the
frontend a typed, queryable seam.

## What to delete after the decision

The spike code is disposable. Keep `contract.py`, `schema.sql`, and the
validation report until the first production schema exists. The SQLite
database, query output, and this README can be archived once the decisions are
recorded as ADRs. Do not delete the fixture; it is the shared input for the two
frontend spikes.
