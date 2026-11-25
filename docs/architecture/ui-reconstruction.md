# Reconstructing the old atlas UI in Next

The old `atlas.html` was a better-looking site than what replaced it. This note
records what it was, what the new site is missing, and how to carry it over.

Reference screenshots: `docs/ui-reference/old-home.jpeg`,
`old-spaces.jpeg`, `old-space-rp4.jpeg`, `old-glossary.jpeg`.

## What the old UI was

A single self-contained page, hash-routed (`#home`, `#spaces`, `#space=<id>`,
`#glossary`), with one ~74 KB stylesheet. No framework, no runtime math library.

**Design tokens** (light; dark is a full second set under `[data-theme="dark"]`
plus `prefers-color-scheme`):

| | |
| --- | --- |
| page / surface | `#f4f7fa` / `#ffffff` |
| text / muted | `#1b2733` / `#576574` |
| border | `#d5dfe8`, strong `#9eacb9` |
| accent | `#285b84`, strong `#17466d`, soft `#e4eff7` |
| serif | Charter, Bitstream Charter, Iowan Old Style, Palatino, Georgia |
| sans | Inter, system-ui |
| mono | SFMono-Regular, Consolas |
| width | content `82rem`, reading `64rem`, measure `68ch` |
| radius | `0.42rem` |

**Math** is not KaTeX or MathJax. It is a build-time TeX-to-unicode renderer:

```html
<span class="space-title-math" data-tex="\mathbb{R}P^{4}"
      aria-label="Real projective space ℝP⁴" role="math">
  <span class="math-visual" aria-hidden="true">ℝP<sup>4</sup></span>
</span>
```

So `\mathbb{R}` → `ℝ`, `^{4}` → `<sup>4</sup>`, `\oplus` → `⊕`. Zero JavaScript,
accessible, and the original TeX is kept as provenance. This is cheap to port and
is the reason the old page looked typeset.

**Components worth keeping:**

- header: `H∗` mark, title and subtitle, "Request a space", theme toggle;
- tab nav (Home / Spaces / Glossary / About);
- breadcrumb, then a hero with the TeX title and a one-line summary;
- **coefficient selector** with "Compare coefficients";
- two side-by-side group tables (Homology / Cohomology), degree as a row;
- collapsible sections (`<details>`) for coverage, cup-product table,
  generators & relations, sources;
- Spaces index: search box, "194 spaces · 18 families", family cards with counts;
- footer: "Unknown, missing, and not-computed states are never treated as zero."

## What the new site lacks

Everything above. It has correct data and none of the presentation.

## The blocking gap: catalogue fields

The old page's summary, dimension, family and aliases do **not** come from the
upstream records. They come from the atlas, and the projection deliberately took
only `id`, `name`, `slug` and `citations`:

| field | old page use | in corpus today |
| --- | --- | --- |
| `summary` | hero paragraph | ✗ |
| `properties.dimension` | "Dimension 4" | ✗ (we have `complex.dimension`, sometimes null) |
| `aliases` | search, "RP4" | ✗ |
| `taxonomy.family` | breadcrumb, family cards, 18 families | ✗ |
| `taxonomy.tags` | filters, badges | ✗ |

`dist/atlas.html` is now frozen and deleted after the rebuild, so **these fields
must be captured before it goes**. That is step 0 and it is cheap: one more field
block in `scripts/project_cohomology_tables.py`, then a re-import.

## Decision

**Port the design, not the code.** Rebuild the components in React against the
ported tokens, and keep the old CSS values rather than inventing new ones. The old
page's logic (families, hash routing, client-side rendering of 194 records) is not
worth keeping; its visual language is.

Three levels of fidelity:

1. **Faithful port (recommended).** Tokens, type scale, header/nav, hero,
   coefficient switcher, side-by-side tables, collapsibles, family cards, search,
   theme toggle. Then Steenrod and query in the same language.
2. **Restyle only.** Adopt tokens and typography, keep the current layout. Cheaper,
   but the page still will not read like the atlas.
3. **Full port.** Also restore the glossary page and the spectra preview. More
   than v0.1 needs; defer.

## Port order

0. **Catalogue pass** — add `summary`, `aliases`, `family`, `tags`, `dimension` to
   the projection; re-import; verify 198 rows.
1. **Design system** — port tokens, type scale, layout, tables, cards,
   collapsibles, theme toggle into `app/globals.css` and small components.
2. **Shell** — header, nav, breadcrumb, footer.
3. **Spaces index** — search box and 18 family cards (families from the corpus).
4. **Space page** — hero, coefficient selector, two group tables, collapsibles,
   **cup-product table** (the 27,000 stored products).
5. **Steenrod** — same language: per prime, class list, operation tables, zero
   images written as `0`, provenance line.
6. **Query** — form over the Worker's filter grammar, results as space cards.
7. **Cleanup** — delete `dist/atlas.html`, `static_atlas/` remnants, `spikes/`.

## Decisions (2026-11-25)

1. **Faithful port**, best effort. Tokens, type scale, shell, hero, coefficient
   selector, side-by-side tables, collapsibles, family cards, search, theme toggle.
2. **Families: corpus only (option A).** `family`, `family_label`, `tags` live in the
   corpus and are rendered statically. They are not in D1, so the query UI cannot
   filter by family. Revisit (option C, `families` + `space_families`) when a query
   needs it.
3. **Unicode math**, as the old page did: `data-tex` in the corpus, converted at
   build time to unicode and `<sup>`/`<sub>`, with the plain form as `aria-label`.
   KaTeX is a future option if fractions or big operators appear.
4. **Coefficient selector**, client-side over data already in the page. No queries.

## What the port cannot recover

The old hero sentence ("ℝP⁴ is the space of real lines through the origin in real
5-dimensional space") was **generated** by the deleted pipeline from per-family
templates. It is not in the atlas data and not in the corpus. The page shows the
atlas `summary` field instead, which is a different sentence. Recovering the old
text means writing family description templates — new work, not a port.

Families are 19 in the corpus; the browse grid shows 18, excluding the `point`
singleton, matching the old page.
