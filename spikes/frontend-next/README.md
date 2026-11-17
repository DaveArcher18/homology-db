# Next.js frontend spike

Status: throwaway probe. Not production code.

Candidate B: Next.js 16 App Router with React Server Components, hand-ported
shadcn/ui components, and the Vercel UI SDK beta for one composite widget.
Built as a fully static export.

The question this spike answers: does the app-router model buy enough for a
content-first atlas to justify its client JavaScript and build cost?

## Run it

```sh
cd spikes/frontend-next/app
npm install
npm run dev        # http://localhost:3000
npm run build      # typechecks, then exports to out/
python3 -m http.server 4322 --directory out
```

`npm run build` rewrites `tsconfig.json` on the first run (`jsx: react-jsx`,
adds `.next/dev/types`). That is Next's normal behaviour, not a spike bug.
`node_modules/`, `.next/`, `out/`, and `next-env.d.ts` are ignored.

Static export sets `trailingSlash: true`. Without it, `out/search.html` is only
reachable as `/search.html` on a plain file server, and `/search/` returns a
directory listing.

## What is built

The same four surfaces as the Astro candidate, over the same fixture:

| Route | Rendering |
| --- | --- |
| `/` | Server component, static HTML |
| `/search` | Client component: text search, family/dimension/coefficient/torsion filters, URL state |
| `/query` | Client component: degree + coefficient + torsion query, URL state, result table |
| `/spaces/:id` | 20 static pages; homology matrix, 12 ring records, Completeness region, Models, Evidence |

Screenshots: `screenshots/search.png`, `screenshots/query.png`,
`screenshots/detail-torus.png`.

Unlike the Astro detail page, every page here loads the App Router runtime and
shared chunks even when the page itself is static.

## Measured

Same machine, same fixture, warm Turbopack cache.

| Metric | Value |
| --- | --- |
| Source files (`.ts`, `.tsx`) | 17 |
| Lines of source | 1,419 |
| Static pages built | 26 (home, search, query, 20 detail, 404, icon) |
| `npm run build` (warm) | 3.16 s |
| TypeScript step inside build | ~1 s warm (9.1 s on first run) |
| `out/` size | 4.7 MB |
| JS on `/search` | 620 KB raw / 192 KB gzip |
| JS on `/spaces/torus:2` | 564 KB raw / 173 KB gzip |
| Dependencies / dev dependencies | 10 / 4 |

The 4 MB fixture is copied into `app/src/data/atlas-fixture.json` and imported
at build time, same caveat as the Astro spike: production should read the
projected atlas document.

## What worked

- **Typechecking is part of the build.** `next build` failed on a UI SDK prop
  type that Astro only caught via a separate `astro check`. One command, no
  extra CI wiring.
- **File-system routing and `Link` are low-ceremony.** Search results navigate
  with client-side transitions and shared chunks, without configuration.
- **Static export is a real deployment target.** `out/` can go to Cloudflare
  Pages, S3, or any static host; there is no Node server to run.
- **The server/client boundary is explicit.** `"use client"` marks the two
  interactive explorers; everything else stays a server component.
- **`notFound()` and the generated 404 page** give a correct unknown-space
  behaviour for free.

## Pain points

1. **Percent-encoding bug in static params.** Space ids contain colons
   (`torus:2`, `lens:5:3:1-1`). `generateStaticParams` emits `torus:2`, but the
   router handed the page the encoded `torus%3A2`, so `spaceById.get(id)`
   missed and every detail page rendered the 404 boundary. The fix was
   `decodeURIComponent(id)` before lookup. Astro's `getStaticPaths` did not have
   this problem. This is exactly the kind of defect only a runtime check finds.
2. **`trailingSlash` coupling.** Static export plus a plain file server needs
   `trailingSlash: true`; without it, local verification is misleading because
   the app somehow still renders at `/search.html`. A real host would hide this,
   but the spike should not depend on host-specific rewrites.
3. **A default favicon 404 survives export.** `src/app/icon.svg` had to be added
   to get a clean console. Static export does not synthesise one.
4. **Params are async in Next 16.** `params` is a `Promise`; forgetting `await`
   is a type error, not a silent bug, but it is new API surface for a spike.
5. **The UI SDK slot wrapper rejects `className`.** Same failure as Astro,
   which confirms the problem is in the beta's slot typing rather than the
   framework: `parts.Root` needs a wrapper `<div>` for layout.
6. **Everything interactive becomes a client bundle.** The search page is 620
   KB of JS because the router plus React plus the explorer all ship together.
   Caching makes repeat navigation cheap, but first load on a slow connection is
   the cost.
7. **Next rewrites the repository's `tsconfig.json`.** It adds
   `.next/dev/types/**/*.ts` and switches `jsx`. Acceptable, but it means the
   build mutates tracked config.

## Recommendation

Do not choose Next.js for the atlas as it exists today.

Next is the better tool when the product is an application: authenticated
editing, server actions, sessions, drafts, concurrent review. None of those are
current scope. For a read-heavy catalogue, the measured cost is 2.6x the
JavaScript on the one interactive page and a full router payload on pages that
are otherwise static.

Choose Next instead if the roadmap commits to an editor with server-side
mutations and one app-wide client state. In that case the App Router's
server/client split and server actions are worth the payload.

This recommendation is provisional. It is based on 20 spaces and one fixture;
see `../README.md` for the side-by-side and the open decision.
