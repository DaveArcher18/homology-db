# Frontend framework for v0.1

Date: 2026-11-17

Status: primary-source research plus local measurement. Answers ticket #18.

Candidates: **Astro 7.4.12 with React 19.3.1 islands** and **Next.js 16.4.6 App
Router with `output: 'export'`**. Versions are those installed in the two spikes,
not the newest published.

Decision order set by David, applied strictly:

1. easiest to maintain and extend, especially by an AI agent
2. cheapest to host on Cloudflare's free tier
3. most performant in the browser

Plus one gate: the choice must not rule out a later interactive CW-complex
renderer.

Every claim below is marked **measured**, **documented**, or **inference**.

## Recommendation

**Next.js 16 App Router, static export.**

Astro wins the browser metric outright and is the better fit for the *shape* of
this site. Next wins the criterion that was ranked first, and the margin there is
wider than Astro's margin on speed.

What decides it is not taste: Next ships first-party machinery aimed exactly at
the dominant risk, which is an agent writing code against an API it only
half-remembers. Astro's equivalent support exists but is thinner and depends on a
network service.

The recommendation carries a guardrail, because Next's advantages are partly
undermined by the static-export mode this project needs — see
[Hosting](#priority-2--cheapest-to-host).

Confidence: **medium-high on the ranking as stated, medium on the outcome**, since
the evidence measures documented tooling rather than observed defect rates in
this repository. The honest summary is that the framework is second-order: the
500-line rule, one-job modules, ADRs, and a real test suite will decide whether
this codebase is maintainable long before the framework does.

## Priority 1 — easiest to maintain and extend

### First-party support for coding agents

| Capability | Next.js 16 | Astro 7 |
| --- | --- | --- |
| Version-matched docs shipped inside the package | **Yes** — `node_modules/next/dist/docs/`, from 16.2 | **No** |
| Managed instructions block written into `AGENTS.md` | **Yes** — `next dev` creates and maintains it, from 16.3 | **No** |
| Upgrade driven by an agent, with migration guides staged | **Yes** — `next upgrade --agent` | **No** |
| Codemods for version upgrades | **Yes** | **No** |
| Current docs available to an agent over MCP | Yes — dev-server MCP at `/_next/mcp`, exposes routes, logs, compile errors | Yes — docs-only MCP at `https://mcp.docs.astro.build/mcp`, backed by kapa.ai |
| Structured error output aimed at agents | Yes — per-error pages plus a "Copy prompt" fix menu | Partial — error reference pages, no agent-shaped fix prompts |
| Dev server friendly to a blocked terminal | Lock file with URL and PID | Background mode with lock file and `/_astro/status` health endpoint |

Sources: Next.js [AI Coding Agents](https://nextjs.org/docs/app/guides/ai-agents),
[Upgrade with a coding agent](https://nextjs.org/docs/app/guides/upgrading/agent-upgrade),
[MCP server](https://nextjs.org/docs/app/guides/mcp); Astro
[Build with AI](https://docs.astro.build/en/guides/build-with-ai/).
All **documented**.

The asymmetry that matters most is the first two rows. An agent working in a Next
project is told, in the repository, that its training data is stale and where the
correct version's documentation lives. An agent working in an Astro project has to
choose to consult an MCP server and trust a third-party index. Astro's own guide
opens by acknowledging the failure mode: "some may use older APIs and may not be
aware of newer features or recent changes to the framework."

### Recurring upgrade burden

| | Astro | Next.js |
| --- | --- | --- |
| Current major | 7 | 16 |
| Majors with written upgrade guides | v1–v7 | v14, v15, v16 |
| Versioning policy | Semver; deprecations announced in minors; experimental flags explicitly exempt | Semver with codemods and agent-driven upgrades |
| Support window | Security fixes only, one previous major | Not documented as a fixed window in the pages read |

**Documented.** Astro's policy is clearly stated on
[Upgrade Astro](https://docs.astro.build/en/upgrade-astro/). Next's is expressed
through tooling rather than a support table. Neither is a problem for a project
that pins versions and upgrades deliberately. Next's edge is that the upgrade
itself is a command an agent can run and verify; Astro's is a guide a human reads.

Counterweight, and it is real: Next has more majors, more frequently, and each one
has breaking changes. Astro 7 versus Next 16 is not a like-for-like comparison of
churn, because Next has been through more transitions (Pages Router to App Router,
the caching model) in the same period.

### Conceptual surface

**Inference**, based on the documentation of each.

- Astro: `.astro` components, pages, layouts, and `client:*` directives. A static
  page is the default state; interactivity is the exception you opt into.
- Next: Server Components versus Client Components, the `'use client'` boundary,
  and a caching model (Cache Components, `use cache`) that is being actively
  changed. In static export much of the caching machinery is inert, but the
  boundary rules still apply and still produce errors.

For a read-only site with two or three interactive widgets, Astro's model is
smaller and its default is the behaviour we want. That is a genuine advantage in
the "maintainable" column that partly offsets Next's tooling advantage.

### Type checking

- Next typechecks inside `next build`. A type error fails the build.
- Astro typechecks only when `astro check` is run, which is a separate command and
  was not wired into the spike's build by default.

**Measured** in the spikes: Astro's build passed a `key` prop on a `Badge` inside
an `.astro` page; only `astro check` caught it. That is a concrete example of the
framework's default gate being weaker. The mitigation is trivial — run
`astro check` in CI — but it is a thing a person must remember to configure.

The mirror-image defect was found in the Next spike: static params containing
colons arrived percent-encoded, so every detail page rendered the 404 boundary.
`next build` typechecked it happily; only runtime verification caught it. Neither
framework catches everything, and both failures were caught by the same practice:
verify at runtime, not just at build.

### Extension cost

**Measured**, same fixture, nearly the same result:

| | Astro | Next.js |
| --- | --- | --- |
| Source files | 16 | 17 |
| Lines | 1,375 | 1,419 |
| Dependencies / dev dependencies | 11 / 4 | 10 / 4 |

The two implementations are close enough in size that "less code to maintain" does
not discriminate. The Next version is marginally larger and ships far more
JavaScript, but the authored surface is the same order of magnitude.

## Priority 2 — cheapest to host

**Both are free on Cloudflare, and the cost is identical.** Both emit a folder of
static files; Cloudflare's free tier does not meter static asset requests
("Requests to static assets are free and unlimited"), and both fit far inside the
20,000-files-per-version and 25 MiB-per-file ceilings. See
`docs/research/cloudflare-d1-limits-v0.1.md`.

The host-ability difference is not price, it is **what static export takes away**:

- Next's static export explicitly does not support `redirects`, `headers`,
  `rewrites`, ISR, Server Actions, cookies, Draft Mode, or dynamic routes without
  `generateStaticParams` (**documented**,
  [Static Exports](https://nextjs.org/docs/app/guides/static-exports)).
- Astro's static build does support config-level `redirects`, emitted as
  `<meta http-equiv="refresh">` pages when no adapter is installed (**documented**
  in the installed 7.4.12 type definitions and the configuration reference).

This matters for exactly one planned thing: the cutover away from the current
GitHub Pages URL. With Next, redirects must live in Cloudflare configuration
rather than the repository. With Astro, they can live in the repo. Neither is
disqualifying — Cloudflare redirect rules are free — but Next pushes one more
piece of behaviour out of the reviewable codebase.

Second consequence: on the free tier, a Worker route under `run_worker_first`
returns 429 on overflow instead of falling back to assets. This is orthogonal to
the framework, but it argues for keeping the site purely static and putting the
D1 query path on its own route rather than in front of assets.

## Priority 3 — most performant in the browser

**Measured** in the spikes, same machine, warm builds, same fixture:

| | Astro | Next.js |
| --- | --- | --- |
| Static pages | 23 | 26 |
| Warm build | ~0.5 s | 3.16 s |
| Output on disk | 1.0 MB | 4.7 MB |
| JS on `/search` | 235 KB → **75 KB gzip** | 620 KB → **192 KB gzip** |
| JS on a space detail page | **0 KB** | 564 KB → **173 KB gzip** |

Astro wins clearly and for a structural reason rather than a tuning one: its
default is to strip all client JavaScript, so a read-only page ships none. Next
prerenders Client Components to HTML but still hydrates the React runtime, so every
route carries the framework. For a corpus of 194 space pages whose content is
tables and provenance, 173 KB gzip per page is pure overhead.

If browser performance were ranked first, this section would decide the question.

## Gate — expressiveness for a later CW-complex renderer

Neither framework rules it out. Both can host an isolated three.js,
react-three-fiber, or D3 component.

- **Astro**: mark the renderer `client:only="react"` and it never runs on the
  server and never ships on pages that do not use it. The rest of the page stays
  zero-JS. The renderer is one island.
- **Next**: the renderer must be a Client Component, and a client-only import
  needs `dynamic(() => import(...), { ssr: false })`. The installed 16.4.6 docs
  are explicit: "`ssr: false` is not allowed with `next/dynamic` in Server
  Components. Please move it into a Client Component." So the pattern is a
  two-file wrapper (a `'use client'` shim whose child is dynamically imported),
  and the app's React runtime is already hydrated regardless.

**Documented** for both. Astro's is the cleaner mechanism for this specific need,
and its zero-JS default means the renderer's weight is contained. Next can do it;
it just costs a wrapper component and inherits the baseline payload.

Verdict on the gate: **pass for both**, with Astro ahead on ergonomics.

## Unknowns

- No measured defect rate exists for either framework under agent authorship. The
  Next.js agent evaluations at <https://nextjs.org/evals> are Vercel's own, on
  Vercel's tasks; they are not evidence about this repository.
- Whether Astro plans version-matched bundled docs or an agent-driven upgrade path
  was not found. Absence of a published plan is not a plan to stay absent.
- Next's static-export support matrix is documented but its long-term priority is
  not: the framework's momentum is toward server rendering and caching, and a
  static export is the least-emphasised mode.
- No load test was run. The browser numbers are bundle sizes and build times, not
  field measurements.

## What would change my mind

1. **A bake-off failure.** If, in the first real slice, an agent using Next
   repeatedly trips on the Server/Client boundary or on features that static
   export forbids, the tooling advantage is not paying for itself.
2. **If the redirect constraint bites.** Needing repository-level redirects for
   the cutover, with no acceptable Cloudflare rule, would put real weight on
   Astro's side.
3. **If Astro ships bundled version-matched docs and an agent upgrade path**
   before the build starts, its smaller conceptual surface plus those tools would
   make it the better answer.
4. **If the audience turns out to be on slow connections.** Astro's 0 KB versus
   173 KB per page is a large, permanent difference for readers on poor networks.
