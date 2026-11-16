# 2026-11-16 — LMFDB scope and mathematical database design

**Participants:** David Bowman, Gabriel, David Roe (LMFDB)

**Purpose:** Understand what is different about a mathematical database, how LMFDB handles scale and trust, and what scope is realistic for Homology DB.

## Takeaways

- Scope is deliberately open. Candidate directions include ordinary homology and cohomology, group homology, Eilenberg–MacLane spaces, Kenzo-style homotopy groups, monadic descriptions, manifold-triangulation corpora, Steenrod operations, cup products, and eventually synthetic TMF / spectral-sequence calculations.
- Mathematical databases are read-mostly. Writes are large batch updates. Postgres is comfortable with sequential scans up to roughly 10–100 GB per table; beyond that, indexes and query planning matter much more.
- A stable schema is a thinking tool. Avoid per-object special fields and key-name drift. JSON is fine at the current megabyte scale, but this is the right moment to design the relational contract.
- Development should alternate: define schema → compute a small slice → build the frontend → notice what is missing → revise the backend.
- Prefer precomputed, certifiable data over live computer-algebra calls in the request path. Live CAS creates timeout risk and silent changes when upstream versions change.
- Completeness is a first-class claim. Keep a guaranteed baseline of fast identifying invariants, allow nullable extended data, and state completeness regimes explicitly.
- Three data-collection paradigms are useful: complete regimes, curated interesting objects, and explicit statistical samples.
- Reliability needs its own surface: sources, acknowledgements, tests performed, cross-system checks, theorem checks, and a clear warning when only one unverified system produced a value.
- Lean certificates are a later goal. Design ingestion so computations can dump auxiliary witness data (for example change-of-basis or boundary-reduction witnesses) that would otherwise be expensive to regenerate.
- Knowls are valuable. YAML-backed expandable definitions are sufficient; a full login-and-edit system is not required now.
- Useful interface references: House of Graphs for browsing/filtering and mathbases.org for discovering other mathematical databases.
- Hosting is a real fork in the road: fully static (for example GitHub Pages) versus a VM/serverless backend with a database. The project can stay static longer, but queryability will eventually force the decision.
- Submit to mathbases.org via PR when the project is ready for discovery.

## Decisions

- Keep a takeaway-only meeting log under `docs/meetings/`.
- Treat the next milestone as extending computations and queryability, then agree its exact scope with Gabriel.
- Do not move live computer-algebra computation into the public request path.
- Record completeness regimes and reliability/cross-check status as data, not prose only.

## Open questions

- What is the exact next milestone with Gabriel: which spaces, which invariants, which source corpora?
- Which schema keys are mandatory baseline data, and which are nullable extended data?
- Which computations can be cross-checked by a second engine or a theorem?
- What auxiliary witness data can the compute pipeline emit for later certificates?
- Which query workflows matter first to topologists?
- When does the project need a server/database rather than a static artifact?
- Which frontend and hosting path gives the best UI/UX per unit of effort while keeping costs near zero?
