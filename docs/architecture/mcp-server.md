# MCP server for the atlas: specification and handoff plan

Date: 2026-12-21

Status: decision-complete implementation specification for map
[#76](https://github.com/DaveArcher18/homology-db/issues/76), destination
ticket [#87](https://github.com/DaveArcher18/homology-db/issues/87), on branch
`spec/mcp-server`. This document records decisions from tickets
[#77](https://github.com/DaveArcher18/homology-db/issues/77),
[#78](https://github.com/DaveArcher18/homology-db/issues/78),
[#79](https://github.com/DaveArcher18/homology-db/issues/79),
[#80](https://github.com/DaveArcher18/homology-db/issues/80),
[#81](https://github.com/DaveArcher18/homology-db/issues/81),
[#82](https://github.com/DaveArcher18/homology-db/issues/82),
[#83](https://github.com/DaveArcher18/homology-db/issues/83),
[#84](https://github.com/DaveArcher18/homology-db/issues/84),
[#85](https://github.com/DaveArcher18/homology-db/issues/85) and
[#86](https://github.com/DaveArcher18/homology-db/issues/86), the durable
summary in [`docs/agents/wiki/`](../agents/wiki/index.md), the research notes in
`docs/research/`, and the two throwaway prototypes. It is the implementation
handoff for the hosted MCP endpoint; it is not an implementation.

Context pointers:

- Map [#76](https://github.com/DaveArcher18/homology-db/issues/76): destination,
  scope, settled decisions and out-of-scope line.
- Research: `docs/research/mcp-client-requirements.md` (#77),
  `docs/research/mcp-worker-runtime.md` (#78),
  `docs/research/math-db-mcp-servers.md` (#79).
- Tool-surface prototype: branch `prototype/mcp-tool-surface` at `3245f81`
  (initial `7663c16`, missingness correction `9da3e16`; artifact
  `prototypes/mcp-tool-surface.html`).
- Connection prototype: branch `prototype/mcp-connection` at `af79d12`
  (initial spike `af8709f`; fixed canonical URL to corpus slug `torus-2`).
  Scratch deployment was deleted; #82 and #83 are closed after owner accepted
  the blind omp-harness evidence.
- Consolidated branch `mcp-project`: research merge `33cde15`; checkpoint
  commits `7f592ce`, `20bab9e`, `e834638`, `1e4d15b`.
- Repository vocabulary: `GLOSSARY.md`; decisions: `docs/adr/`; current state:
  `WORKSTATE.md`; copy: `docs/architecture/copy-style.md`.

## 1. Scope, vocabulary and non-goals

The deliverable is a hosted, public, unauthenticated remote MCP endpoint at
`https://homology-db.homology-db.workers.dev/mcp` on the existing Worker. It is
strictly **read-only** against the live **canonical store** (`DB`), with no
bundled **snapshot** and no KV. It provides data-level parity with the site:
spaces, browse groups, text search, the shipped structured **query** conditions,
all seven coefficient **theories**' groups, rings and cup products, Steenrod
operations, characteristic classes, homotopy groups and π₁, **coverage**,
citations and provenance, curated theorems and trust checks. It returns no page
chrome, no visual rendering, no HTML and no feedback path.

Terms follow `GLOSSARY.md`:

- A **space** is a homotopy type; two presentations of the same type are one
  space. The canonical identity is `spaces.id` (for example `torus:2`); the
  route component is `slug` (for example `torus-2`), and aliases are human
  names.
- A **group** is `rank` plus `torsion`; `rank` is the free rank over the
  theory's ring, and `torsion` is the ordered list of finite summand orders.
- **theory** is the schema word for coefficient theory (`HZ`, `HQ`, `HF_2`,
  `HF_3`, `HF_5`, `HF_7`, `HF_11` in the shipped corpus); **variant** is
  `homology` or `cohomology`; **aspect** is `groups`, `ring` or
  `steenrod_module`.
- **coverage** is a claim with a range, never a percentage; a missing group is
  never zero. Only a coverage claim licenses `known_zero_by_coverage` or a
  periodic derivation. **Not recorded**, **not computed** and **unknown** are
  distinct and none is zero.
- A **query** is a structured request (conditions, ANDed) over the canonical
  store; **search** is text matching over names, ids and aliases. A **filter**
  is an exact structured constraint. **Browse group** is navigation metadata
  (the corpus field is named `family`; see §9.4).
- **computed** means produced by a named engine; **derived** means produced by
  a rule; neither is **reviewed**. The corpus release status and record review
  state are never upgraded by this server. The trust statement remains
  **"No human review yet"**.

In scope:

- One stateless Streamable HTTP endpoint `/mcp`, public and unauthenticated in
  v0.1, serving modern MCP `2026-07-28` and the legacy stateless lane.
- Thirteen typed domain tools (§3), with declared input and output schemas,
  inline status and coverage, canonical URLs, bounded degrees and paged lists.
- One shared domain/read module with corpus and D1 adapters (§4); shared
  condition-to-SQL for `/api/query` and MCP `query_spaces`.
- A derived D1 metadata/search projection plus the derived rows required to
  serve theorems, trust checks, derivations, Steenrod slot statuses and homotopy
  evidence without pretending canonical tables hold them (§4.3).
- Aggregate MCP analytics in `FEEDBACK_DB` and the `/privacy/` disclosure (§6).
- Verification and handoff slices (§8, §9).

Out of scope (map #76): write tools through MCP (feedback, thumbs, corrections,
usage writes); OAuth, API keys, accounts and per-user quotas; a local stdio
server or offline corpus bundle; structured filter expansion (#28);
periodic-aware queries (`query_spaces` remains stored rows only; see §3.4 for
the narrow `read_groups` periodic derivation); page rendering, CSS, cup-product
graphics and copy changes beyond `/privacy/`; corpus corrections or new spaces;
project/domain renaming; model merging; source IDs in v0.1 (no concrete import
adds source-scoped mappings); generic SQL or an evaluator.

## 2. Principles that bind the implementation

1. **Missing is never zero.** Every mathematical read carries an explicit
   `status` and `coverage` (or explicit `coverage: null`). A row's absence
   yields `known_zero_by_coverage` only when coverage licenses it; otherwise it
   yields `unknown_not_asserted` with no group value.
2. **One vocabulary.** Domain tools speak the D1/glossary shapes: `space`,
   `theory_id`, `variant`, `aspect`, `coverage`, `rank`, `torsion`, homotopy
   statuses. SQL table names and raw algebra tuples do not leak as the only
   response vocabulary.
3. **Provenance is on demand, not absent.** Default responses omit citations,
   computations, derivation methods, source locators and the corpus hash;
   `expand_evidence` returns them explicitly, and an absent computation remains
   explicit rather than fabricated.
4. **The canonical store stays canonical.** The Worker reads `DB` only. Static
   pages continue to build from `corpus/`; `lib/corpus.ts` (Node-only) and
   TeX/HTML rendering stay out of the Worker. No KV and no bundled snapshot.
5. **Bounded responses.** Degrees are bounded to at most 20 per call; lists are
   paged (default 50, max 200); every truncated response carries explicit
   metadata; the 256 KiB cap is enforced with metadata.
6. **Read-only and private by default.** No MCP tool writes to `DB` or
   `FEEDBACK_DB`; the only MCP write is the aggregate `usage_events` row in
   `FEEDBACK_DB`. No query arguments, prompts, outputs, IP addresses or
   persistent identifiers are stored.

## 3. Tool surface and response contract

### 3.1 Final tool list

The settled list from #84 is final. There are **13 tools**; no `read_homology`
tool and no four-tool parity claim. The connection prototype's `read_homology`
was evidence only.

| Tool | Kind | Purpose |
| --- | --- | --- |
| `resolve_subject` | core | Resolve a canonical id, display name or alias to a canonical space, with match method and explicit ambiguity. |
| `search_spaces` | core | Text search over name, id and aliases, or browse/list mode with optional family/tag filters; paged. |
| `query_spaces` | core | Structured query using the shipped AND-only conditions; paged; shares condition-to-SQL with `/api/query`. |
| `read_groups` | aspect read | Homology or cohomology groups for one explicit theory and variant, one or more bounded degrees. |
| `read_homotopy` | aspect read | Homotopy degrees and π₁ for one component, bounded degrees, with statuses and theorem claims. |
| `read_ring` | aspect read | Cohomology ring, generators, relations, completeness flags and bounded cup products. |
| `read_steenrod` | aspect read | Steenrod module and slot ledger for one field theory, distinguishing recorded zero, zero-by-degree and unknown slots. |
| `read_characteristic_classes` | aspect read | Wu and Stiefel-Whitney classes for `HF_2`; absence is not zero. |
| `read_coverage` | aspect read | Stored coverage claims for a space, optionally filtered by theory/variant/aspect. |
| `read_theorems` | reference read | Curated theorem registry with citation, checked-by-atlas flag and applied spaces. |
| `read_trust_checks` | reference read | Record consistency check registry, counts, corpus identity, review state and per-record review metadata. |
| `list_families` | browse read | Browse groups with labels, counts and canonical family-page URLs. |
| `expand_evidence` | core | On-demand citations, computations, derivation methods, source locators, homotopy evidence and corpus snapshot/hash. |

Reconciliation of listing: no separate `list_spaces` tool is added. The site's
`/spaces/` and browse-group pages are served by `search_spaces` in browse mode
(omit `query`, optionally pass `family` or `tag`) plus `list_families`.
`query_spaces` is structured query, not a listing of all spaces. No SQL tool,
no `read_homology`, and no `read_space` mega-tool is added.

All tools declare:

```json
"annotations": {
  "readOnlyHint": true,
  "destructiveHint": false,
  "openWorldHint": false
}
```

All tools have unique stable names, non-empty descriptions and a declared
`outputSchema`. Every successful handler returns both:

```json
{
  "content": [{ "type": "text", "text": "<JSON.stringify(structuredContent)>" }],
  "structuredContent": { }
}
```

The text fallback is the exact JSON serialization of `structuredContent`, so a
client that ignores `structuredContent` sees the same object. Error results set
`isError: true` and return the shared error envelope (§3.3) in
`structuredContent` and as JSON text. Each `outputSchema` is
`anyOf: [successSchema, errorSchema]`.

### 3.2 Shared input conventions

- `subject` (all space-scoped tools): string, 1–200 characters. Accepts a
  canonical `id`, display name or alias; resolved by §3.2.1. The resolver is
  internal to the read module, so callers may pass a name directly, but
  `resolve_subject` is the explicit discovery tool.
- `theory_id`: one of `HZ`, `HQ`, `HF_2`, `HF_3`, `HF_5`, `HF_7`, `HF_11`
  (the seven `theories.id` rows in the shipped corpus). Required explicitly for
  `read_groups`, `read_ring`, `read_steenrod` and `read_characteristic_classes`
  (with `read_steenrod` restricted to `HF_*` and `read_characteristic_classes`
  restricted to `HF_2`). No hidden first-theory default.
- `variant`: `homology` or `cohomology`. Required explicitly for `read_groups`;
  `read_ring`, `read_steenrod` and `read_characteristic_classes` require
  `variant: "cohomology"` and reject other values. `read_coverage` and
  `expand_evidence` accept it as an optional filter.
- `limit`: integer 1–200, default 50, for list tools. Values outside the range
  are rejected as `invalid_arguments`; the response echoes the applied `limit`.
- `offset`: integer >= 0, default 0.
- `DegreeSelector` (required for `read_groups`, `read_homotopy`,
  `read_steenrod`, `read_characteristic_classes`): exactly one of
  - `degree: integer`;
  - `degrees: integer[]` (1–20 unique integers);
  - `range: { "from": integer, "to": integer }` with `from <= to` and
    `to - from + 1 <= 20`.
  The range cap is 20 degrees per call. A missing selector or a range larger
  than 20 returns `invalid_arguments`; there is no silent truncation of a
  degree list. `read_groups` accepts degrees in `[-1000, 1000]`;
  `read_homotopy` requires degrees `>= 1` and `<= 1000`; `read_steenrod`
  source degrees are `0..1000`; `read_characteristic_classes` degrees are
  `0..1000`. Negative group degrees are not treated as a mathematical zero;
  they follow the same row/coverage rules and normally return
  `unknown_not_asserted`.
- `component_index`: integer >= 1, default 1, for `read_homotopy`.
- Output shape conventions: all list results include `results`, `limit`,
  `offset`, `truncated`, `has_more`, and `next_offset` when `has_more` is true.
  `truncated` is true when `has_more` is true or a byte cap removed content;
  a byte-capped response additionally carries `truncation` (§3.3.5).

#### 3.2.1 Resolver policy

The resolver is shared by `resolve_subject` and every space-scoped read:

1. **Exact canonical id first, case-sensitive.** Look up `spaces.id = query`
   without normalization. A hit resolves immediately with `match: "id"`; it
   wins even if another space has the same name or alias.
2. **Conservative normalization.** Trim leading/trailing whitespace, collapse
   internal whitespace runs to one ASCII space, Unicode NFC, lowercase. The
   same function is used by the Python importer to write `normalized_name` and
   `normalized_alias` into D1 and by the TypeScript resolver on input.
3. **Names and aliases.** Match `space_metadata.normalized_name` and
   `space_aliases.normalized_alias` by equality only. No substring, fuzzy,
   slug, tag, `name_tex` or source-ID matching.
4. **One candidate.** Return `status: "resolved"`, `match: "name"` if the name
   matched (name takes precedence over alias for the same space), otherwise
   `match: "alias"`, plus the `space` reference.
5. **Multiple distinct candidates.** Return `status: "ambiguous"` and every
   candidate, never silently choose one. A read tool returns the
   `subject_ambiguous` error with the same candidates. Candidates are ordered
   by `spaces.id`.
6. **No candidate.** Return `status: "not_found"`; a read tool returns
   `subject_not_found` and no mathematical fields.

The current corpus has no duplicate normalized name/alias collisions; the
ambiguity path is still required and must be tested with a fixture collision.
Tags are metadata/filter material only; slug is routing only; source IDs are
not accepted in v0.1.

### 3.3 Response grammar

#### 3.3.1 Space references and records

```ts
type SpaceRef = {
  id: string;                 // canonical spaces.id, e.g. "torus:2"
  name: string;               // display name, e.g. "2-torus T^2"
  name_tex: string | null;    // source notation, e.g. "T^{2}"; never rendered to HTML
  canonical_url: string;      // https://homology-db.homology-db.workers.dev/spaces/<slug>/
};

type SpaceRecord = SpaceRef & {
  kind: "finite" | "infinite";
  summary: string | null;
  family: string | null;          // browse-group id from the corpus data contract
  family_label: string | null;    // browse-group label
  topological_type: string | null;
  dimension: number | null;
  tags: string[];                 // metadata/filter material, never free-text search
};
```

`canonical_url` is built from `space_metadata.slug` as
`https://homology-db.homology-db.workers.dev/spaces/<slug>/`. The prototype's
`torus:2` URL was corrected to the corpus slug `torus-2` at `af79d12`; that
slug mapping is mandatory. Every listed record carries `canonical_url`.
Family canonical URLs are
`https://homology-db.homology-db.workers.dev/spaces/family/<family>/`; theorem
canonical URLs are
`https://homology-db.homology-db.workers.dev/theorems/#<id>`; trust canonical
URL is `https://homology-db.homology-db.workers.dev/trust/`.

#### 3.3.2 Coverage

```ts
type CoverageKind = "complete" | "window" | "vanishes_above" | "periodic" | "unknown";

type Coverage = {
  kind: CoverageKind;
  through_degree: number | null;
  vanishes_above: number | null;
  period: number | null;
  detail: string | null;
};
```

Coverage is always present as a field on mathematical reads: `coverage` is the
object when a `coverage` row exists for the relevant `(space, theory_id,
variant, aspect)`, and `null` when no claim exists. `null` is an explicit
absence of a claim, not zero and not an omitted field.

#### 3.3.3 Groups and statuses

```ts
type Group = { rank: number; torsion: number[] }; // torsion is [] when known nontorsion

type HomotopyGroup =
  | { kind: "abelian"; id?: string; name?: string; free_rank: number; torsion: number[] }
  | { kind: "presentation"; id?: string; name?: string; generators: string[]; relations: string[] }
  | { kind: "free_product"; id?: string; name?: string; factors: string[] };

type MathStatus =
  | "recorded"
  | "known_zero_by_coverage"
  | "unknown_not_asserted"
  | "derived_periodic";

type HomotopyStatus =
  | "computed"
  | "known_by_theorem"
  | "vanishing_by_theorem"
  | "not_finitely_generated"
  | "over_budget"
  | "not_computed";
```

Group read status algorithm, in order:

1. If a `groups` row exists for the requested `(space_id, theory_id, variant,
   degree)`, return `status: "recorded"`, `group: { rank, torsion }` (torsion
   from `group_torsion` in `position` order, `[]` when none).
2. Otherwise, if a coverage row exists for `aspect = "groups"`:
   - `kind = "periodic"`, `degree > through_degree`, `period > 0`: compute the
     positive-modulo representative
     `source_degree = through_degree - ((through_degree - degree) % period)`
     using a positive remainder; require `0 <= source_degree <= through_degree`
     and a stored `groups` row at `source_degree`. If found, return
     `status: "derived_periodic"`, the group from that row, and
     `derivation: { "rule": "periodic coverage: period <p> after degree <through>",
     "source_degree": <source_degree> }`. If no stored row exists at the
     representative, return `unknown_not_asserted` with `group: null`; do not
     invent zero.
   - `kind = "vanishes_above"` and `degree >= vanishes_above`: return
     `known_zero_by_coverage`, `group: { rank: 0, torsion: [] }`.
   - `kind` in `{"complete", "window", "vanishes_above", "periodic"}` with
     `through_degree !== null` and `0 <= degree <= through_degree`: return
     `known_zero_by_coverage`, `group: { rank: 0, torsion: [] }` (the coverage
     claim says the window is complete; this path is normally not reached
     because the import gate checks rows through the window).
   - `kind = "complete"` with `through_degree === null`: return
     `known_zero_by_coverage` for a missing row.
   - `kind = "unknown"`: return `unknown_not_asserted`.
3. Otherwise return `unknown_not_asserted`, `group: null`.

The same `status` vocabulary is used by `read_ring`, `read_steenrod` and
`read_characteristic_classes` where a value or slot is absent; `derived_periodic`
is implemented only for group reads in v0.1 (see §9.4 for the periodic
boundary). A ring with incomplete multiplication is `recorded` data with
`multiplication_complete: false`; it is never treated as complete.

Homotopy statuses come from `homotopy_degrees.status`; a missing homotopy degree
is `unknown_not_asserted` with `group: null`. `not_finitely_generated`,
`over_budget` and `not_computed` never carry a group. `known_by_theorem` and
`vanishing_by_theorem` carry a group only when the row carries one; never invent
a group from a status.

#### 3.3.4 Error envelope

```ts
type ErrorResult = {
  error: {
    code:
      | "invalid_arguments"
      | "subject_not_found"
      | "subject_ambiguous"
      | "theory_not_found"
      | "response_too_large"
      | "rate_limited"
      | "internal_error";
    message: string;
    details?: Record<string, unknown>; // e.g. { candidates: SpaceRef[] } for ambiguity
  };
};
```

Domain lookup failures are explicit errors or explicit `resolve_subject`
statuses, never a mathematical value. Protocol/schema errors and tool-level
errors set `isError: true`. A `429` is handled before MCP dispatch (§5.3) and
is not a tool result.

#### 3.3.5 Truncation and byte cap

Every paged list includes:

```ts
{
  limit: number;
  offset: number;
  truncated: boolean;
  has_more: boolean;
  next_offset?: number;
  truncation?: {
    reason: "page_limit" | "byte_cap";
    max_bytes?: number;
    returned_records?: number;
    omitted?: string[];
  };
}
```

`has_more` is computed by fetching `limit + 1` records and discarding the extra
one; no separate `COUNT(*)` query is issued. `truncated` is true when
`has_more` is true or the global byte cap removed content. When `truncated` is
true, `truncation` is present; `next_offset` is the next `offset` when more
records exist. The global cap is `262144` UTF-8 bytes (256 KiB) on the
serialized `structuredContent` JSON. List tools truncate at record boundaries
and set `reason: "byte_cap"`. Degree-bounded reads never drop a requested
degree; if a single record still exceeds the cap, the handler returns
`response_too_large` with guidance to reduce the degree range or product limit.
Ring product lists use `products_limit` (default 200, max 1000) and the same
metadata (`truncated`, `has_more`, `truncation`).

### 3.4 Tool contracts

Each contract below fixes the input schema, output fields and data source. All
tools return `structuredContent` plus JSON text and use the shared error
envelope on failure.

#### `resolve_subject`

Input:

```ts
{ query: string } // 1..200 chars
```

Output:

```ts
type ResolveResult =
  | { status: "resolved"; match: "id" | "name" | "alias"; space: SpaceRef }
  | { status: "ambiguous"; query: string; candidates: SpaceRef[] }
  | { status: "not_found"; query: string };
```

Data source: `spaces` + `space_metadata` + `space_aliases` using §3.2.1.
`resolve_subject` returns `ambiguous` as a normal result, not `isError`.

#### `search_spaces`

Input:

```ts
{
  query?: string;       // 1..200 chars; omit/empty for browse mode
  family?: string;      // exact browse-group id
  tag?: string;         // exact tag match (never free-text)
  limit?: number;       // 1..200, default 50
  offset?: number;      // >= 0, default 0
}
```

Semantics:

- Text mode (`query` non-empty): case-insensitive substring match against
  `spaces.name`, `spaces.id`, and `space_aliases.alias` (site parity: search
  covers name, id and aliases, not slug or tags). `family` and `tag` are exact
  filters and may be combined with text.
- Browse mode (`query` omitted/empty): list spaces, optionally filtered by
  `family` or `tag`, ordered by `spaces.name COLLATE NOCASE, spaces.id`.
- Tags never participate in free-text matching or resolver input.

Output:

```ts
{
  query: string | null;
  family: string | null;
  tag: string | null;
  results: SpaceRecord[];
  limit: number;
  offset: number;
  truncated: boolean;
  has_more: boolean;
  next_offset?: number;
  truncation?: Truncation;
}
```

Data source: `spaces` + `space_metadata` + `space_aliases` + `space_tags`
projection. A leading-wildcard search scans the 212-row metadata table (and
alias rows); this is acceptable and measured in §8.4.

#### `query_spaces`

Input:

```ts
type ConditionInput =
  | { kind: "torsion"; coefficient: "Z"; variant: "homology" | "cohomology"; degree: number | null; n: number }
  | { kind: "group"; coefficient: "Z" | "Q" | "F2" | "F3" | "F5" | "F7" | "F11";
      variant: "homology" | "cohomology"; degree: number | null; rank: number; orders: number[] }
  | { kind: "steenrod"; prime: 2 | 3 | 5 | 7 | 11; op: "Sq" | "P" | "beta";
      power: number; degree: number | null }
  | { kind: "characteristic"; field: "w" | "v"; degree: number; state: "zero" | "nonzero" }
  | { kind: "homotopy"; degree: number; state: "group" | "zero" | "nfg"; group_id: string | null };

{
  conditions: ConditionInput[]; // >= 1, ANDed
  limit?: number;               // 1..200, default 50
  offset?: number;              // >= 0, default 0
}
```

Validation mirrors `lib/conditions.ts` exactly: torsion requires
`coefficient = "Z"` and `n >= 2`; group orders are sorted ascending and must be
empty for non-`Z` theories; `Sq` only at p=2, `P`/`beta` only at odd p, `beta`
power 0 and other powers >= 1; characteristic degree >= 1; homotopy degree >= 1
with `group_id` null for zero/nfg and canonical `abelian:<rank>:<orders>` or
`named:<slug>` for group. Empty conditions or invalid conditions return
`invalid_arguments`; the query is never `WHERE 1=1`. AND only; no OR, no SQL
input. The SQL builder is shared with `/api/query` (§4.2); `query_spaces` joins
`space_metadata` for slug/canonical URL and maps results to `SpaceRecord`.
`query_spaces` reads stored rows only; it does not derive periodic values and
does not write a web `query_run` event.

Output:

```ts
{
  conditions: ConditionInput[]; // normalized echo (orders sorted)
  results: SpaceRecord[];
  limit: number;
  offset: number;
  truncated: boolean;
  has_more: boolean;
  next_offset?: number;
  truncation?: Truncation;
}
```

#### `read_groups`

Input:

```ts
{
  subject: string;
  theory_id: TheoryId;   // required, no default
  variant: "homology" | "cohomology"; // required, no default
  degree?: number;
  degrees?: number[];
  range?: { from: number; to: number };
}
```

Exactly one `DegreeSelector` is required; at most 20 degrees. Output:

```ts
{
  space: SpaceRef;
  theory_id: TheoryId;
  variant: "homology" | "cohomology";
  coverage: Coverage | null;
  degrees: Array<{
    degree: number;
    status: MathStatus;
    group: Group | null;
    derivation?: { rule: string; source_degree: number };
  }>;
}
```

`group` is `null` for `unknown_not_asserted`; `known_zero_by_coverage` carries
`{ rank: 0, torsion: [] }`; `recorded` carries the stored group;
`derived_periodic` carries the derived group and `derivation`. Degrees are
returned in ascending order. Data source: `groups` + `group_torsion` +
`coverage` + `spaces`/`space_metadata`.

#### `read_homotopy`

Input:

```ts
{
  subject: string;
  component_index?: number; // default 1
  degree?: number;
  degrees?: number[];
  range?: { from: number; to: number };
}
```

One `DegreeSelector` required; at most 20 degrees, each >= 1. Output:

```ts
{
  space: SpaceRef;
  component_index: number;
  coverage: null; // no coverage table row exists for homotopy
  homotopy_coverage: {
    computed_degrees: number[];
    theorem_degrees: number[];
    not_computed_degrees: number[];
  };
  record: {
    degree_min: number;
    degree_max: number;
    route_kind: string;
    route_name: string | null;
    theorem_id: string | null;
  } | null;
  pi1: {
    outcome: "trivial" | "nontrivial" | "unknown";
    abelianization: { free_rank: number; torsion: number[] } | null;
    group: HomotopyGroup | null;
    group_id: string | null;
  } | null;
  degrees: Array<{
    degree: number;
    status: HomotopyStatus | "unknown_not_asserted";
    group: HomotopyGroup | null;
    reason: string | null;
    claim: {
      theorem_id: string;
      claim: "zero" | "not_finitely_generated" | "isomorphic_to";
      from_degree: number;
      to_degree: number | null;
    } | null;
  }>;
}
```

`homotopy_coverage` is derived from stored `homotopy_degrees` rows for the
component (the site's coverage line is derived the same way); `coverage` is
explicitly `null` because the `coverage` table has no homotopy aspect.
`known_by_theorem`/`computed`/`vanishing_by_theorem` return the stored group
(when present) with its kind and fields; `not_finitely_generated`,
`over_budget`, `not_computed` and `unknown_not_asserted` return `group: null`.
Named groups preserve `kind` and `generators`/`relations` or `factors` from
`homotopy_groups`. Data source: `homotopy_records`, `homotopy_components`,
`homotopy_degrees`, `homotopy_groups`, `homotopy_claims`, `homotopy_pi1`,
`spaces`/`space_metadata`.

#### `read_ring`

Input:

```ts
{
  subject: string;
  theory_id: TheoryId;          // required
  variant: "cohomology";        // required; other variants rejected
  products_limit?: number;      // 1..1000, default 200
  products_offset?: number;     // >= 0, default 0
}
```

Output:

```ts
{
  space: SpaceRef;
  theory_id: TheoryId;
  variant: "cohomology";
  status: "recorded" | "unknown_not_asserted";
  coverage: Coverage | null;
  ring: {
    presentation: string | null;
    generators: Array<{ degree: number; position: number; label: string }>;
    relations: string[];
    multiplication_complete: boolean;
    omitted_products: "zero" | "unknown" | null;
    products: Array<{
      a_degree: number;
      a_position: number;
      b_degree: number;
      b_position: number;
      target_degree: number;
      coefficients: string[]; // stored coefficient vector in target basis order
    }>;
    products_total: number;
    products_limit: number;
    products_offset: number;
    truncated: boolean;
    has_more: boolean;
    next_offset?: number;
    truncation?: Truncation;
  } | null;
}
```

`ring` is `null` when no `rings` row exists, with `status: "unknown_not_asserted"`
and no inference of zero. When `multiplication_complete` is false or
`omitted_products` is `"unknown"`/`null`, omitted products are unknown and must
not be read as zero. Only `multiplication_complete: true` with
`omitted_products: "zero"` licenses reading an unlisted product as zero.
`products` are returned from the stored `rings.algebra.products` shape in
`[a_degree, a_position, b_degree, b_position, coefficients]` order, mapped to
the structured fields above; `target_degree = a_degree + b_degree`.
`products_total` is the number of stored products in the ring record (not a
query scan); paging slices that list. Data source: `rings` +
`cohomology_generators` + `coverage`.

#### `read_steenrod`

Input:

```ts
{
  subject: string;
  theory_id: "HF_2" | "HF_3" | "HF_5" | "HF_7" | "HF_11"; // required
  variant: "cohomology"; // required
  op?: "Sq" | "P" | "beta";
  power?: number;        // required with op: 0 for beta, >=1 otherwise
  degree?: number;       // source degree selector
  degrees?: number[];
  range?: { from: number; to: number };
}
```

One `DegreeSelector` required; at most 20 source degrees, each `0..1000`.
If `op` is given, `power` is required and validated (`Sq` only at p=2, `P`/`beta`
only at odd p, `beta` power 0). If `op` is omitted, return every ledger slot
whose `source_degree` is in the requested degrees and list requested degrees
with no ledger slot in `unasserted_degrees`.

Output:

```ts
{
  space: SpaceRef;
  theory_id: "HF_2" | "HF_3" | "HF_5" | "HF_7" | "HF_11";
  variant: "cohomology";
  coverage: Coverage | null; // aspect = steenrod_module
  module: {
    status: "recorded" | "unknown_not_asserted";
    slot_rule: string | null; // e.g. "steenrod-slots/1"
  };
  unasserted_degrees: number[];
  slots: Array<{
    op: "Sq" | "P" | "beta";
    power: number;
    source_degree: number;
    target_degree: number | null;
    status: "recorded" | "known_zero_by_degree" | "known_zero_by_coverage"
          | "unknown_not_asserted" | "derived_periodic";
    ledger_status: "computed" | "zero_by_degree" | null;
    reason: string | null;
    image_zero: boolean | null;
    sources: Array<{
      position: number;
      label: string;
      image: {
        terms: Array<{ position: number; label: string; coefficient: string }>;
        zero: boolean;
      };
    }> | null;
  }>;
}
```

Slot semantics:

- `known_zero_by_degree`: the producer's slot ledger (`steenrod_slots`) records
  `zero_by_degree` (instability rule); `image_zero: true`, `sources: null`.
- `recorded`: the ledger records `computed` and the action rows are returned in
  `sources`; each `image.terms` is the nonzero coefficient list (empty and
  `zero: true` when the recorded image is zero). A computed slot with no source
  classes (source group rank 0) returns `sources: []`, `image_zero: true`.
- `unknown_not_asserted`: no slot ledger entry (or a requested op/power/degree
  has no slot), so `sources: null`, `image_zero: null`, `target_degree: null`
  where unknown. This is the S², `HF_2` cohomology, `Sq¹` on degree-2 example:
  no slot and no coverage licenses an answer; it is not a zero.
- `known_zero_by_coverage`: coverage (`steenrod_module` aspect) licenses zero
  for the degree; `image_zero: true`, `sources: null`.
- `derived_periodic` is reserved and not synthesized for Steenrod modules in
  v0.1; periodic spaces above the window return `unknown_not_asserted` unless
  the ledger/coverage licenses otherwise.

Data source: `steenrod_modules`, `steenrod_slots` (projection),
`steenrod_actions`, `cohomology_generators`, `coverage`. The projection's
`steenrod_slots` table is required because canonical D1 `steenrod_actions`
alone omits `zero_by_degree` slots and cannot distinguish a recorded zero image
from an unasserted slot.

#### `read_characteristic_classes`

Input:

```ts
{
  subject: string;
  theory_id: "HF_2";     // required
  variant: "cohomology"; // required
  kind?: "wu" | "stiefel_whitney"; // both when omitted
  degree?: number;
  degrees?: number[];
  range?: { from: number; to: number };
}
```

One `DegreeSelector` required; at most 20 degrees, each `0..1000`. Output:

```ts
{
  space: SpaceRef;
  theory_id: "HF_2";
  variant: "cohomology";
  status: "recorded" | "unknown_not_asserted";
  coverage: Coverage | null; // aspect = steenrod_module
  classes: Array<{
    kind: "wu" | "stiefel_whitney";
    degree: number;
    terms: Array<{ position: number; label: string; coefficient: string }>;
    zero: boolean;
  }>;
}
```

A row with `terms = "[]"` is a recorded zero class (`zero: true`). No row for a
requested kind/degree is `unknown_not_asserted`, not zero; `classes` may be
empty with that explicit status. Data source: `characteristic_classes` +
`cohomology_generators` + `coverage`.

#### `read_coverage`

Input:

```ts
{
  subject: string;
  theory_id?: TheoryId;
  variant?: "homology" | "cohomology";
  aspect?: "groups" | "ring" | "steenrod_module";
}
```

Output:

```ts
{
  space: SpaceRef;
  filter: { theory_id: TheoryId | null; variant: string | null; aspect: string | null };
  status: "recorded" | "unknown_not_asserted";
  coverage: Array<{
    theory_id: TheoryId;
    variant: "homology" | "cohomology";
    aspect: "groups" | "ring" | "steenrod_module";
    kind: CoverageKind;
    through_degree: number | null;
    vanishes_above: number | null;
    period: number | null;
    detail: string | null;
  }>;
}
```

Rows are ordered by `theory_id, variant, aspect`. When no row matches, `coverage`
is `[]` and `status: "unknown_not_asserted"`; a specific filter with no row is
explicit absence. Data source: `coverage`.

#### `read_theorems`

Input:

```ts
{
  theorem_id?: string;
  limit?: number;  // 1..200, default 50
  offset?: number; // default 0
}
```

Output:

```ts
{
  status: "recorded" | "unknown_not_asserted";
  theorems: Array<{
    id: string;
    name: string;
    statement: string;
    citation: string | null;
    citation_id: string | null;
    locator: string | null;
    checked_by_us: boolean | null;
    scope: string | null;
    corollary: string | null;
    canonical_url: string; // https://.../theorems/#<id>
    applied_to: Array<{ space: SpaceRef; relation: "governing" | "supporting" | "derived_rule" }>;
  }>;
  limit: number;
  offset: number;
  truncated: boolean;
  has_more: boolean;
  next_offset?: number;
  truncation?: Truncation;
}
```

Source: canonical D1 `theorems` (id, name, statement, citation, citation_id,
locator) plus derived `theorem_metadata` (`checked_by_us`, `scope`, `corollary`)
and `theorem_applications` (`governing`, `supporting`, `derived_rule`), both
populated from the corpus manifest/theorem registry and homotopy routes. If a
theorem id is unknown, return `status: "unknown_not_asserted"` with empty
`theorems` (or `invalid_arguments` if `theorem_id` is malformed). `applied_to`
is ordered by `spaces.id`; the current registry has 8 theorems.

#### `read_trust_checks`

Input:

```ts
{
  subject?: string; // optional; when present return record review metadata too
  check?: string;   // optional exact check name
  limit?: number;   // 1..200, default 50
  offset?: number;
}
```

Output:

```ts
{
  status: "recorded" | "unknown_not_asserted";
  canonical_url: "https://homology-db.homology-db.workers.dev/trust/";
  corpus_sha256: string | null;
  schema_version: string | null;
  projection_version: string | null;
  loaded_at: string | null;
  review: {
    statement: "No human review yet";
    record_states: Array<{
      table: "ring" | "steenrod_module";
      theory_id: TheoryId;
      review_state: "imported_unreviewed" | "human_review_pending" | "human_reviewed" | "absent";
    }>;
  };
  checks: Array<{
    name: string;
    group: string;
    description: string;
    scope: string;
    limits: string;
    instances_passed: number;
    instances_failed: number;
    instances_skipped: number;
  }>;
  checks_total: number;
  checks_failed: number;
  instances_passed: number;
  instances_failed: number;
  limit: number;
  offset: number;
  truncated: boolean;
  has_more: boolean;
  next_offset?: number;
  truncation?: Truncation;
}
```

Source: derived `trust_checks` projection populated at import from the same
`scripts/record_checks.py` run that gates the import (23 named checks; 14,170
passing instances on the current corpus), plus `meta` and, when `subject` is
given, `rings.review_state`/`steenrod_modules.review_state`. The checks are
consistency evidence over the 198 computed spaces, not recomputation from
facets and not human review; the 14 derived projective spaces are covered by
`tests/test_projective.py`, not this gate. If the projection has not been
loaded, return `status: "unknown_not_asserted"` with `checks: []`; the import
gate prevents shipping without it.

#### `list_families`

Input:

```ts
{ limit?: number; offset?: number }
```

Output:

```ts
{
  families: Array<{
    id: string;
    label: string;
    count: number;
    canonical_url: string; // https://.../spaces/family/<id>/
  }>;
  limit: number;
  offset: number;
  truncated: boolean;
  has_more: boolean;
  next_offset?: number;
  truncation?: Truncation;
}
```

Source: derived `families` projection populated from the corpus manifest,
ordered by `position` (the manifest's browse-group order). The corpus/D1 field
is `family`; in reader-facing vocabulary these are browse groups, not
mathematical families (§9.4). To list members, call `search_spaces({ family:
"<id>" })`.

#### `expand_evidence`

Input:

```ts
{
  subject: string;
  scope?: "space" | "groups" | "ring" | "steenrod" | "characteristic_classes" | "homotopy";
  theory_id?: TheoryId;
  variant?: "homology" | "cohomology";
}
```

Output:

```ts
{
  space: SpaceRef;
  scope: string;
  theory_id: TheoryId | null;
  variant: string | null;
  summary: string | null;
  citations: Array<{
    id: string;
    title: string;
    authors: string[];
    year: number | null;
    url: string | null;
    source_kind: string | null;
    role: string | null;
    locator: string | null;
  }>;
  computations: Array<{
    id: string;
    algorithm_id: string | null;
    software: string | null;
    software_version: string | null;
    citation_id: string | null;
    detail: string | null;
    provenance: {
      input_sha256: string | null;
      git_commit: string | null;
      git_dirty: boolean | null;
      run_date: string | null;
      tool_versions: Record<string, string> | null;
    } | null;
  }>;
  derivations: Array<{
    theory_id: TheoryId;
    variant: "homology" | "cohomology";
    degree: number;
    derivation: string;
  }>;
  source_locators: Array<{ kind: string; value: string }>;
  homotopy_evidence: {
    provenance: unknown;
    source: unknown;
    route: unknown;
    model: { r: number; q: number; facets_sha256: string } | null;
  } | null;
  snapshot: {
    corpus_sha256: string | null;
    schema_version: string | null;
    projection_version: string | null;
    loaded_at: string | null;
    spaces: number | null;
  };
  unavailable: string[]; // explicit missing evidence categories, e.g. ["computation"]
}
```

Default reads omit citations, computations, derivation methods, source locators
and the corpus snapshot/hash; `expand_evidence` is the only default-free path
to them. Sources: `citations`, `space_citations`, `computations`,
`computation_provenance`, `group_derivations` projection, `homotopy_evidence`
projection, `homotopy_models`, `meta`, and `space_metadata.summary`. When a
category is absent, name it in `unavailable`; never fabricate a computation or
derivation.

### 3.5 Worked examples

`resolve_subject({ "query": "torus" })`:

```json
{
  "status": "resolved",
  "match": "alias",
  "space": {
    "id": "torus:2",
    "name": "2-torus T^2",
    "name_tex": "T^{2}",
    "canonical_url": "https://homology-db.homology-db.workers.dev/spaces/torus-2/"
  }
}
```

`read_groups({ "subject": "torus:2", "theory_id": "HZ", "variant": "cohomology", "degree": 1 })`:

```json
{
  "space": {
    "id": "torus:2",
    "name": "2-torus T^2",
    "name_tex": "T^{2}",
    "canonical_url": "https://homology-db.homology-db.workers.dev/spaces/torus-2/"
  },
  "theory_id": "HZ",
  "variant": "cohomology",
  "coverage": {
    "kind": "vanishes_above",
    "through_degree": 2,
    "vanishes_above": 3,
    "period": null,
    "detail": "Complete for this finite CW space; zero above degree 2."
  },
  "degrees": [
    { "degree": 1, "status": "recorded", "group": { "rank": 2, "torsion": [] } }
  ]
}
```

Coverage-licensed zero: `read_groups({ "subject": "sphere:2", "theory_id":
"HZ", "variant": "homology", "degree": 3 })` returns `status:
"known_zero_by_coverage"`, `group: { "rank": 0, "torsion": [] }` and the same
`vanishes_above` coverage (`through_degree: 2`, `vanishes_above: 3`).

Unknown/not asserted: a space with no coverage claim (for example
`nonorientable_surface:10:xs1`) at an unrecorded degree returns
`status: "unknown_not_asserted"`, `group: null`, `coverage: null`. The Steenrod
example is `read_steenrod({ "subject": "sphere:2", "theory_id": "HF_2",
"variant": "cohomology", "op": "Sq", "power": 1, "degree": 2 })`: there is no
slot at source degree 2 and no coverage licensing an answer, so the slot is
`status: "unknown_not_asserted"`, `image_zero: null`, `sources: null`; the
recorded degree-0 `Sq¹` slot is `known_zero_by_degree`.

Derived periodic: `read_groups({ "subject":
"complex_projective_space:infinity", "theory_id": "HZ", "variant": "homology",
"degree": 22 })` returns:

```json
{
  "space": {
    "id": "complex_projective_space:infinity",
    "name": "Complex projective space CP^∞",
    "name_tex": "\\mathbb{C}P^{\\infty}",
    "canonical_url": "https://homology-db.homology-db.workers.dev/spaces/complex-projective-space-infinity/"
  },
  "theory_id": "HZ",
  "variant": "homology",
  "coverage": {
    "kind": "periodic",
    "through_degree": 20,
    "vanishes_above": null,
    "period": 2,
    "detail": "Derived from the standard cell structure; periodic with period 2 after degree 20."
  },
  "degrees": [
    {
      "degree": 22,
      "status": "derived_periodic",
      "group": { "rank": 1, "torsion": [] },
      "derivation": { "rule": "periodic coverage: period 2 after degree 20", "source_degree": 20 }
    }
  ]
}
```

Homotopy: a degree with a stored `not_finitely_generated` status returns that
status with `group: null`; a missing degree returns `unknown_not_asserted` with
`group: null`; a `known_by_theorem` row with a named group returns the group's
`kind` and fields. `read_ring` for an incomplete record returns
`multiplication_complete: false`, `omitted_products: "unknown"`; missing
products are not zero.

`read_trust_checks({})` returns the 23 named checks and the statement
`"No human review yet"`; `expand_evidence` returns `snapshot.corpus_sha256`
and citations/computations on demand.

## 4. Shared module seam and data path

### 4.1 Modules and responsibilities

The domain/read seam follows #85: a storage-agnostic domain module owns
canonical status/coverage rules, resolver policy, response shapes and bounds;
two narrow adapters supply storage-specific reads. MCP tool handlers stay thin
transport adapters. No Node-only, Next, React or TeX module is imported into the
Worker.

Proposed files (split to stay under the 500-line per-file budget):

| Module | Responsibility |
| --- | --- |
| `lib/domain/types.ts` | Shared domain types: `SpaceRef`, `SpaceRecord`, `Coverage`, `Group`, statuses, page/truncation envelopes, error envelope. |
| `lib/domain/coverage.ts` | Pure canonical rules: group status/coverage decision, periodic derivation, homotopy status mapping, ring completeness interpretation, Steenrod slot status vocabulary. |
| `lib/domain/reads.ts` | Deep read module: `createAtlasReads(adapter)` exposing the domain operations behind the 13 tools; owns resolver normalization, degree bounds, paging (`limit+1`), and evidence assembly. |
| `lib/domain/adapters/corpus.ts` | Node-only corpus adapter over `lib/corpus.ts` for the build-time static site; never imported by `worker/`. |
| `lib/domain/adapters/d1.ts` | D1 adapter over `DB` for Worker/MCP routes; uses parameterized SQL only; no Node imports. |
| `lib/query.ts` | Shared server-side query module: `conditionSql`, `buildQuery` (with limit/offset), `parseLimit`; imports `lib/conditions.ts`; used by `/api/query` and MCP `query_spaces`. |
| `worker/mcp.ts` | Stateless `createMcpHandler` setup, `/mcp` route wrapper, rate-limit check, request inspection, analytics write, response byte cap, structured logging. |
| `worker/mcp-tools.ts` | Tool registration, Zod/JSON input schemas, output schemas, annotations, thin handlers delegating to the read module. Split further if it approaches 500 lines. |
| `worker/analytics.ts` | Client-family derivation from protocol metadata and `usage_events` insert helpers for MCP calls. |
| `worker/feedback.ts` | Existing feedback/usage validation; updated `usageSql` for the unified `usage_events` row. |
| `schema/projection.sql` | Derived D1 metadata/search/projection DDL (§4.3). |
| `scripts/import_projection.py` | Projection loader and validation used by `scripts/import_corpus.py`. |
| `scripts/record_checks.py` | Adds `CHECK_METADATA` (name, group, description, scope, limits) alongside `CHECK_NAMES`; no check names change. |

`lib/conditions.ts` remains the single condition vocabulary shared by the form,
`/api/query` and MCP. `lib/corpus.ts` remains the build-time corpus reader.
`lib/tex.ts`, `lib/homotopy.ts` presentation helpers and `app/` stay out of the
Worker; `lib/homotopy.ts` pure status/group logic that the domain needs must be
moved or duplicated into `lib/domain/` without importing Node-only modules.
Static pages continue to build from `corpus/` through the corpus adapter (or
existing readers); there is no request-time page migration.

The adapter interface is narrow and domain-shaped, not SQL-shaped. The MCP
handlers call `reads.resolveSubject`, `reads.searchSpaces`,
`reads.querySpaces`, `reads.readGroups`, `reads.readHomotopy`, `reads.readRing`,
`reads.readSteenrod`, `reads.readCharacteristicClasses`, `reads.readCoverage`,
`reads.readTheorems`, `reads.readTrustChecks`, `reads.listFamilies` and
`reads.expandEvidence`. The D1 adapter batches independent statements with
`DB.batch()` where useful and sums `meta.rows_read` across statements for logs.
Errors are typed domain errors (`invalid_arguments`, `subject_not_found`,
`subject_ambiguous`, `theory_not_found`, `response_too_large`, `internal_error`).

### 4.2 Shared condition-to-SQL module

Move `conditionSql`, `buildQuery` and `parseLimit` out of `worker/index.ts`
into `lib/query.ts`:

- `conditionSql(condition)` is moved unchanged in semantics (torsion tests
  `exponent % n = 0`, group tests `rank` and `torsion_key`, characteristic
  tests stored terms, homotopy reads stored rows only, Steenrod tests non-empty
  terms).
- `buildQuery(conditions, limit, offset)` selects `s.id, s.name, s.kind,
  m.slug` with `LEFT JOIN space_metadata m ON m.space_id = s.id`, ANDs one
  `EXISTS` per condition, orders by `s.name, s.id`, and applies
  `LIMIT ? OFFSET ?`. `/api/query` maps rows back to `{ id, name, kind }` so its
  response shape is unchanged; MCP maps to `SpaceRecord` using the projection.
- `/api/query` keeps `Cache-Control: public, max-age=60`; it still rejects
  empty/invalid conditions and clamps its `limit` via `parseLimit` as today.
  MCP `query_spaces` validates `limit` 1–200 explicitly and uses `limit + 1`
  to compute `has_more`.
- `tests/query.test.ts` imports from `lib/query.ts`; tests assert both
  `/api/query` behavior and MCP paging/SQL parity.

### 4.3 Derived D1 projection (`schema/projection.sql`)

Canonical mathematical tables in `schema/v0.2.sql` are unchanged. The derived
projection is a separate additive schema, executed after `v0.2.sql` by the
importer and applied to D1 by delta. `schema/projection.sql` contains:

```sql
PRAGMA foreign_keys = ON;

-- Browse groups: corpus/D1 field names use "family"; these are browse groups.
CREATE TABLE families (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  position INTEGER NOT NULL UNIQUE CHECK (position >= 1),
  space_count INTEGER NOT NULL CHECK (space_count >= 0)
);

CREATE TABLE space_metadata (
  space_id TEXT PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  name_tex TEXT,
  normalized_name TEXT NOT NULL,
  summary TEXT,
  family TEXT REFERENCES families(id),
  family_label TEXT,
  family_parameter INTEGER,
  topological_type TEXT,
  dimension INTEGER CHECK (dimension IS NULL OR dimension >= 0),
  catalogue_source TEXT NOT NULL,
  CHECK (family IS NULL OR family_label IS NOT NULL)
);
CREATE INDEX space_metadata_by_normalized_name ON space_metadata(normalized_name);
CREATE INDEX space_metadata_by_family ON space_metadata(family);

CREATE TABLE space_aliases (
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 1),
  alias TEXT NOT NULL,
  normalized_alias TEXT NOT NULL,
  PRIMARY KEY (space_id, position),
  UNIQUE (space_id, normalized_alias)
);
CREATE INDEX space_aliases_by_normalized ON space_aliases(normalized_alias);

CREATE TABLE space_tags (
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position >= 1),
  tag TEXT NOT NULL,
  PRIMARY KEY (space_id, position),
  UNIQUE (space_id, tag)
);
CREATE INDEX space_tags_by_tag ON space_tags(tag);

-- Per-group derivation method from the corpus (e.g. uct, dual, derived_rule).
CREATE TABLE group_derivations (
  space_id TEXT NOT NULL,
  theory_id TEXT NOT NULL,
  variant TEXT NOT NULL CHECK (variant IN ('homology', 'cohomology')),
  degree INTEGER NOT NULL,
  derivation TEXT NOT NULL,
  PRIMARY KEY (space_id, theory_id, variant, degree),
  FOREIGN KEY (space_id, theory_id, variant, degree)
    REFERENCES groups(space_id, theory_id, variant, degree) ON DELETE CASCADE
);

-- The producer's per-slot ledger, absent from canonical D1.
CREATE TABLE steenrod_slots (
  space_id TEXT NOT NULL,
  theory_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('Sq', 'P', 'beta')),
  power INTEGER NOT NULL CHECK (power >= 0),
  source_degree INTEGER NOT NULL CHECK (source_degree >= 0),
  target_degree INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('computed', 'zero_by_degree')),
  reason TEXT,
  PRIMARY KEY (space_id, theory_id, op, power, source_degree),
  CHECK ((op = 'beta' AND power = 0) OR (op <> 'beta' AND power >= 1)),
  CHECK (target_degree > source_degree),
  FOREIGN KEY (space_id, theory_id)
    REFERENCES steenrod_modules(space_id, theory_id) ON DELETE CASCADE
);

-- Curated theorem metadata and applications, absent from canonical D1.
CREATE TABLE theorem_metadata (
  theorem_id TEXT PRIMARY KEY REFERENCES theorems(id) ON DELETE CASCADE,
  checked_by_us INTEGER NOT NULL CHECK (checked_by_us IN (0, 1)),
  scope TEXT,
  corollary TEXT
);

CREATE TABLE theorem_applications (
  theorem_id TEXT NOT NULL REFERENCES theorems(id) ON DELETE CASCADE,
  space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  relation TEXT NOT NULL CHECK (relation IN ('governing', 'supporting', 'derived_rule')),
  PRIMARY KEY (theorem_id, space_id, relation)
);
CREATE INDEX theorem_applications_by_space ON theorem_applications(space_id);

-- Homotopy provenance/source/route blocks, absent from canonical D1.
CREATE TABLE homotopy_evidence (
  space_id TEXT PRIMARY KEY REFERENCES spaces(id) ON DELETE CASCADE,
  provenance TEXT CHECK (provenance IS NULL OR json_valid(provenance)),
  source TEXT CHECK (source IS NULL OR json_valid(source)),
  route TEXT CHECK (route IS NULL OR json_valid(route))
);

-- The record-check registry and counts from the import gate.
CREATE TABLE trust_checks (
  check_name TEXT PRIMARY KEY,
  group_name TEXT NOT NULL,
  description TEXT NOT NULL,
  scope_note TEXT NOT NULL,
  limits_note TEXT NOT NULL,
  instances_passed INTEGER NOT NULL CHECK (instances_passed >= 0),
  instances_failed INTEGER NOT NULL CHECK (instances_failed >= 0),
  instances_skipped INTEGER NOT NULL CHECK (instances_skipped >= 0)
);

-- Read-budget index for the shipped homotopy condition.
CREATE INDEX homotopy_degrees_by_space_degree ON homotopy_degrees(space_id, degree);
```

`meta` gains one key: `projection_version = "mcp-projection/1"`. Existing
`meta` keys (`schema_version`, `corpus_sha256`, `loaded_at`, `spaces`) stay.
`verify_v01.py` continues to compare corpus hash, schema version and space
count; extra meta keys are allowed.

### 4.4 Import and validation gates

`scripts/import_corpus.py` executes `schema/v0.2.sql` then
`schema/projection.sql` on a local SQLite build and calls
`load_projection(connection, documents, manifest, report, stats)` from
`scripts/import_projection.py` after canonical rows are loaded. The loader
populates every projection table inside the import transaction/savepoint and
records failures in the import `failures` list (non-zero exit blocks D1 delta
application). The loader also fixes two existing D1 data gaps required by #84:

1. **Ring completeness mapping.** For every `theories.<theory>.ring`, set
   `rings.multiplication_complete` and `rings.omitted_products` from
   `theories.<theory>.cohomology.complete`: `true` → `(1, 'zero')`; `false` or
   missing → `(0, 'unknown')`. The current corpus has 1,453 complete and 31
   incomplete rings; the importer currently hardcodes all rings to `(1, 'zero')`
   and must be corrected, with a 31-row D1 update delta.
2. **Theory computation provenance.** Populate `computation_provenance` for
   theory computations as well as Steenrod computations, using the corpus
   `computation` object's `date`, `git_commit`, `git_dirty`, `tools` (and
   `generator` when no version is recorded) and the space's facets hash as
   `input_sha256`. This makes `expand_evidence` parity possible; current D1 has
   provenance only for Steenrod computations.

Projection rows and expected current counts:

| Table | Source | Current count |
| --- | --- | ---: |
| `families` | `manifest.families` | 19 |
| `space_metadata` | one row per space | 212 |
| `space_aliases` | `space.aliases` | 272 |
| `space_tags` | `space.tags` | 1,069 |
| `group_derivations` | `theories.*.homology/cohomology.degrees[].derivation` | 6,853 |
| `steenrod_slots` | `steenrod.*.slots` | 5,997 |
| `theorem_metadata` | `manifest.theorems` | 8 |
| `theorem_applications` | homotopy routes + derived-projective scope | 193 (179 governing/supporting + 14 derived rule) |
| `homotopy_evidence` | `homotopy.provenance/source/route` | 198 |
| `trust_checks` | `record_checks.py` report + `CHECK_METADATA` | 23 |

Validation failures that must block import:

- `space_metadata`: exactly one row per space; `slug` equals corpus `slug`,
  non-empty and unique; `normalized_name` equals the shared normalization of
  `spaces.name`; `family` exists in `families`; `family_label` equals the
  family label; `dimension` integer/null; `family_parameter` integer/null;
  `summary`, `name_tex`, `topological_type`, `catalogue_source` match corpus;
  every family count equals the number of `space_metadata` rows for it and no
  family has an unexpected count.
- `space_aliases`: positions match corpus order; `normalized_alias` equals the
  shared normalization; no duplicate normalized alias within a space.
- `space_tags`: positions match corpus order; no duplicate tag within a space.
- `group_derivations`: every row references an existing `groups` row; every
  corpus cohomology/homology degree with a `derivation` has a row; no dangling
  rows.
- `steenrod_slots`: every slot references a `steenrod_modules` row; every
  corpus slot is present with matching `op`/`power`/`source_degree`/
  `target_degree`/`status`/`reason`; every computed slot whose source group
  rank is > 0 has exactly one `steenrod_actions` row per source class (zero
  rows allowed when the source group rank is 0); `zero_by_degree` slots have no
  action rows.
- `theorem_metadata`: exactly one row per manifest theorem; `checked_by_us`
  matches the manifest; `theorem_applications`: every `theorem_id` and
  `space_id` exists; governing/supporting relations match homotopy routes;
  `derived_rule` relations cover the derived projective spaces for the
  projective-rule theorem.
- `homotopy_evidence`: one row per space with a homotopy block; JSON columns
  valid; route theorem ids exist in `theorems`.
- `trust_checks`: names equal `CHECK_NAMES` exactly (23); no missing/unknown
  checks; total instances and failures match the `record_checks.py` report;
  failures must be zero (the import gate already requires all checks).
- Existing checks `check_dangling`, `check_ring_products`, `check_ledger`,
  `check_coverage`, `record_checks.check_documents` remain in force; adding
  projection checks must not change `CHECK_NAMES`, `docs/architecture/
  record-checks.md`, Trust page summary or ADR 0016 scope (these are not new
  record consistency checks).

`tests/test_import_checks.py` (or a new `tests/test_projection_import.py`)
should load a small fixture through `schema/v0.2.sql` + `schema/projection.sql`
and verify the savepoint/rollback behavior and each validation failure; a
full-corpus test asserts the expected counts above and `scripts/record_checks.py`
still reports 23 checks / 14,170 passes.

### 4.5 Where theorems and trust checks come from

The canonical D1 `theorems` table holds only `(id, name, statement, citation,
citation_id, locator)`. It does not hold the manifest's `checked_by_us`,
`scope`, `corollary`, or the theorem-to-space applications, and D1 has no
trust-check table at all. The site's `/theorems/` and `/trust/` pages are built
at build time from `corpus/` and `record_checks.py` output. Therefore:

- `read_theorems` reads `theorems` plus the derived `theorem_metadata` and
  `theorem_applications` projection; no Worker code reads `corpus/` or hashes
  theorem prose.
- `read_trust_checks` reads the derived `trust_checks` projection populated by
  the import gate, plus `meta` and per-record `review_state` columns. It never
  claims human review; `review.statement` is the standard `"No human review
  yet"`, and the check scope/limits state that the 23 checks run on the 198
  computed spaces, not the 14 derived projective spaces, and are consistency
  evidence rather than recomputation.
- `scripts/record_checks.py` gains a `CHECK_METADATA` mapping keyed by the same
  names as `CHECK_NAMES` with `group`, `description`, `scope` and `limits`;
  `tests/test_record_checks.py` (or a new test) asserts its keys equal
  `CHECK_NAMES`. The documentation table in `docs/architecture/record-checks.md`
  remains the human reference; no check names change.

Similarly, canonical D1 lacks the corpus Steenrod slot ledger, group derivation
methods and homotopy provenance/source blocks; the derived tables in §4.3
provide them so `read_steenrod` and `expand_evidence` do not assume data that
D1 does not hold.

### 4.6 Static pages and Worker boundary

- Static pages continue to build from `corpus/` via `lib/corpus.ts` and the
  corpus adapter; no page moves to request-time D1 reads.
- The Worker imports only `lib/conditions.ts`, `lib/query.ts`, `lib/domain/*`
  (types/coverage/reads/d1 adapter), `worker/*` and dependencies. It must not
  import `lib/corpus.ts`, `lib/tex.ts`, `lib/derivations` presentation helpers,
  `app/`, Next, React, `node:fs`, `node:path` or `node:crypto`. Add a test or
  build-time import check (for example scanning imports from `worker/` and
  `lib/domain/` for forbidden modules) to pin this boundary.
- No KV, no bundled corpus snapshot, no new D1 database, no Durable Object.
  `DB` is read-only; `FEEDBACK_DB` receives only feedback/thumbs (existing) and
  the one aggregate MCP analytics row per `tools/call`.

## 5. Runtime, transport, configuration and limits

### 5.1 Endpoint and protocol

- Endpoint: `https://homology-db.homology-db.workers.dev/mcp` in the existing
  Worker (`worker/index.ts` `fetch`), alongside `/api/health`, `/api/query`,
  `/api/feedback`, `/api/usage` and static assets. No new Worker, no custom
  domain, no `routes`.
- Stateless `createMcpHandler` from `agents/mcp/server` with an MCP SDK v2
  `McpServer` factory from `@modelcontextprotocol/server`; default
  `legacy: "stateless"`, `responseMode: "auto"` (JSON or request-scoped SSE),
  route `/mcp`. The handler creates a fresh server per request; no protocol
  session, no `Mcp-Session-Id`, no GET/DELETE stream (405), no server-initiated
  requests, no Durable Object, no OAuth. Both modern `2026-07-28` (including
  `server/discover`) and legacy `initialize` clients are served on the same
  endpoint.
- Keep `workers.dev`; do not enable Workers Cache (`cache.enabled`), do not use
  the Cache API (documented for custom domains/Pages Functions, not
  `workers.dev`), and add no shared result cache. Revisit only if measured
  traffic requires a custom domain or KV tradeoff (#81).
- `serverInfo`: name `homology-db`, version `0.1.0` (or the package version).
  `instructions` is self-contained in its first 512 characters:

```text
Read-only Homology Atlas: 212 homotopy types with homology, cohomology, rings, Steenrod operations, characteristic classes, homotopy and π₁ over seven coefficient theories. Resolve a space by canonical id, name or alias, then read one aspect. Every result carries status and coverage; missing is never zero. Use query_spaces for structured filters, expand_evidence for provenance and the corpus hash, and read_trust_checks for review and trust metadata.
```

- No auth: no OAuth discovery routes, no `401` challenge, no `WWW-Authenticate`
  header, no API keys, no accounts. `createMcpHandler` performs Origin/Host
  validation; keep its default behavior (origin-less non-browser MCP clients
  remain valid, malformed/invalid browser `Origin` returns 403). Do not add a
  wildcard CORS policy. Set `Cache-Control: no-store` on `/mcp` responses.

### 5.2 Dependencies and configuration changes

`package.json` / `package-lock.json`:

- Add runtime dependencies `agents`, `@modelcontextprotocol/server` and `zod`
  (the Agents SDK MCP handler and MCP SDK v2 stack documented in
  `docs/research/mcp-worker-runtime.md`). Pin exact versions compatible with
  each other in `package.json`/`package-lock.json`; verify with `npm ls` and
  `npx wrangler deploy --dry-run`. Do not add a Node-only server dependency.
- `npm test` remains `node --test tests/*.test.ts`; Node 24 type stripping is
  already used by the existing tests.

`wrangler.jsonc`:

- Keep `name`, `main: "worker/index.ts"`, `compatibility_date` (`2026-11-25`
  unless the chosen SDK requires a newer date, in which case bump and record
  it), `assets.directory: "./out"` and both existing D1 bindings (`DB`,
  `FEEDBACK_DB`).
- Add two Rate Limiting bindings with distinct namespace ids (placeholder ids
  below; assign stable unique ids at implementation):

```jsonc
"ratelimits": [
  { "name": "LIMITER_IP",  "namespace_id": "1001", "simple": { "limit": 30,  "period": 60 } },
  { "name": "LIMITER_ALL", "namespace_id": "1002", "simple": { "limit": 300, "period": 60 } }
]
```

- Add observability:

```jsonc
"observability": { "enabled": true }
```

- Do not add `durable_objects`, `kv_namespaces`, `r2_buckets`, `queues`,
  `cache`, `routes` or a new D1 binding. Existing static assets remain served
  without invoking the Worker; `/mcp` is a Worker route.

### 5.3 Rate limiting policy

The Rate Limiting binding is approximate, eventually consistent and
per-location; it is not a hard cross-location quota. It was verified deployable
on the owner's Free-plan account in the #81 follow-up (scratch binding
`LIMITER`, limit 2 per 60 s; three immediate calls returned `success: true`;
this confirms availability/configuration, not strict enforcement). The scratch
Worker is deleted and no new resource remains.

Implementation policy:

- Before invoking `createMcpHandler`, parse only the JSON-RPC method/tool name
  from a cloned request body (never log or store it). For `/mcp` POSTs, check
  both bindings:
  - per-IP key: `ip:${CF-Connecting-IP ?? "unknown"}` with `delta = weight(tool)`;
  - aggregate key: `all` with `delta = weight(tool)`.
  If a binding is absent (local dev/tests), skip that check; production
  declares both.
- Weights:

| Weight | Tools |
| ---: | --- |
| 1 | `resolve_subject`, `list_families`, `read_coverage`, `read_theorems`, `read_trust_checks` |
| 2 | `search_spaces`, `read_groups`, `read_homotopy`, `read_ring`, `read_steenrod`, `read_characteristic_classes`, `expand_evidence` |
| 3 | `query_spaces` |

For non-`tools/call` requests (`initialize`, `tools/list`, `server/discover`,
notifications) use weight 1 for the request check; they do not produce analytics
rows. For an unknown tool name use weight 1 (it will fail at dispatch).
- If either `limit({ key, delta })` returns `success: false`, return HTTP `429`
  with `Retry-After: 60` and a JSON body
  `{"jsonrpc":"2.0","id":null,"error":{"code":-32000,"message":"rate limited"}}`.
  Log one structured reject event with `event: "mcp_rate_limited"`, `status:
  429`, `duration_ms`, `rows_read: 0` and tool name if known; never log IP or
  body. Do not write an analytics row for a 429. Do not use a Durable Object
  limiter in v0.1; if abuse is measured, revisit.

### 5.4 Response size, truncation and soft latency

- `MAX_RESPONSE_BYTES = 262144` (256 KiB), measured as UTF-8 bytes of the
  serialized `structuredContent` JSON. This is the owner decision in #81,
  retained instead of the earlier ~100,000-character proposal. Every truncated
  response carries `truncated: true`, `has_more` where applicable and
  `truncation: { reason, max_bytes, ... }`; list tools truncate at record
  boundaries; degree-bounded reads never drop a requested degree and return
  `response_too_large` if a single record cannot fit.
- Default paging limits keep typical payloads well below the cap: search/query
  50 records, ring products 200, theorem applications bounded by the registry,
  homotopy degrees max 20. The cap is a guardrail, not a target; tests measure
  serialized bytes for the largest space (`random_2_complex:25` and the largest
  ring) and for 200-record pages.
- Soft latency target: **2 seconds** per tool call, accepted as a target to
  validate, not a hard abort. Log `duration_ms` and `slow: true` when over
  2000 ms; no `Promise.race` cancellation is added in v0.1. D1 SQL is capped at
  30 seconds; Workers HTTP has no hard wall-clock timeout; Workers Free has
  10 ms CPU per invocation. Measure the worst space and tune queries/limits.
- `/mcp` responses use `Cache-Control: no-store`; no shared cache.

### 5.5 Observability and logging

- Enable Workers Logs with `observability.enabled: true`. Emit structured JSON
  logs only with `event` (`mcp_call`, `mcp_rate_limited`), `tool`, `status`
  (HTTP/MCP outcome category), `duration_ms`, `rows_read` (sum of D1
  `meta.rows_read` across statements), and `slow` where applicable.
- Never log MCP arguments, query text, prompts, outputs, response bodies,
  headers, IP addresses, `clientInfo` raw names or any identifier. Never put
  request bodies into logs. Workers platform invocation metadata may include
  request headers/URLs; do not add custom logs that duplicate them. Aggregate
  analytics live only in `FEEDBACK_DB` (§6).
- Sum `meta.rows_read` from every D1 result in a tool call; if a query fails,
  log `rows_read: 0` or the partial sum and a stable error category. Do not log
  raw D1 errors containing SQL or bound values.

### 5.6 Error and origin semantics

- Invalid JSON / malformed JSON-RPC / header mismatch / unsupported protocol:
  handler/SDK behavior with HTTP 400; do not invent a mathematics result.
- Invalid tool arguments: `isError: true` with `invalid_arguments`; server-side
  validation must reject missing required fields, wrong types, out-of-range
  limits/degrees, unknown theory/variant, and >20 degrees (the omp-harness
  prototype only tested client-side schema rejection; server-side tests are
  required).
- Unknown subject: `subject_not_found`; ambiguous normalized name/alias:
  `subject_ambiguous` with `details.candidates`; no math fields.
- Unknown theory: `theory_not_found`; unknown tool: JSON-RPC/MCP tool error
  from SDK, not an analytics row.
- Origin: invalid/malformed browser `Origin` → 403 from `createMcpHandler`;
  origin-less non-browser clients accepted; no `Access-Control-Allow-Origin`
  wildcard. GET/DELETE on `/mcp` → 405 from the stateless handler. No `401`
  path.
- D1 quota/outage: explicit `internal_error`/unavailable error, never an empty
  result or zero group (ADR 0006 failure rule).

## 6. Analytics schema, reporting and privacy

### 6.1 Unified `usage_events` DDL and migration

`FEEDBACK_DB` keeps `feedback` and `thumbs` unchanged. `usage_events` is
rebuilt as one unified table (no second parallel events schema). Update
`schema/feedback.sql` to:

```sql
CREATE TABLE IF NOT EXISTS usage_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL CHECK (channel IN ('mcp_agent', 'web_human')),
  action TEXT NOT NULL,
  client_family TEXT CHECK (
    client_family IS NULL OR client_family IN ('claude', 'chatgpt', 'other', 'unknown')
  ),
  created_at TEXT NOT NULL,
  CHECK (
    (channel = 'web_human' AND action = 'query_run' AND client_family IS NULL)
    OR
    (channel = 'mcp_agent'
      AND action IN (
        'resolve_subject', 'search_spaces', 'query_spaces', 'read_groups',
        'read_homotopy', 'read_ring', 'read_steenrod',
        'read_characteristic_classes', 'read_coverage', 'read_theorems',
        'read_trust_checks', 'list_families', 'expand_evidence'
      )
      AND client_family IS NOT NULL
      AND client_family IN ('claude', 'chatgpt', 'other', 'unknown'))
  )
);
```

Migration for the existing remote/local `homology-db-feedback` database
(tracked as `schema/feedback-migration-mcp.sql`, applied with
`npx wrangler d1 execute homology-db-feedback --remote --file=...` after a
local test):

```sql
CREATE TABLE usage_events_new (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  channel TEXT NOT NULL CHECK (channel IN ('mcp_agent', 'web_human')),
  action TEXT NOT NULL,
  client_family TEXT CHECK (
    client_family IS NULL OR client_family IN ('claude', 'chatgpt', 'other', 'unknown')
  ),
  created_at TEXT NOT NULL,
  CHECK (
    (channel = 'web_human' AND action = 'query_run' AND client_family IS NULL)
    OR
    (channel = 'mcp_agent'
      AND action IN (
        'resolve_subject', 'search_spaces', 'query_spaces', 'read_groups',
        'read_homotopy', 'read_ring', 'read_steenrod',
        'read_characteristic_classes', 'read_coverage', 'read_theorems',
        'read_trust_checks', 'list_families', 'expand_evidence'
      )
      AND client_family IS NOT NULL
      AND client_family IN ('claude', 'chatgpt', 'other', 'unknown'))
  )
);
INSERT INTO usage_events_new (id, channel, action, client_family, created_at)
  SELECT id, 'web_human', 'query_run', NULL, created_at FROM usage_events;
DROP TABLE usage_events;
ALTER TABLE usage_events_new RENAME TO usage_events;
```

Wrangler's remote `d1 execute --file` rejects explicit `BEGIN`/`COMMIT`
statements (it directs callers to Durable Object storage transactions); the
migration therefore runs the four statements in sequence. Verify the table
shape and row counts immediately after applying.

`worker/feedback.ts` changes `usageSql` to insert
`(channel, action, client_family, created_at) = ('web_human', 'query_run',
NULL, ?)`. `validateUsage` remains `{ event: "query_run" }`. `/api/usage`
remains the only web query-run writer.

### 6.2 Counting rules and client family

- Record one `usage_events` row with `channel = 'mcp_agent'` per `tools/call`
  for a registered tool that passes rate limiting and reaches tool dispatch,
  including tool-level argument/domain errors. Do not record `initialize`,
  `tools/list`, `server/discover`, notifications, unknown tools, rate-limit
  429s or log-only events. The row is written in the `/mcp` request wrapper
  after the handler returns (or throws) for a qualifying `tools/call`, so it
  is exactly one row per call; an analytics write failure is logged and never
  changes the tool response.
- Web query runs are recorded once through `/api/usage` when the query form
  runs. An MCP `query_spaces` call is not recorded as a web `query_run` and is
  not sent to `/api/usage`; no double counting.
- Human page views remain in Cloudflare Web Analytics and are not copied into
  `FEEDBACK_DB`.
- `client_family` derivation is best-effort from protocol self-reported
  metadata only; raw names/versions and headers are never stored or logged:
  1. Parse the request body (cloned) for JSON-RPC `params._meta` and
     `params.clientInfo` (legacy `initialize` `params.clientInfo`, or modern
     `params._meta["io.modelcontextprotocol/clientInfo"]`).
  2. If any `_meta` key starts with `openai/`, classify `chatgpt`.
  3. Otherwise inspect `clientInfo.name` case-insensitively: names matching
     `claude-ai`, `claude-code`, or `Anthropic` (including service suffixes
     beginning `anthropic`/`claude`) → `claude`; names matching `chatgpt` or
     `openai` → `chatgpt`; any other non-empty name → `other`.
  4. Absent `clientInfo` and no `openai/*` key → `unknown`.
  Do not use `User-Agent`, `Origin`, IP addresses or `_meta["openai/subject"]`/
  `session`/`organization` values. Legacy stateless calls lose the
  `initialize` `clientInfo`; they classify `unknown` unless per-call metadata
  supplies a signal. Store only the enum `claude`, `chatgpt`, `other`,
  `unknown` (or `NULL` for `web_human`).

### 6.3 `scripts/feedback_list.py` reporting

Replace the single `usage_events` query with
`SELECT channel, action, client_family, created_at FROM usage_events ORDER BY
created_at DESC, id DESC` and split reporting:

- `== Query runs ==` filters `channel = 'web_human'` and
  `action = 'query_run'`; keep the existing shape
  (`query_run total: N` followed by `  YYYY-MM-DD: n` lines, or
  `No query runs recorded.`).
- `== MCP tool calls ==` filters `channel = 'mcp_agent'`; output:
  `mcp_agent total: N`, then `  client families:` with one line per family in
  order `claude`, `chatgpt`, `other`, `unknown` (including zeros), then
  `  tools:` with each tool alphabetically (`    <tool>: n`), then `  days:`
  with days descending (`    YYYY-MM-DD: n`). Empty state:
  `No MCP tool calls recorded.`
- `main()` prints headings in order `== Feedback ==`, `== Thumbs ==`,
  `== Query runs ==`, `== MCP tool calls ==`. Update
  `tests/test_feedback_list.py` for the new headings and formats; keep it
  read-only and add no new dependencies.

### 6.4 `/privacy/` exact copy

In `app/privacy/page.tsx`:

1. In the `#analytics` section, append after the Cloudflare Web Analytics
   sentence:

```text
Human page views and visits remain with Cloudflare Web Analytics and are not
copied into the feedback store.
```

2. In the `#feedback` section, keep the existing paragraph about structured
   feedback and thumbs; change the sentence about query runs to:

```text
The feedback store also counts query runs. Those events hold only the event
name and timestamp, never query text or identifiers.
```

3. Add a new section after `#feedback` (before `#sharing`):

```jsx
      <section id="mcp">
        <h2>MCP server</h2>
        <p>
          The MCP endpoint at <code>/mcp</code> records aggregate call counts only:
          the channel, the tool name, a coarse self-reported client family (Claude,
          ChatGPT, other or unknown) and a timestamp. It stores no query arguments,
          prompts, outputs, IP addresses or persistent identifiers. Human page views
          remain with Cloudflare Web Analytics and are not copied into the feedback
          store.
        </p>
      </section>
```

This copy uses no banned claim words, no marketing adjectives, and keeps the
privacy note footer-only (no navigation change). Update
`scripts/smoke_build.py` `CHECKS["privacy/index.html"]` to include `"MCP
server"`, `"aggregate call counts"` and `"self-reported client family"` in
addition to the existing needles.

## 7. Client compatibility

- **Transport and eras.** Serve one public HTTPS Streamable HTTP endpoint
  `/mcp`; accept `Accept: application/json, text/event-stream`; return JSON or
  request-scoped SSE. Modern MCP `2026-07-28` is stateless POST-only with
  `server/discover` and no GET stream; `createMcpHandler` handles it. Keep
  `legacy: "stateless"` for `initialize` clients (`2025-11-25` and earlier);
  no session ID is issued, GET/DELETE return 405, and legacy pushed requests are
  unavailable. That is sufficient for tools-only reads.
- **Authless connectors.** ChatGPT custom MCP server supports **No
  authentication**; Claude custom connector supports **No sign-in**. No OAuth
  metadata, 401 challenge or `WWW-Authenticate` response is needed; do not add
  one. Claude connects from Anthropic's cloud over public HTTPS port 443 with a
  public IPv4 A record; `workers.dev` is a normal public hostname, and the
  endpoint must not redirect to another host. Register the exact URL
  `https://homology-db.homology-db.workers.dev/mcp`.
- **Tool descriptors.** All 13 tools have unique names, non-empty descriptions,
  explicit boolean annotations `readOnlyHint: true`, `destructiveHint: false`,
  `openWorldHint: false`, `inputSchema`, and `outputSchema` (required by
  ChatGPT when returning `structuredContent` and by Claude for tool hints).
  OpenAI's workspace tool cap is 1,000 distinct names; 13 is well under it.
  Claude requires `readOnlyHint` and `destructiveHint`; ChatGPT treats missing
  `readOnlyHint` as a write action, so never omit annotations.
- **Instructions.** Keep the first 512 characters of server `instructions`
  self-contained; the exact string is in §5.1 (under 512 characters) and names
  read-only behavior, resolver, status/coverage, missing-never-zero and the
  main tools.
- **Result-size risk.** Claude hosted surfaces document about 150,000
  characters per tool result and a 240-second tool-call timeout; Claude Code
  defaults to 25,000 output tokens and has a 16 MiB HTTP/SSE response limit.
  The owner chose a 256 KiB (262,144-byte) server cap, which can exceed Claude's
  ~150,000-character limit for ASCII payloads. Mitigation: default paging is
  50 records, ring products 200, degrees max 20; typical payloads must stay well
  under ~100,000 characters; measure the largest responses and use paging; the
  cap itself remains 256 KiB with explicit truncation metadata. No numeric
  ChatGPT response-size or tool-call timeout limit was found in official docs;
  keep outputs conservative and bounded for that reason.
- **Client identity.** Claude documents `clientInfo.name` values such as
  `claude-ai`, `Anthropic` (with possible service suffix) and `claude-code`.
  ChatGPT's exact `clientInfo`/User-Agent/Origin values are undocumented;
  `_meta["openai/*"]` keys are optional and best-effort. Use these only for
  aggregate `client_family` (§6.2), never authorization, rate-limit exemption or
  behavior. Legacy `initialize` `clientInfo` is not persisted by the stateless
  handler, so legacy per-call attribution is limited; `unknown` is expected.
- **Other harnesses.** Codex, Cursor, OpenCode and VS Code work with a standard
  remote Streamable HTTP endpoint with no bespoke path; no local stdio server
  is part of v0.1.
- **Prototype evidence and limits.** The connection prototype at `af79d12`
  passed local and remote MCP probes (`initialize`, `tools/list`,
  `read_homology` for `torus:2` degree 1 with rank 2, empty torsion, coverage
  and corrected canonical URL `.../spaces/torus-2/`) and the blind omp-harness
  check (#83, 2026-12-21) mounted over HTTP/SSE on the first try, called degrees
  0, 1, 2, 5 and -1, saw client-side schema rejection of five invalid calls,
  and unmounted cleanly. The prototype returned `no_group_row` above the
  coverage bound; the final status vocabulary fixes that. The omp check did not
  exercise the final 13-tool surface, 256 KiB cap, 2-second target, server-side
  validation, analytics or privacy copy. **No real ChatGPT or Claude paid-account
  connector runs were performed**; the scratch Worker was deleted and #82/#83
  are closed after the owner accepted the blind evidence. Real-account behavior
  (including ChatGPT protocol-lane selection and Claude's ~150k limit) remains
  an unverified risk, not a completed validation.

## 8. Verification plan

All new tests follow existing conventions: TypeScript behavior tests under
`tests/*.test.ts` with `node --test`; Python unittest files under `tests/`
with `python3 -m unittest discover -s tests -p "test_*.py"`; assertions target
observable behavior, not source text. No test edits outside the handoff slices.

### 8.1 Behavior-focused unit tests

- `lib/domain/coverage.ts`: recorded group; `known_zero_by_coverage` for
  `vanishes_above` at `degree >= vanishes_above` and for missing rows inside a
  complete/window/periodic window; `unknown_not_asserted` with no coverage or
  unknown kind; `derived_periodic` representative mapping for CP∞ degree 22
  (period 2, source 20) and missing representative → unknown; negative degrees
  follow row/coverage rules, not implicit zero. Ring completeness
  `(multiplication_complete, omitted_products)` matrix; homotopy status →
  group mapping (no group for nfg/over_budget/not_computed/missing; named group
  fields preserved); Steenrod slot status matrix (recorded zero image,
  `zero_by_degree`, `unknown_not_asserted`, coverage-licensed zero).
- Resolver: exact id case-sensitive precedence; trim/collapse/NFC/lowercase
  normalization; name vs alias precedence; fixture duplicate name/alias returns
  all candidates; slug/tag/`name_tex`/source-id not matched; no substring.
- Degree/paging/bounds: missing selector rejected; >20 degrees rejected; limit
  default 50, max 200, >200 rejected; `limit + 1` has_more/truncated/
  next_offset; byte-cap truncation sets `truncation.reason = "byte_cap"`;
  single-record over-cap returns `response_too_large`.
- Output shape: every tool's `structuredContent` validates against its declared
  `outputSchema`; `content[0].text` parses to the same object; error results
  have `isError: true` and validate the error schema.
- Import module seam: Worker/domain import scan rejects `lib/corpus.ts`,
  `lib/tex.ts`, `app/`, Next/React and `node:*` imports; `lib/query.ts` tests
  moved from `worker/index.ts`.

### 8.2 Import and projection gates

- `python3 scripts/import_corpus.py --db /tmp/homology-db-v01.sqlite3` must
  succeed with zero failures, loading `schema/v0.2.sql` +
  `schema/projection.sql`; report counts match §4.4 (212 spaces, 272 aliases,
  1,069 tags, 19 families, 6,853 derivations, 5,997 slots, 8 theorem metadata,
  193 applications, 198 homotopy evidence rows, 23 trust checks); ring
  completeness has 1,453 complete and 31 incomplete rows.
- `python3 scripts/record_checks.py` still reports 23 named checks and 14,170
  passing instances with 0 failures on the current corpus; `CHECK_NAMES`,
  `CHECK_METADATA`, `docs/architecture/record-checks.md` and the Trust summary
  stay in sync; `tests/test_record_checks.py` still passes.
- New projection tests: fixture load/rollback; each validation failure in §4.4
  is rejected; alias normalization parity between Python importer and
  TypeScript resolver; `space_metadata.slug` unique and canonical URL mapping
  `torus:2` → `/spaces/torus-2/`; theorem applications and trust check
  projection counts.
- `tests/test_v01_schema.py` remains unchanged and passes (canonical schema
  frozen); `schema/projection.sql` tests cover foreign keys/checks and
  `homotopy_degrees_by_space_degree` query plan.

### 8.3 D1 delta and write checks

- Build an old local SQLite snapshot and a new one with projection +
  ring-completeness/provenance updates; run
  `python3 scripts/d1_delta.py --from OLD --to NEW --plan` and review the
  estimated writes before applying. Expected order: additive projection DDL,
  projection rows, 31 ring updates, theory `computation_provenance` rows,
  `homotopy_degrees_by_space_degree` index, `meta.projection_version`; total
  is roughly 20k–22k writes (measure with the script), below the 100,000/day
  cap; never run a full reload. Apply with `--apply` only after the plan and
  owner authorization; record the ledger. Verify no canonical mathematical
  table row changed except the 31 ring completeness updates and added
  provenance rows, and `python3 scripts/verify_v01.py --remote` still matches
  `meta.corpus_sha256`, `schema_version` and `spaces`.
- `FEEDBACK_DB` migration: apply the `usage_events` migration to a local copy
  first; assert existing `query_run` rows become
  `channel='web_human', action='query_run', client_family=NULL` with ids and
  timestamps preserved; assert new `mcp_agent` rows require an enum family and
  valid tool action; then apply to remote after deploy ordering (§9.2).
- D1 write budget: one analytics row per qualifying MCP `tools/call` shares the
  100,000 rows/day `FEEDBACK_DB` cap with feedback/thumbs; rate limiting and
  one-row-per-call counting keep it bounded. Never write analytics for
  initialize/list/429s.

### 8.4 D1 `meta.rows_read` measurements and read-budget arithmetic

Existing evidence:

- D1 Free: 5,000,000 rows read/day, 100,000 rows written/day, 100,000 Worker
  requests/day, 10 ms CPU/invocation, 50 D1 queries/invocation. Rows read means
  rows scanned, not rows returned.
- Measured live `/api/query` torsion example: **1,302 rows read** for 98
  spaces. Local plans: group ~420, Steenrod ~447, characteristic ~400, homotopy
  ~3,286 before the `(space_id, degree)` index; point space lookup 1 row; exact
  group row 1 row (3 with two torsion rows); all 70 CP² groups 70 rows. Full
  worst page `random_2_complex:25` read 3,437 rows; median full page 185.5;
  worst SQL wall time 10.2 ms before Worker CPU/serialization
  (`docs/architecture/request-time-reads.md`).
- Arithmetic: 5,000,000 / 1,302 ≈ 3,840 measured torsion queries/day;
  5,000,000 / 3,437 ≈ 1,455 worst full pages/day; 5,000,000 / 200 = 25,000
  calls/day at 200 rows each; 5,000,000 / 50 = 100,000 calls/day at 50 rows
  each (the average row budget if every Worker request queries D1).

MCP budget targets and verification:

- `resolve_subject` exact id: 1–3 rows; normalized name/alias: indexed lookup,
  a few rows. `read_groups` bounded 20 degrees: tens to ~150 rows including
  torsion/coverage. `read_coverage`: <=42 rows. `read_theorems`: ~200 rows
  (theorem applications). `read_trust_checks`: 23 rows. `expand_evidence`:
  bounded per scope, typically <100 rows plus one JSON evidence row.
  `read_ring`: one ring row (largest algebra ~34 KB) plus one-theory generators
  (max ~511 rows on the largest space) and paged products. `read_steenrod`
  bounded by degrees/ops; `read_homotopy` bounded 20 degrees plus one space's
  rows; `search_spaces` scans 212 metadata rows (plus aliases/tags indexes);
  `query_spaces` uses the shared condition SQL, with the new
  `homotopy_degrees(space_id, degree)` index to bring the homotopy condition
  down from ~3,286 rows.
- After implementation, measure representative calls with D1 `meta.rows_read`
  in Workers Logs or a local/remote `wrangler dev` probe: one call each for
  `resolve_subject`, `search_spaces` text/browse, `query_spaces` (torsion,
  group, Steenrod, characteristic, homotopy), each `read_*`, `list_families`,
  `read_theorems`, `read_trust_checks`, `expand_evidence`, and the worst space
  `random_2_complex:25`. Record the table in the implementation PR/issue and
  compare with the 5M/day arithmetic. A call reading >2,000 rows is a
  regression to investigate; a typical mix should stay within the 5M/day cap at
  the observed traffic.

### 8.5 Build, smoke, line budget and CI

- `npm ci` then `npm test` (existing 54 TS tests plus new MCP/domain/analytics
  tests); `npm run build` (static export must still succeed with no Worker/Node
  boundary violation); `npm run smoke` (19 pages, banned words absent, raw math
  absent, plus new `/privacy/` MCP phrases); `python3 -m unittest discover -s
  tests -p "test_*.py" -v`; `python3 scripts/line_budget.py` — current baseline
  **10,759 / 15,000 lines across 83 files, largest 482/500** (ADR 0017); ADR 0018
  raises the total to 18,000 (14,894 used after slice 3). New implementation must
  stay under 500 lines per file and within the total headroom; split modules
  before hitting limits. Update the generated file map
  with `python3 scripts/file_map.py --write` and pass `--check` (CI runs both
  and diffs `docs/architecture/file-map.html`). `npx wrangler deploy --dry-run`
  must succeed and report bundle size/startup acceptable; `npm ls` must show
  compatible `agents`/`@modelcontextprotocol/server`/`zod`.
- CI already runs import, `npm test`, build, smoke, Python tests, line budget
  and file-map check; update CI only if a new command is needed (for example a
  worker import-boundary check). No new GitHub workflow required.

### 8.6 Handler, protocol, auth, origin and error tests

Add TypeScript tests that call `worker.fetch` with a fake `DB`/`FEEDBACK_DB`/
`LIMITER` env (the existing `tests/feedback.test.ts` pattern) and assert:

- `/mcp` is routed to `createMcpHandler`; `/api/health`, `/api/query`,
  `/api/feedback`, `/api/usage` still behave as before; `/mcp` response carries
  `Cache-Control: no-store`; no `Mcp-Session-Id`; GET and DELETE `/mcp` return
  405; no `WWW-Authenticate` or `401` on unauthenticated requests.
- Legacy `initialize` succeeds and `tools/list` returns exactly 13 tools with
  unique names, non-empty descriptions, explicit annotations and
  `outputSchema`; modern `server/discover`/`2026-07-28` lane is handled by the
  SDK (test the stateless request headers/flow as the SDK allows); invalid
  `Origin` returns 403, origin-less request is accepted.
- `tools/call` for each tool returns `structuredContent` plus JSON text and
  schema-valid output; invalid arguments (missing degree, >20 degrees, bad
  theory/variant, limit >200, unknown subject, ambiguous fixture) return
  `isError: true` with the right error code; no mathematical fields leak on
  errors.
- Rate limiting: stub limiter returning `success: false` yields HTTP 429 with
  `Retry-After: 60` and no analytics row; weights per tool are asserted; both
  per-IP and aggregate keys are checked; 429 is logged without IP.
- Byte cap: a response over 262,144 bytes is truncated with `truncated`,
  `has_more`/`next_offset` and `truncation`; a single-record over-cap returns
  `response_too_large`; no required status/coverage/group field is dropped.
- Analytics: one `INSERT INTO usage_events` with `mcp_agent`/tool/enum family
  per qualifying `tools/call`, including tool error; no row for initialize,
  tools/list, 429 or unknown tool; `query_spaces` does not write a web
  `query_run`; client-family derivation cases (`claude-ai`, `Anthropic` with
  suffix, `claude-code`, `openai/locale`, `codex-mcp-client`, `opencode`,
  absent) map to the enum and never persist raw names.
- Logging: structured log payloads contain only allowed fields and no
  arguments/prompts/outputs/IPs (capture console output in tests).

### 8.7 Analytics and privacy tests

- `tests/feedback.test.ts`: `/api/usage` writes
  `('web_human','query_run',NULL,?)`; invalid payloads rejected; `FEEDBACK_DB`
  reads/writes remain isolated from `DB`.
- `tests/test_feedback_list.py`: empty states for query runs and MCP tool
  calls; client-family/tool/day grouping and ordering; headings in order;
  `web_human` rows never appear under `== MCP tool calls ==` and vice versa.
- Privacy: `scripts/smoke_build.py` privacy needles include the new section;
  banned-word and raw-math checks still pass; a small test or smoke assertion
  can pin the presence of `"aggregate call counts"`, `"no query arguments"` and
  `"No human review yet"` on Trust (already checked).
- Migration test: SQLite fixture with old `usage_events` rows migrates with
  ids/timestamps preserved and check constraints reject invalid channel/action/
  family combinations.

### 8.8 Manual omp-harness smoke recipe

After implementation and a deployed preview/production `/mcp` (owner
authorization; the old scratch Worker is deleted and no scratch is recreated for
this check):

```sh
o2ctl mcp mount homdb-blind \
  --url https://homology-db.homology-db.workers.dev/mcp \
  --transport http --timeout 30
# exercise tools/list and tools/call through the mounted server, then:
o2ctl mcp unmount homdb-blind
o2ctl mcp list
```

Exercise at least: `resolve_subject("torus")`; `read_groups(torus:2, HZ,
cohomology, degree 1)` (recorded rank 2); `read_groups(sphere:2, HZ, homology,
degree 3)` (`known_zero_by_coverage`); `read_groups` on a no-coverage space at
an unrecorded degree (`unknown_not_asserted`); `read_groups(CP∞, HZ, homology,
degree 22)` (`derived_periodic`); `read_steenrod(sphere:2, HF_2, Sq¹, degree
2)` (`unknown_not_asserted`); `read_homotopy(torus:2, degree 2)`; `read_ring`
on a complete and an incomplete ring; `read_theorems`; `read_trust_checks`;
`query_spaces` with the torsion example; `search_spaces` browse and text;
`expand_evidence` for the corpus hash; and invalid arguments to confirm
server-side rejection (not just harness-side schema rejection). Record protocol
lane, mounted tool count, any friction and the cleanup result on #87 or the
implementation issue. Real ChatGPT/Claude connector runs remain optional
owner-assisted checks: ChatGPT **No authentication**, Claude **No sign-in**, same
URL; record client metadata observed without prompts/PII and do not claim
validation that was not run.

## 9. Handoff plan and risks

### 9.1 Ordered implementation slices

Each slice ends in a check; commit by coherent scope (AGENTS.md).

1. **Shared query extraction.** Add `lib/query.ts` with `conditionSql`,
   `buildQuery(conditions, limit, offset)` and `parseLimit`; update
   `worker/index.ts` `/api/query` to use it while preserving `{ id, name, kind }`
   responses and `Cache-Control`; update `tests/query.test.ts`. Check: `npm
   test`, query tests. No behavior change to the site.
2. **Projection schema and importer.** Add `schema/projection.sql`,
   `scripts/import_projection.py`; update `scripts/import_corpus.py` (execute
   projection schema, call loader, fix ring completeness mapping, load theory
   computation provenance); add `CHECK_METADATA` to `scripts/record_checks.py`;
   update `tests/test_import_checks.py`/add projection tests. Check: full local
   import, counts from §4.4, `record_checks.py`, Python tests. Then build the D1
   projection delta and apply it only after `--plan` and owner authorization
   (§8.3); verify `verify_v01.py --remote`.
3. **Domain read module and adapters.** Add `lib/domain/types.ts`,
   `coverage.ts`, `reads.ts`, `adapters/corpus.ts`, `adapters/d1.ts`; tests for
   statuses, resolver, bounds, paging, evidence and Worker import boundary.
   Keep static pages build-time and unchanged. Check: domain unit tests and
   import-boundary test.
4. **MCP runtime and tools.** Add `worker/mcp.ts`, `worker/mcp-tools.ts`,
   `worker/analytics.ts`; route `/mcp` in `worker/index.ts`; add dependencies to
   `package.json`/lockfile; add `ratelimits` and `observability` to
   `wrangler.jsonc`; implement rate limits, byte cap, logging, resolver,
   annotations, instructions, output schemas and text fallback; tests for
   handler/protocol/auth/origin/errors/analytics. Check: `npm test`,
   `npx wrangler deploy --dry-run`, local MCP smoke.
5. **Analytics migration, reporting and privacy.** Update
   `schema/feedback.sql`, add `schema/feedback-migration-mcp.sql`, update
   `worker/feedback.ts` `usageSql`, update `scripts/feedback_list.py` and its
   tests, update `app/privacy/page.tsx`, update `scripts/smoke_build.py`
   needles; test migration locally. Apply `FEEDBACK_DB` migration with the
   deploy ordering in §9.2.
6. **Verification and handoff.** Run the full verification plan (§8), measure
   D1 `meta.rows_read`, update `docs/architecture/file-map.*` via
   `scripts/file_map.py --write`, update `docs/architecture/feedback.md`
   (unified `usage_events`, MCP endpoint), `WORKSTATE.md` and `CHANGELOG.md`
   for the user-visible MCP endpoint and privacy copy, run line budget and
   smoke; record the manual omp-harness result. Do not touch prototype branches.

Estimated implementation size: roughly 2,300–3,000 hand-written lines across
new modules/tests/DDL (an estimate, not a measurement), within the 4,241-line
headroom; split files before 500 lines and re-run `scripts/line_budget.py`
after each slice.

### 9.2 Migration and deploy order

1. **Canonical `DB`:** build local SQLite with `v0.2.sql` + `projection.sql` +
   full import; diff against the existing local/remote state with
   `d1_delta.py --plan`; apply additive projection DDL and rows, the 31 ring
   completeness updates, theory computation provenance rows, the homotopy
   index and `meta.projection_version`. Do not rewrite canonical tables and do
   not run a full load. Verify `verify_v01.py --remote` and projection counts.
2. **`FEEDBACK_DB`:** apply `usage_events` migration immediately before (or in
   the same change window as) deploying the Worker that writes the new schema.
   The old Worker's `/api/usage` insert uses the removed `event` column, so
   keep the window short; feedback/thumbs are unaffected. Verify migrated rows
   and the check constraints.
3. **Worker deploy:** `npm run build && npx wrangler deploy` after the DB
   changes; verify `/api/health`, `/api/query` unchanged and `/mcp` discover/
   list/call; run the manual omp-harness recipe; watch Workers Logs for
   `rows_read`, 429s and errors; confirm `/privacy/` smoke. No cache/DO/KV
   resources are created. Update `WORKSTATE.md` and the map after checks.

### 9.3 Risks and mitigations

| Risk | State | Mitigation |
| --- | --- | --- |
| Real ChatGPT/Claude account behavior unverified | Open | omp-harness and prototype evidence accepted by owner; real-account runs remain optional owner checks; keep standard dual-era endpoint, annotations and small outputs. |
| 256 KiB cap exceeds Claude's ~150,000-character hosted limit | Open | Keep defaults well below 100k chars (50 records, 20 degrees, 200 products); page/truncate with metadata; measure largest payloads; owner accepted cap for v0.1. |
| ChatGPT numeric limits undocumented | Open | Conservative bounded responses; no reliance on hidden client limits; test payload sizes. |
| Stateless legacy attribution loses `clientInfo` | Open | Store `unknown` when absent; use `_meta["openai/*"]` when present; never pretend per-call legacy attribution is complete. |
| No shared result cache; D1 read budget | Accepted risk | Scope reads by space/theory/aspect, page with `limit+1`, add homotopy index, measure `meta.rows_read`, log `rows_read`; revisit custom domain/KV only if measured traffic requires (#81). |
| Workers Free 10 ms CPU on worst space | Open/validated partially | Degree/ring bounds; worst SQL measured 10.2 ms wall time, not CPU proof; test worst space through handler; keep payloads small. |
| Rate Limiting binding approximate/eventually consistent/per-location | Validated availability, not strict enforcement | Weighted aggregate + per-IP keys, 429 + `Retry-After`, log rejects; no DO limiter in v0.1; tune from logs if abuse appears. |
| D1 write budget for projection + analytics | Open | Plan delta with `d1_delta.py` (~20k–22k writes estimated), never full reload; one analytics row per qualifying call; share 100k/day cap with feedback. |
| Ring completeness currently hardcoded complete in D1 and site assumes it | Existing gap; fix for MCP | Importer maps `cohomology.complete` to `(multiplication_complete, omitted_products)` and D1 delta updates 31 rows; MCP never infers zero from incomplete rings. Site product-square rendering remains out of scope and is a separate follow-up risk. |
| Theorems/trust checks/derivations/slots/homotopy evidence absent from canonical D1 | Resolved by derived projection | `theorem_metadata`, `theorem_applications`, `trust_checks`, `group_derivations`, `steenrod_slots`, `homotopy_evidence`; validated by import gate; no Worker corpus/Node reads. |
| `usage_events` migration vs old Worker writes | Operational | Short migration/deploy window; `/api/usage` errors during window are non-critical; verify ids/timestamps; feedback/thumbs unaffected. |
| Origin validation vs Claude's undocumented Origin | Open | Use `createMcpHandler` defaults (allows origin-less non-browser clients, rejects invalid browser Origin); do not add custom allowlists; test with real client if available. |
| Projection drift from corpus | Open | Projection is imported from `corpus/` in the same import gate; validation failures block import; `verify_v01.py` checks corpus hash; re-run import/delta on corpus changes. |
| Bundle size/startup with MCP dependencies | Open | Pin compatible `agents`/`@modelcontextprotocol/server`/`zod`; `wrangler deploy --dry-run` and startup measurement; split modules to stay under 500 lines and budget. |

### 9.4 Open conflicts and boundaries resolved here

- **Browse group vs mathematical family.** `GLOSSARY.md` reserves *family* for
  mathematical families and says to use *browse group* for navigation, while
  the corpus/D1 field names and the settled tool name `list_families` use
  `family`/`family_label`. This spec keeps the settled tool name and D1 field
  names for data-contract continuity and states in descriptions/prose that
  these records are browse-group metadata, not mathematical family claims. A
  rename is separate open work.
- **Periodic derivation vs "periodic-aware queries" out of scope.** Map #76
  defers periodic-aware queries, while #84 names `derived_periodic`. This spec
  implements periodic derivation only in `read_groups` from a stored periodic
  coverage claim and stored window representative; `query_spaces` and
  `search_spaces` read stored rows only, and ring/Steenrod periodic synthesis is
  not added in v0.1. This is the narrowest reading consistent with both
  decisions; if the owner wants periodic query filters or periodic ring/Steenrod
  reads, that is a new decision.
- **Projection beyond the #85 minimum.** #85 named metadata/search fields at
  minimum; serving theorem metadata, trust checks, derivation methods, Steenrod
  slot statuses and homotopy evidence without assuming D1 holds them requires
  the additional derived tables in §4.3. They are additive, populated from the
  same corpus/import gate, and leave canonical tables untouched.

## 10. Context pointers

- Map [#76](https://github.com/DaveArcher18/homology-db/issues/76);
  destination [#87](https://github.com/DaveArcher18/homology-db/issues/87).
- Decisions: [#77](https://github.com/DaveArcher18/homology-db/issues/77),
  [#78](https://github.com/DaveArcher18/homology-db/issues/78),
  [#79](https://github.com/DaveArcher18/homology-db/issues/79),
  [#80](https://github.com/DaveArcher18/homology-db/issues/80),
  [#81](https://github.com/DaveArcher18/homology-db/issues/81),
  [#82](https://github.com/DaveArcher18/homology-db/issues/82),
  [#83](https://github.com/DaveArcher18/homology-db/issues/83),
  [#84](https://github.com/DaveArcher18/homology-db/issues/84),
  [#85](https://github.com/DaveArcher18/homology-db/issues/85),
  [#86](https://github.com/DaveArcher18/homology-db/issues/86).
- Wiki: [`docs/agents/wiki/mcp-map-decisions.md`](../agents/wiki/mcp-map-decisions.md),
  [`mcp-runtime-limits.md`](../agents/wiki/mcp-runtime-limits.md),
  [`mcp-shared-read-seam.md`](../agents/wiki/mcp-shared-read-seam.md),
  [`mcp-analytics-privacy.md`](../agents/wiki/mcp-analytics-privacy.md),
  [`mcp-omp-harness-blind-test.md`](../agents/wiki/mcp-omp-harness-blind-test.md).
- Research: `docs/research/mcp-client-requirements.md`,
  `docs/research/mcp-worker-runtime.md`, `docs/research/math-db-mcp-servers.md`,
  `docs/architecture/request-time-reads.md`, `docs/architecture/d1-write-budget.md`,
  `docs/architecture/record-checks.md`, `docs/architecture/feedback.md`.
- Prototypes: `prototype/mcp-tool-surface` at `3245f81`;
  `prototype/mcp-connection` at `af79d12`; `prototypes/mcp-tool-surface.html`;
  `prototype/mcp-connection/README.md`.
- Repository: `schema/v0.2.sql`, `schema/feedback.sql`, `worker/index.ts`,
  `worker/feedback.ts`, `lib/conditions.ts`, `lib/corpus.ts`,
  `scripts/import_corpus.py`, `scripts/feedback_list.py`,
  `scripts/line_budget.py`, `scripts/smoke_build.py`, `scripts/verify_v01.py`,
  `scripts/d1_delta.py`, `app/privacy/page.tsx`, `app/trust/page.tsx`,
  `app/theorems/page.tsx`, `tests/`.
