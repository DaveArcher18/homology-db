---
name: verify-homology-atlas
description: Drive the static Homology Atlas site in a real browser to verify pages, copy, links, math typesetting, query building, spaces search, themes and responsive states. Use for UI, copy or math changes and before shipping.
---

# Verify Homology Atlas

## Launch

From the repository root:

```sh
npm run build
.agents/skills/verify-homology-atlas/bin/verify-homology-atlas start
```

The helper serves the static export at `http://127.0.0.1:8793/` and keeps its
pid and log under `.wrangler/`. Set `HOMOLOGY_VERIFY_PORT` to use another port;
concurrent runs must use different ports. Ready means the helper reports
`verify server ready` and the doctor passes.

Teardown — stop only the server this run started:

```sh
.agents/skills/verify-homology-atlas/bin/verify-homology-atlas stop
```

This launch serves the static site only: pages, client-side search, query-builder
state, and copy buttons. `/api/query`, `/api/feedback`, `/api/usage` and `/mcp`
need the Worker. Do not run the query against production from this skill:
`/api/usage` writes to `FEEDBACK_DB`.

## Doctor

Run this read-only check before driving, especially if anything looks off:

```sh
.agents/skills/verify-homology-atlas/bin/verify-homology-atlas doctor
```

It checks `out/index.html`, the tracked pid, port ownership through the helper
and an HTTP response containing `Homology Atlas`.

## Drive

Use the agent's browser tool against the URL printed by the helper. In this omp
harness, open a tab with `eval` (JS):

```js
const tab = await browser.open({ name: "verify-atlas", url: "http://127.0.0.1:8793/", app: "own", viewport: { width: 1280, height: 900 } });
await tab.waitForText("Homology Atlas");
```

Use stable selectors from the feature map: route paths, link hrefs, accessible
button names (`aria/Copy prompt`), the Spaces searchbox name and visible text.
Prefer real clicks and fills. Do not use page scripts to synthesize hidden
state or mark a command complete. Capture the action and the resulting state.

## Evidence

Create `.wrangler/verification/<run-id>/` and keep it outside cleanup. For each
user path capture:

- a full-page screenshot (`tab.screenshot({ fullPage: true })`) showing the
  route and resulting state;
- a text or ARIA observation (`tab.extract()` or `tab.evaluate` for exact
  labels/URLs) supporting the screenshot;
- the route and entry point used in the filename or a short note.

For copy buttons, assert the visible change to `Copied` and the copied value
where the browser permits. For a link, assert the destination URL after the
click, not only that the link exists.

For any page or change that renders mathematical notation, run the
[`rendered mathematics`](features/math.md) checks after the normal flow. The
focused Bockstein regression switches `four-manifold-cp2-sum-cp2` to `HF_3`
and requires `β (3 classes)` with no raw TeX. Before shipping a math or
typesetting change, run the full rendered sweep over every sitemap route and
`#theory` option. Static HTML checks cannot see client-selected theory panels.

## Cleanup

Stop the helper-started server with the command above. Never kill by process
name. Keep `.wrangler/verification/` artifacts; remove only your own scratch
files.

## Helpers

- `.agents/skills/verify-homology-atlas/bin/verify-homology-atlas start [--build]` — start the static server; builds only with `--build` or when `out/index.html` is absent.
- `.agents/skills/verify-homology-atlas/bin/verify-homology-atlas doctor` — read-only readiness check.
- `.agents/skills/verify-homology-atlas/bin/verify-homology-atlas stop` — stop the tracked server.

The maintained feature recipes are in [`features/README.md`](features/README.md).
The rendered mathematics recipe is in [`features/math.md`](features/math.md).
