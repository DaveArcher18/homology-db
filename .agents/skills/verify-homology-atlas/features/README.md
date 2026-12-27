# Homology Atlas verification map

This directory is the maintained source for verifying the user-facing behavior
of Homology Atlas. Read the index before driving, then use the matching feature
file as the recipe.

## Baseline preconditions

- Start from a clean checkout with dependencies installed (`npm ci`).
- Build the static site with `npm run build`; the helper serves `out/` at
  `http://127.0.0.1:8793/` unless `HOMOLOGY_VERIFY_PORT` is set.
- Run `.agents/skills/verify-homology-atlas/bin/verify-homology-atlas start`
  and require `doctor` to pass before driving.
- Use a fresh browser tab for each run; record the route and viewport.
- The static server does not provide the Worker API. Do not run a query against
  production because `/api/usage` writes to `FEEDBACK_DB`.

## Driving conventions

- Start each recipe from the baseline state unless its preconditions say
  otherwise.
- Prefer route paths, hrefs, accessible names and visible text over DOM
  position.
- Use real browser clicks and fills; do not inject state to make a check pass.
- Re-open or reload the route when a test needs a clean page state.

## Proof and skip reporting

- Capture the user action and resulting state, not only the final screen.
- Save screenshots and text/ARIA observations under
  `.wrangler/verification/<run-id>/`.
- Record the feature ID, route, viewport and entry point with every artifact.
- Report an unreachable path with the attempted action and unmet precondition.
- Do not report a skipped browser path as verified through static HTML alone.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the
user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with browser` starts with `Preconditions:` and pairs each user
   action with an exact browser call and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep implementation details out of the map. Name only user paths, stable
handles, required state, commands and observable proof.

## Features

- [Home and discovery](./home.md) covers the primary entrances, query
  discoverability, examples, and footer-only MCP link.
- [Connect an agent](./connect.md) covers the local one-prompt install, remote
  endpoint copy and manual/client notes.
- [Query builder](./query.md) covers example placement, adding conditions,
  shareable URL state and the static-server boundary.
- [Spaces search](./spaces.md) covers name/id/alias search, empty state and
  browse-group navigation.
 - [Rendered mathematics](./math.md) covers visible Unicode math, the
   client-selected theory panels, the `HF_3` Bockstein label and the full
   rendered LaTeX sweep.
- [Spectral sequence preview](./preview.md) covers label/symbol modes, mobile
  chart scaling, differential arrows and compiling exported LaTeX.
