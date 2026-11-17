# The 2-torus "twelve ring records"

Written to look at together. Short version: **there are not twelve ring
structures.** There is one ring per coefficient system, and two independent sources
happened to compute the same ones.

## What a record actually is

A record is not "a ring". It is **one sourced claim about the ring for one
coefficient system, one convention, and one theory**. Two records that differ only
in where they came from are two claims about the same object.

That is why the count is twelve and the ring count is seven.

## The twelve, listed

All twelve are `ordinary_cohomology`, `unreduced`, `knowledge_state: exact`.

| Source | Coefficients | Count |
| --- | --- | --- |
| Literature (`classical:`) | `Q`, `F2`, `F3`, `F5`, `F7` | 5 |
| External engine (`computed:`) | `Z`, `Q`, `F2`, `F3`, `F5`, `F7`, `F11` | 7 |

So there are **seven coefficient systems** and **five overlaps**. In the overlaps,
the two sources are not competing — they are corroborating.

## What the overlaps actually say

I compared every duplicate pair in the sample corpus.

- **Groups: identical** in every case.
- **Coverage: identical** in every case.
- **Algebra: differs only in presentation** — different basis labels, and the sign
  convention that follows from the ordering.

The `Q` case, concretely:

```
classical:   a · b   = +w        (and b · a = −w by graded commutativity)
computed:    x1_2 · x1_1 = +x2   (and x1_1 · x1_2 = −x2)
```

Relabel `a ↔ x1_2` and `b ↔ x1_1` and they are the same multiplication. The sign is
not a disagreement; it is graded commutativity in characteristic 0.

The `F2` case is the same, except the sign disappears because 2 = 0.

Across all twenty spaces in the sample: **zero cases where two records sharing a
coefficient, convention, and theory disagree about the groups.**

## So what is actually interesting here

Two things, and both are good news:

1. **This is the only cross-check in the corpus.** Five coefficient systems were
   computed independently by literature and by an engine and they agree. That is
   real evidence, and it is exactly the kind of thing we said we wanted more of
   later.
2. **The presentation differs enough that "do they agree?" is not free.** The basis
   labels are arbitrary. Nothing in the data says `a` corresponds to `x1_2`. To
   state agreement mechanically you need either a canonical basis per ring, or an
   explicit correspondence record.

## What I think this means for the schema

- Store **one ring per (space, coefficient, convention, theory)** as the thing the
  page shows.
- Keep **multiple source records** behind it as provenance, with the agreement
  recorded as a relation rather than as a duplicate row.
- Do **not** print twelve tables. Print one, and say "two independent sources agree"
  when that is true.

## What I want to ask

1. Is one record per coefficient the right unit for display?
2. If two sources agree only after a change of basis, is it fair to call that
   agreement — or does it need a stated isomorphism?
3. Should the page ever show the raw source presentations, or only the consolidated
   one?
4. Are there coefficient systems where you would expect the literature and an
   engine to genuinely disagree? That would tell us how much conflict machinery to
   build.

## Caveat

The sample has no convention variants (everything is `unreduced`) and no real
disagreement, so the conflict case is **untested**. Do not read "no conflicts found"
as "conflicts cannot happen".
