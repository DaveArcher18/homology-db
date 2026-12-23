# Product stories

Status: current · 2026-12-23 · Owner: Dave

Short map of the reader and agent outcomes the site serves. Space-page
provenance stories remain detailed in
[ADR 0014](../adr/0014-click-to-check-disclosure.md); this page names the
product-level stories so changes can say which one they serve.

| ID | Story | Entry points | Observable outcome |
| --- | --- | --- | --- |
| P1 | As a newcomer, I want to understand what the atlas contains and find a space quickly. | `/`, `/spaces/`, family pages | A visitor can browse alphabetically ordered groups or search a name, id or alias, with natural ordering and a filter on large groups; pages carry canonical, icon and social metadata and a sitemap lists routes and spaces. |
| P2 | As a mathematician, I want to read and compare invariants for a space over the available coefficient theories. | `/spaces/<slug>/` | A space page states the homotopy status (including not recorded), shows the theory picker, groups, rings, cup products, Steenrod operations and characteristic classes, with coverage beside the values. |
| P3 | As a researcher, I want to find spaces satisfying invariant conditions and share the result. | `/query/` | Conditions are ANDed, examples seed a valid query, results link to space pages, and the query is in the URL. |
| P4 | As a sceptical reader, I want to verify provenance, coverage, limits and checks. | `/trust/`, `/theorems/`, provenance disclosures on space pages, `/api/health` | Claims name their source or derivation, missing data is not shown as zero, theorem applied-space lists expand in place, and the corpus hash can be checked against the deployed store. |
| P5 | As an agent user, I want to connect a local or remote agent to the atlas and know what it can read. | footer `MCP` link, `/connect/`, `/mcp` | The local one-prompt install is the first action, the remote endpoint is copyable, and a test call returns a space's groups with status and coverage. |
| P6 | As a reader, I want to send feedback or flag a correction. | header `Request a space`, footer `Send feedback`, `/feedback/`, thumbs on content sections | The feedback page explains purpose and links privacy; feedback and thumbs are recorded without changing the canonical store. |
| P7 | As a maintainer, I want to change data, code or docs without losing provenance or forgetting a gate. | [change framework](change-framework.md), tests, record checks, smoke | Every change has a tier, story, UI statement, docs delta and recorded verification evidence. |

## Page map

- **Discovery:** `/` and `/spaces/` serve P1; `/query/` serves P3.
- **Reading:** `/spaces/` and space pages serve P2; `/theorems/` and `/trust/`
  serve P4.
- **Agent access:** footer and `/connect/` serve P5; `/privacy/` states what
  usage data is kept.
- **Feedback:** footer, content thumbs and `/feedback/` serve P6.
- **Maintenance:** `AGENTS.md`, this product map and the change framework serve
  P7.
