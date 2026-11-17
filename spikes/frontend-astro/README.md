# Astro frontend spike

Status: throwaway probe. Not production code.

Candidate A: Astro 7 with React islands, hand-ported shadcn/ui components, and
the Vercel UI SDK beta for one composite widget. Everything is a static build.

The question this spike answers: can a content-first atlas be mostly HTML, with
JavaScript only where a topologist is actually interacting?

## Run it

```sh
cd spikes/frontend-astro/app
npm install
npm run dev        # http://localhost:4321
npm run build
npx astro check    # typecheck; not part of npm run build
```

`npm run build` writes `dist/`. `astro preview` serves it. `node_modules/`,
`dist/`, and `.astro/` are ignored.

## What is built

Four surfaces over the shared 20-space fixture:

| Route | Rendering |
| --- | --- |
| `/` | Static HTML, four example cards |
| `/search` | React island: text search, family/dimension/coefficient/torsion filters, URL state |
| `/query` | React island: degree + coefficient + torsion query, URL state, result table |
| `/spaces/:id` | 20 static HTML pages; homology matrix, 12 ring records, Completeness region, Models, Evidence |

Screenshots: `screenshots/search.png`, `screenshots/query.png`,
`screenshots/detail-torus.png`.

The detail page is the important one. It is server-rendered and ships **0 bytes
of JavaScript**: no hydration, no client router, no runtime data fetch.

## Measured

Measured on this machine with Node 24, warm Vite cache. Sizes are uncompressed
on disk; gzip is what a browser actually downloads.

| Metric | Value |
| --- | --- |
| Source files (`.astro`, `.ts`, `.tsx`) | 16 |
| Lines of source | 1,375 |
| Static pages built | 23 (home, search, query, 20 detail) |
| `npm run build` (warm) | ~0.5 s |
| `npm run build` (`time`, includes npm) | 1.05 s |
| `dist/` size | 1.0 MB |
| JS on `/search` | 235 KB raw / 75 KB gzip |
| JS on `/spaces/torus:2` | 0 KB |
| Dependencies / dev dependencies | 11 / 4 |

The 4 MB fixture is copied into `app/src/data/atlas-fixture.json` and imported
at build time. That is a spike convenience. A production build should read the
projected atlas document from the contract pipeline, not a committed copy.

## What worked

- **Islands kept the boundary honest.** `search.astro` renders static copy and
  mounts one `SearchExplorer` island. The detail page needed nothing.
- **Static paths are straightforward.** `getStaticPaths()` maps every space to
  a page, and the generated route uses the already-decoded space id
  (`/spaces/torus:2/`), including ids that contain colons.
- **`astro check` caught a real bug that the build did not.** `Badge` does not
  accept a React `key` prop in an `.astro` page; `astro build` passed and
  `astro check` failed. Typechecking has to be a separate CI step.
- **Tailwind 4 works without a config file.** One CSS import plus `@theme` for
  the four design tokens.
- **The UI SDK composed cleanly with React.** `definePrimitive`,
  `createParts`, and `createFocusRecovery` produced a search field whose clear
  button moves focus back to the input. The beta typed API is the only friction
  (below).

## Pain points

1. **The UI SDK slot wrapper rejects `className`.** `parts.Root` has no
   `className` in its generated prop type, so layout styling needs a wrapper
   `<div>`. The search field works, but the primitive does not own its layout.
2. **No built-in typecheck.** `astro build` transpiles without checking types.
   Adding `@astrojs/check` and a CI step is mandatory, not optional.
3. **URL state is hand-rolled.** Two islands independently read
   `window.location.search` on mount and `history.replaceState` on change. It
   works (and is verified by loading a URL with query parameters), but a second
   island on the same page would have to coordinate manually. This deserves a
   small shared helper before production.
4. **No client-side transitions by default.** Every navigation is a full page
   load. For a read-heavy atlas this is a feature, not a defect, but it feels
   less app-like than the Next candidate. Astro's View Transitions can be added
   later if desired.
5. **shadcn/ui is copy-paste here.** The CLI expects a React application
   layout; these components are hand-ported (button, card, badge, input) against
   the same CSS variables. That was fine for four components and would need a
   convention before a real design system.
6. **Island props are serialized.** Arrays and objects cross the boundary
   through Astro's serializer, so component props must stay plain data. That is
   already true of the projected atlas data, but it rules out passing class
   instances or functions.

## Recommendation

Choose Astro for the atlas, unless the product becomes an authenticated editor.

Reasons, in measured terms:

- the read-only surface ships 0 KB of JS and is plain HTML;
- the one interactive page ships 75 KB gzip instead of 192 KB;
- a warm build is ~0.5 s and the whole site is 1.0 MB;
- static output is a direct fit for Cloudflare Pages or any object store.

The cost is tooling discipline: a separate typecheck command, a shared URL-state
helper, and a decision about the shadcn/ui port. None of those are architectural
risks.

This recommendation is provisional. It is based on 20 spaces and one fixture.
Before locking it in, build the full 194-space document and confirm that the
detail-page count and build time stay acceptable.
