# How deep do we go? Degrees, coverage, and columns

Written to look at together. The short version: **the schema should have no degree
limit, and the coverage claim is a separate fact from the values.** Where we stop
computing is a corpus policy, not a column definition.

## Three questions that are easy to confuse

1. **Representation** — how degrees are stored.
2. **Coverage** — what the corpus claims to know over a range.
3. **Policy** — how deep we actually compute.

Only the first is a schema question. The second is data. The third is an editorial
decision that can change per space, per source, and over time.

## 1. Representation: rows, not columns

Do **not** put a column per degree. `H_0, H_1, …, H_100` would be a schema that
cannot express a space computed to degree 140, a spectrum with periodic structure,
or a claim at one isolated degree.

Instead: **one row per (subject, theory, coefficient, convention, degree)**. Degrees
are data. The table grows sideways in rows, never in columns.

The current corpus already behaves this way: the sample contains degrees 0 through
8 for different spaces, and nothing in the shape assumes a maximum.

## 2. Coverage: what is known, stated explicitly

Coverage is a claim attached to a group of rows, with two numbers and a basis:

```json
{
  "kind": "complete_finite_cw",
  "computed_through_degree": 0,
  "upper_vanishing_starts_at": 1,
  "detail": "Complete for this finite CW space; zero above degree 0."
}
```

Two kinds of coverage exist in the corpus today:

- **Complete finite CW**: values through degree *n*, and everything above vanishes.
  The space is fully understood.
- **Infinite finite-type**: values through degree *n*, **no vanishing claim**. The
  tail is unknown, and the page must say so.

The trap, again, because it is the reason for the second number:

- the **point** has `computed_through_degree = 0`, and is completely known.
- the **circle** has `computed_through_degree = 1`, and is completely known.
- "computed through at least degree 2" therefore excludes both.

A single "highest computed degree" cannot express this. You need the vanishing bound
as a separate fact.

## 3. Policy: where we actually stop

This is the part that is not a schema question, and where "do we only go to degree
100?" belongs.

- For a **finite CW complex**, you stop when the complex stops: vanishing is a
  theorem, not a budget.
- For an **infinite finite-type space**, you stop when the source stops. The current
  corpus has spaces computed through degree 24 with no upper claim. That is honest
  as long as the page says so.
- For a **spectrum**, you may eventually want a periodicity statement rather than a
  depth. That is later.

A hard cap at degree 100 would be an editorial rule that silently truncates. If we
ever adopt a depth policy, it must be stored as a coverage claim, so the page can
say "we stopped here" rather than pretending the tail is zero.

## What the columns actually are

Columns belong to a **view**, not to the schema. Each is generated from rows.

**Homology / cohomology view**

| Column | Source |
| --- | --- |
| Degree | the row's degree |
| Group | `free_rank` + torsion, or field dimension |
| Coefficient system | the row's coefficient |
| Convention | the row's convention |
| Source | the evidence link for that row |
| Review state | whether a human has checked this row |

**Ring view**: a basis with degrees, plus the non-zero products. Not a column per
degree, and not a rendered matrix beyond a small range.

## The display risk that comes with no cap

Unbounded degrees mean unbounded pages. The rule should be:

- show a sensible initial range (say degrees 0–12),
- state the coverage line above the table,
- offer "show all degrees" when there are more.

Never a bare table that stops without explanation.

## What I want to ask

1. Is a range around 0–12 the right default for reading, with the rest available on
   demand?
2. When a source stops at degree 24 with no vanishing claim, is "computed through 24,
   not claimed complete" clear enough, or misleading?
3. For infinite finite-type spaces, would you rather see a warning, a different
   table treatment, or both?
4. Is a "complete" marker worth putting on the page at all, or is the coverage line
   enough?
5. For spectra later: periodic structure or a depth cap?
