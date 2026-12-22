# Homology DB

Preserve mathematical provenance and explicit uncertainty. Never turn absent data
into a mathematical zero, silently merge models, or overwrite a corrected assertion.

Keep changes small and commit by coherent scope. Treat UI and CW-complex rendering
as deferred unless a current ticket explicitly brings them into scope.

## Start here

Read `GLOSSARY.md`, `docs/architecture/change-framework.md`,
`WORKSTATE.md`, and `docs/agents/resume-protocol.md` before goal work. If
`WORKSTATE.md` names an active Wayfinder map, read that too. Every change uses
the change framework and declares its UI implications.

## Record checks

The import/CI record consistency checks live in `scripts/ring_checks.py` and
`scripts/record_checks.py`; every named check is registered in `CHECK_NAMES`
and documented in `docs/architecture/record-checks.md`.
`tests/test_record_checks.py` fails if the registry and that table drift, and
the import gate rejects an unknown check. When adding, renaming or removing a
check, update `CHECK_NAMES`, the table in `docs/architecture/record-checks.md`,
and the Trust page summary (and ADR 0016 if scope changes).

## Agent skills

### Issue tracker

Issues live in GitHub Issues. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default Pocock triage roles. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context repository with a root `GLOSSARY.md` and system-wide ADRs under
`docs/adr/`. See `docs/agents/domain.md`.
