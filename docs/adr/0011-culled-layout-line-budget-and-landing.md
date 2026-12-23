# Culled layout, the line budget, and how v0.1 lands

Status: accepted. 2026-12-01. Resolves Wayfinder ticket #25 under map #17.
Note: the total line budget described in section 5 is superseded by ADR 0020
(2026-12-23); the per-file 500-line limit and scope in that section remain.

## 0. Why this needed a decision

The map was drawn as a plan: it would close with an ADR per decision and a build
plan, and it would not ship v0.1. The tree meanwhile did ship: the atlas is live,
the database is loaded, and the last three commits added a derived projective
family and characteristic-class queries — work the map rules out of scope.

That left the repository in a state no one could review: 85 commits on
`spike/session-1` and none on `main`, a tracked `spikes/` tree of 33 files and
690 MB of Astro and Next build output, two source files over the 500-line rule,
and a map whose destination described a plan that had already been overtaken.

The decision is what survives, in what shape, and how it reaches `main`.

## 1. What lands

The deployed tree lands as it stands, including the 14 derived projective spaces
and the characteristic-class query block. They are tested, deployed and coherent,
and culling them would make the repository disagree with the live site while
discarding verified work.

This is recorded as a **scope change**, not as if the map had always included it.
ADR 0010 is the decision for the derived family; the map's closing note says the
tree carries post-plan work.

## 2. The landing vehicle

A fresh `v0.1` branch cut from `main`, carrying the final tree as a single commit,
and one pull request. The review unit is the tree, not the archaeology: the
decisions already live in ADRs, meeting notes and the working documents, and a
85-commit replay would ask a reviewer to re-derive them.

`spike/session-1` is kept as history, and its eight local commits were pushed to
`origin` before the branch was cut. It is not merged.

## 3. The spikes are deleted

`spikes/frontend-astro/` and `spikes/frontend-next/` were tracked prototypes,
including their build output. They did their job: the frontend decision is ADR
0006 and the research note. They are removed at cutover and the budget does not
count them.

`dist/atlas.html` stays. It is 19 MB and looks like an artifact, but it is the
`catalogue_source` recorded by the corpus projection, so deleting it would break
the provenance of the records that name it.

## 4. The layout is ratified as built

`app/` pages · `lib/` corpus reader, formatters, product square · `worker/` the
query API · `schema/` the DDL · `scripts/` projection, derivation, import, checks
and the delta guard · `tests/` · `corpus/` the import source · `docs/` ADRs,
architecture, meetings. Root documents: `GLOSSARY.md`, `WORKSTATE.md`,
`CHANGELOG.md`, `CONTRIBUTING.md`, `README.md`, `AGENTS.md`.

The repository keeps the name `homology-db`. The old `homology_db` package was
already removed from the tree; there is nothing to fold in.

## 5. The line budget is a check, not a custom

No hand-written source file over **500 lines**; the total hand-written source
budget is **10,000 lines**. `scripts/line_budget.py` enforces both, in CI and as
`npm run budget`.

Scope: `app/`, `lib/`, `worker/`, `scripts/`, `tests/`, `schema/`, counting
`.ts`, `.tsx`, `.py`, `.sql` and `.css`.

Two files broke the rule and were split before landing:

- `scripts/projective_rule.py` (549) became `projective_topology.py` (groups,
  ring), `projective_steenrod.py` (operations, characteristic classes) and a
  174-line `projective_rule.py` that assembles the document. The public rule is
  unchanged; `tests/test_projective.py` still checks it against the six computed
  records.
- `scripts/project_cohomology_tables.py` (503) gave up the reviewed name table to
  `scripts/classical_name_map.py` (66), leaving the projector's mechanics.

## 6. What the budget does not cover

Corpus JSON, the corpus manifest, `out/`, `.next/`, the docs, the generated
`docs/architecture/file-map.html`, and the deleted spikes. A file that is mostly
data belongs in `corpus/`; a file that is mostly mechanics should be split.

## 7. Consequences

- `main` gains the deployed tree in one reviewable commit; `spike/session-1` is
  history and stays pushed.
- The 500-line rule is enforced, so it cannot decay into a convention.
- The map closes as delivered after this ticket, and the next destination — the
  trust layer — is charted as a new map rather than redrawing this one.

## What would reverse this

- A reviewer asks for the commit history: the branch is a squash, and
  `spike/session-1` holds the original series.
- The derived projective family is later judged out of scope for v0.1: it has its
  own ADR and can be removed without touching the landing decision.
- The budget proves too tight for a legitimate file: raise the per-file limit by a
  new ADR rather than landing an exception.
