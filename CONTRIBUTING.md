# Contributing

Issues and pull requests are welcome. This is a small project; a clear issue is as
useful as a patch.

## Before you start

- [GLOSSARY.md](GLOSSARY.md) fixes the vocabulary. A term means one thing.
- [WORKSTATE.md](WORKSTATE.md) is the current state and the open work.
- Decisions live in [docs/adr/](docs/adr/). A change to the schema needs an ADR,
  not a comment in the DDL.
- Every change uses the [change framework](docs/architecture/change-framework.md)
  and fills the change brief in the pull request template; CI checks its fields.

## Checks

```sh
npm ci
npm test          # formatting, TeX, query grammar
npm run build     # static export; fails on type errors

python3 -m unittest discover -s tests -p "test_*.py"   # schema fixture and checks
python3 scripts/record_checks.py                        # record consistency gate
python3 scripts/line_budget.py                          # 500 lines per file
```

Hand-written source stays under 500 lines per file; there is no total line cap
(ADR 0020 repealed it). ADR 0011 says what the per-file budget covers and ADR
0016 keeps the record checks. Record consistency checks also run at import and
in CI.

Every named record check is registered in `CHECK_NAMES` and documented in
[`docs/architecture/record-checks.md`](docs/architecture/record-checks.md). The
unit tests fail when that table and the registry drift; update both, the Trust
page summary and ADR 0016 if the scope changes when adding or removing checks.

## Data changes

`corpus/` is generated, never hand-edited. Change the projection or the importer,
then regenerate:

```sh
python3 scripts/project_cohomology_tables.py --gabriel ../cohomology-tables
python3 scripts/import_corpus.py
```

D1 is updated by delta only — a full reload exceeds the free tier's daily write
budget. See [docs/architecture/d1-write-budget.md](docs/architecture/d1-write-budget.md).

## Provenance

Every stored value is a computed record with a source. Do not add a value without
one, and do not let a missing value read as zero: that is what `coverage` is for.

## Licence

Code is MIT. Upstream records are CC0-1.0. See [docs/LICENSING.md](docs/LICENSING.md).
