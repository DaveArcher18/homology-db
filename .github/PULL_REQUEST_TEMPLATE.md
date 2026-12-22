## Change brief

Change tier: <Quick | Standard | High-risk>
Story: <New user story | Existing story: link | Maintenance: link or reason>
Functionality: <New functionality | Adjustment | Bug fix | Refactor | Documentation | Data/provenance | Infrastructure/ops>
UI implications: <Yes — brief/link | No — why | N/A — why>
Docs delta: <docs added/changed/deleted, or None>
Evidence: <commands/results, screenshots, or what could not run>

<!-- Standard and High-risk must fill the fields below; Quick may leave them out. -->

Outcome and acceptance: <user outcome and observable acceptance criteria>
Scope and non-goals: <what changes and what does not>
Data and provenance impact: <None, or sources, coefficients, degrees, conventions and missing-data status>
Performance/cost: <latency, rows read/written, response size, bundle/build or source-budget limits>
Metric/target: <metric or verifiable target, baseline, measurement method and review window; or why none applies>
Verification plan: <deterministic, integration/contract, scenario/agent-harness and production layers that apply>
Failure modes: <expected failures, fallback and graceful degradation>
Learning/experiment note: <hypothesis and what result would mean ship, iterate or kill; or N/A>

<!-- High-risk must also fill these. -->

Rollback and monitoring: <how to observe and undo; owner and trigger>
Owner sign-off: <name/date, or Pending until the merge/deploy gate>

## Checks

- [ ] The change has a focused scope.
- [ ] Relevant tests/checks are described above.
- [ ] Mathematical changes include exact sources, coefficients, degrees, and conventions (or are not applicable).
- [ ] Missing data and human-review status remain honest.
- [ ] Upstream attribution is preserved; no private data or copied material with unclear permission was added.

AI assistance is welcome; mention it where useful and distinguish checks actually
performed from suggestions. Please do not mark agent review as human acceptance.
