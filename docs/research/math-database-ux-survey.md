# Mathematical database UX survey

Date: 2026-11-17

Status: primary-source survey by inspection of live pages. Answers ticket #26.
Feeds the v0.1 product surface; it does not decide the framework or the schema.

Products examined: **MathBases.org**, **LMFDB**, **π-Base**, **KnotInfo**. All four
were fetched on 2026-11-17. Claims are what the fetched HTML actually contained;
where a page rendered poorly to a non-JS reader, that is recorded as such rather
than reported as a defect.

## Why these four

- **MathBases** is the index of mathematical databases, so it shows what a
  catalogue of catalogues chooses to record.
- **LMFDB** is the closest mature product: labelled objects, invariant tables,
  related objects, downloads, and a large search form.
- **π-Base** is the closest product *in this subject area*: a community database
  of topological spaces with per-space properties and per-property sources.
- **KnotInfo** is the closest product in *shape*: a table of invariants per object,
  where every value is qualified by which flavour of the invariant it is.

## MathBases.org

<https://mathbases.org/>

One flat table: `Info | Sort Key | Name | References | Area | Tags | Description`,
with each row linking to `/d/<slug>`.

Observed decisions:

- **A database record is metadata only.** No values, no invariants. The unit is
  "where the data lives and who made it", with people, papers, and links as
  first-class fields.
- **Classification is two cheap axes**, `Area` and `Tags`, not a hierarchy.
- **Provenance is the product.** Every row shows authors and papers; that is the
  thing being curated.
- **Dead entries are kept and labelled** — several rows say "no longer online"
  rather than disappearing.

What it does badly, or at least debatably:

- **`Sort Key` is exposed as a column.** An internal ordering decision leaks into
  the reader's table.
- **No values means no uncertainty story.** There is nothing to be incomplete
  about, so the product never has to solve the problem this atlas has.

## LMFDB

Object page examined: <https://www.lmfdb.org/EllipticCurve/Q/11/a/1>

Anatomy, in reading order:

1. Breadcrumb: `Elliptic curves over Q → 11 → a → 1`.
2. Identity line: "Elliptic curve with LMFDB label 11.a1 (Cremona label 11a2)" —
   the canonical label plus a second community label.
3. A **Properties** table of labelled rows: Label, Conductor, Discriminant,
   j-invariant, CM, Rank, Torsion structure.
4. **Related objects**, as links: isogeny class, minimal quadratic twist, all
   twists, base changes, L-function, modular form.
5. **Downloads**: q-expansion to text, all stored data to text, and
   tool-specific commands (Magma, Oscar).

Observed decisions:

- **The label is the identity and the URL.** `11.a1` is stable, citable, and
  composes into deeper paths.
- **Two labels coexist** (LMFDB's and Cremona's), shown together, not merged.
- **Related objects are typed links, not prose.**
- **Downloads are generated per row**, including runnable commands for external
  computer algebra systems.

What it does badly, or at least debatably:

- **The Properties table has no per-row source.** Provenance is carried at the
  page level ("Knowledge" links), so a reader cannot ask "who computed *this*
  rank?" from the table.
- **Related objects is a flat list** mixing very different relations
  (isogeny, twist, base change, L-function), so the reader must already know the
  mathematics to know which link matters.
- Observed in the fetched HTML: an inline base64 PNG chart, which inflates the
  document for anyone not viewing it.

## π-Base

Search: <https://topology.pi-base.org/spaces>. Space page:
<https://topology.pi-base.org/spaces/S000001>.

Observed decisions:

- **Search is a formula language**, with text and formula modes:
  `compact + connected + t_2 + ~metrizable`.
- **Named example queries are offered to newcomers**: "All Non-Metric Continua",
  "A Common Non-Theorem", each with its formula shown. This is the single
  cheapest onboarding affordance found in the survey.
- **Space pages are tabbed**: Properties, Theorems, References.
- **Every property row carries its own source**, as a `Value | Id | Name | Source`
  table — exactly the per-value provenance LMFDB lacks.
- **A citable form is printed on the page**, with the access date.
- **Data and software licences are stated separately** (CC-BY for data, MIT for
  the site).

What it does badly, or at least debatably:

- **The formula language requires knowing property slugs**, so beginners must
  read the docs before they can compose a query. The named examples mitigate
  this but do not remove it.
- The fetched HTML printed a citation URL of `http://sveltekit-prerender/spaces`
  — a prerender host leaking into reader-facing text. Recorded as observed, not
  as a general claim about the product.
- The space page's property table rendered with empty label cells in the fetched
  HTML. This is probably a JS-rendering artefact rather than a real UI bug;
  **could not verify** in a real browser, so it is not counted against them.

## KnotInfo

<https://knotinfo.org/>

Observed decisions:

- **An invariant is a first-class object**, with its own description page
  (`descriptions/<name>.html`), reachable from the column that shows it.
- **Values are grouped by theory and context**, not alphabetically: 3D
  presentations, 3D numeric, positivity, 4D numeric, polynomial, knot homology,
  hyperbolic.
- **Qualification is carried in the group heading**: "4D Numeric Invariants
  smooth unless indicated algebraic (Alg.) or topological (Top.)", with the
  qualifier repeated in each affected column name.
- **The reader chooses the columns** from a checkbox matrix, so no single page
  carries the whole invariant set.
- **Bulk download is a first-class action**, not an afterthought.
- **`hide/show` for infrequently used invariants** lets the same page serve
  beginners and specialists.

What it does badly, or at least debatably:

- **The column chooser is a wall of roughly a hundred checkboxes**, with no
  search and no "common set" preset.
- **The qualifier lives in the group heading**, so a reader who lands mid-page
  can miss whether a value is smooth or topological.

## Decisions worth copying, adapting, or rejecting

| Decision | Verdict | Why | v0.1 question it affects |
| --- | --- | --- | --- |
| Per-value provenance on each row | **Copy** | π-Base does it; the alternative (page-level provenance) makes "who computed this?" unanswerable | Data contract, space page anatomy |
| Qualification as a visible axis, in the column header and the URL | **Copy** | KnotInfo shows the cost of burying it in a heading; our coefficient and convention are the same problem | Query surface, space page |
| Stable human-readable labels as identity | **Copy** | LMFDB and π-Base both use citable IDs; `torus:2` already fits | Data contract, routing |
| Named example queries on the search page | **Copy** | π-Base's cheapest onboarding win; no schema cost | Query surface |
| Grouping by theory/context rather than alphabetically | **Copy** | KnotInfo and MathBases both do it; homology over different theories is the same shape | Space page anatomy |
| Downloads, including external-tool commands | **Adapt** | LMFDB's Magma/Oscar links are excellent, but v0.1 can start with a JSON/CSV download of the visible table | Query surface, provenance |
| A flat filterable index instead of a browse taxonomy | **Copy** | MathBases handles a much larger catalogue this way; 194 spaces need no taxonomy | Landing page |
| Explicit "no longer online" labels for dead records | **Copy** | Honest absence, which matches this project's non-negotiables | Provenance |
| Formula query language | **Reject for v0.1** | It is the pattern language already ruled out of scope; revisit after practitioner interviews | Out of scope |
| Column-chooser matrix | **Reject for v0.1** | KnotInfo's wall of checkboxes is the failure mode; a fixed table is clearer at 194 spaces | Space page |
| Exposing internal sort keys | **Reject** | MathBases leaks an implementation detail into the reader's table | Data contract |
| Page-level provenance only | **Reject** | LMFDB's weakest point, and directly against this project's rule that provenance stays per assertion | Data contract |

## Could not verify

- Whether π-Base's space page renders its property labels correctly in a real
  browser. The fetched HTML had empty cells; this is likely JS rendering.
- How any of these products behave on narrow screens; none was checked in a
  browser at mobile width.
- Whether LMFDB publishes per-value provenance anywhere behind the "Knowledge"
  links. Only the object page was inspected.
- Whether MathBases records a schema or API for its own index. Only the home page
  was inspected.
- KnotInfo's behaviour when a value is unknown or not computed; no such row was
  inspected.

## What this survey changes in the plan

Two things are cheap and clearly worth adding to v0.1, independent of the
framework decision:

1. **Named example queries** on the search page, each showing its filters as a
   URL. This turns an empty form into a demonstration.
2. **A per-row source link** in every homology table, not just a provenance
   section at the bottom.

One thing is confirmed as a bad idea for now: a formula or pattern language. It
is the right end state, and π-Base shows it works, but it needs practitioner
interviews first — which is already the plan.
