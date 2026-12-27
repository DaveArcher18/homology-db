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

## Preview checks

| Rule | Enforced by |
| --- | --- |
| Exported LaTeX must compile with the minimal preamble it declares; do not depend on extra packages. | `npm run preview:check` (`prototype/ext-rs/preview/check_exports.mjs`) in CI and locally. |
| Before claiming preview QA, check both cell display modes, both themes, and 320/390/1280 CSS-pixel viewports in a real browser; no horizontal page overflow. | The preview recipe in `.agents/skills/verify-homology-atlas/features/preview.md` and screenshots in `.wrangler/previews/`. |
| Keep preview legends readable: one formula or symbol legend, not repeated fixed-height mini-cells with colliding scripts. | `.agents/skills/verify-homology-atlas/features/preview.md` (`.legend-formula` check). |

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
