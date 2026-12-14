# D1 write budget

We hit the free tier's **100,000 rows written per day** on 2026-11-25. Reads were
unaffected and no data was lost. This note records why it happened and the rule
that follows.

## What the limit counts

D1 counts rows written, including **index maintenance**. One inserted row with two
secondary indexes is three writes. That is why a 49,531-row database cost far more
than 49,531.

| | |
| --- | --- |
| data rows in the v0.1 database | 49,531 |
| rows written by the initial load | 173,872 (3.5×) |
| daily free-tier limit | 100,000 |

Measured estimate from the local build — rows × (1 + secondary indexes):

| table | rows | secondary indexes | writes |
| --- | ---: | ---: | ---: |
| `groups` | 11,158 | 2 | 33,474 |
| `cohomology_generators` | 16,390 | 1 | 32,780 |
| `steenrod_actions` | 8,376 | 2 | 25,128 |
| `coverage` | 5,148 | 1 | 10,296 |
| `computations` | 2,376 | 1 | 4,752 |
| `rings`, `group_torsion`, and the rest | 6,083 | 0–1 | 6,500 |
| **total** | **49,531** | | **≈ 113,000** |

The estimate is low against the measured 173,872 (D1 also counts primary-key and
unique-index writes per statement), but both are over the limit. **A full load does
not fit in one free-tier day.**

## The rule

**D1 is not a build target.**

- Build and iterate against local SQLite (`scripts/import_corpus.py`, `/tmp/...`).
- D1 receives **deltas**: new tables, new columns, inserted or updated rows.
- Never re-run the full load to apply a change.

Every change we have left is a delta, and small:

| change | rows touched |
| --- | --- |
| `families` + `space_families` | 19 + 198 |
| catalogue fields on `spaces` (summary, aliases, dimension) | 198 updates |
| | **well under 2,000** |

## If a full rebuild is ever needed

Three options, in order of preference:

1. **Two phases across two days.** Load with primary keys only, then create the
   secondary indexes the next day. The load then writes ≈ 2× the data rows, and the
   index build is a separate day's budget. Keep a record of which phase ran.
2. **Fewer indexes.** Three are currently unused by any query —
   `generators_by_degree`, `steenrod_by_target`, `computations_by_space`. Dropping
   them lowers the multiplier for every future load. Revisit when a query needs one.
3. **Workers Paid** ($5/month) raises the limit substantially. Not needed for the
   v0.1 workload; worth knowing it exists.

## What not to conclude

The data is correct and the site reads it. This is a write-budget constraint on
rebuilding, not a limit on the atlas. The published copy is already loaded, and
corrections are small deltas by nature.

## Reset

Writes resume at **2026-11-26 00:00:00 UTC**. Until then any `INSERT`, `UPDATE`,
`DELETE`, `CREATE INDEX` or migration will fail; `SELECT` works normally.

## The projective delta, 2026-12-01

The fourteen derived projective spaces were loaded as a delta of **12,670
writes** in one batch: 14 spaces, 2,548 groups, 602 classes, 712 Steenrod
actions, 300 characteristic classes, and the coverage and provenance rows. No
existing row was rewritten. The SQL is under `.wrangler/d1-delta/`; the ledger is
`.wrangler/d1-delta-ledger.json`.

`scripts/d1_delta.py` is now the rule, not a convention:

- it diffs two local SQLite databases by primary key;
- it costs every row as one write plus one per secondary index;
- it packs statements in foreign-key order under a batch cap;
- it refuses a run whose writes would exceed the daily cap already recorded for
  the day;
- it applies each batch through Wrangler and records what was applied.

The ledger is local and gitignored. A failed batch is not recorded and stops the
run; the next attempt should diff again rather than replay the file.

## The provenance delta, 2026-12-06

Per-computation provenance moved into the corpus (#48). Every theory and every
Steenrod record now carries a `computation` object — 1,484 and 1,060 — with the
engine, the algorithm id, the model source, a citation, a date, and a version
only where one is recorded. The projection writes it; the importer reads it
instead of inferring `FpKernel` and assigning algorithm ids by rule.

The D1 delta was **408 writes**: 168 computation rows (the 14 derived spaces now
carry their citation and model source), 70 provenance rows (the derived tool
blobs lose two null keys), and 2 meta rows. The corpus hash moved to
`4a4f3b3344cfe2dae2db45176769edd834ac95d878d5e9983748aa855ceb8d8c`;
`verify_v01.py --remote` reports OK.

## The homotopy delta, 2026-12-14

v0.2 added the homotopy tables and loaded the producer's 198 records (199
atlas spaces, one heavy record on an existing space). The additive DDL created
nine tables and four indexes; the data delta was **10,688 writes**:

| table | rows | writes |
| --- | ---: | ---: |
| `homotopy_degrees` | 2,985 | 8,955 |
| `homotopy_degree_sources` | 553 | 553 |
| `homotopy_pi1` | 199 | 398 |
| `homotopy_claims` | 173 | 346 |
| `homotopy_components` | 199 | 199 |
| `homotopy_records` | 198 | 198 |
| `theorems` | 34 | 34 |
| `homotopy_models` | 3 | 3 |
| `meta` | 2 | 2 |

No v0.1 table row changed. The corpus hash moved to
`28d46ca4ef0ae33c91ffe0e725238bbfb7342aca500086eaf69de10b95136a20` and
`verify_v01.py --remote` reports OK. One write is outside the ledger: the remote
`meta.schema_version` was already `0.1` on both sides of the delta base, so it
was updated directly.

## The π₁ transcription delta, 2026-12-14

The transcribed π₁ layer added **52 canonical groups** and **89 degree-1 rows**
(95 spaces were transcribed; six derived projectives have no homotopy record and
stay gate-only). The delta was **499 writes**:

| table | rows | writes |
| --- | ---: | ---: |
| `homotopy_degrees` | 89 | 267 |
| `homotopy_pi1` (update) | 89 | 178 |
| `homotopy_groups` | 52 | 52 |
| `meta` | 2 | 2 |

Corpus hash `6461b626…`; `verify_v01.py --remote` OK.

## The curated-theorem delta, 2026-12-14

The first load created 34 theorem rows by hashing the producer's per-route
prose. #59 replaced them with the eight curated entries and repointed every
reference; the delta was **908 writes**:

| table | inserts | updates | deletes | writes |
| --- | ---: | ---: | ---: | ---: |
| `theorems` | 8 | 0 | 34 | 42 |
| `homotopy_records` | 0 | 172 | 0 | 172 |
| `homotopy_claims` | 173 | 0 | 173 | 692 |
| `meta` | 0 | 2 | 0 | 2 |

Corpus hash `73e86f03…`; `verify_v01.py --remote` OK. The claims change primary
key (their theorem id changes), so each one is a delete plus an insert. Deletes
now run after all inserts and updates, in reverse table order, so no foreign key
is left pointing at a deleted theorem; the guard's documentation already claimed
that order. A later display-only change (source space names in claims) cost 2
meta writes, hash `500171ca…`.
