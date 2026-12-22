import { readCharacteristicClasses, readGroups, readHomotopy, readRing, readSteenrod } from "./aspects.ts";
import { requireSpaceRef, resolveSpaceQuery } from "./resolve.ts";
import {
  DomainError, STEENROD_THEORY_IDS, THEORY_IDS, TRUST_CANONICAL_URL, familyCanonicalUrl, theoremCanonicalUrl,
  type AtlasAdapter, type AtlasReads, type EvidenceDerivation, type ExpandEvidenceInput, type ExpandEvidenceResult,
  type ListFamiliesInput, type ListFamiliesResult, type QuerySpacesInput, type QuerySpacesResult,
  type ReadCoverageInput, type ReadCoverageResult, type ReadTheoremsInput, type ReadTheoremsResult,
  type ReadTrustChecksInput, type ReadTrustChecksResult, type ResolveResult, type ResolveSubjectInput,
  type ReviewStateOut, type SearchSpacesInput, type SearchSpacesResult, type TrustCheckResult,
} from "./types.ts";
import {
  enforceSize, normalizeConditions, optionalAspect, optionalEvidenceScope, optionalString, optionalTheory,
  optionalVariant, parseLimit, parseOffset, requireString, requireSubject, withPagedRecords,
} from "./validate.ts";
function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
export function createAtlasReads(adapter: AtlasAdapter): AtlasReads {
  return {
    async resolveSubject(input: ResolveSubjectInput): Promise<ResolveResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      return enforceSize(await resolveSpaceQuery(adapter, requireString(args.query, "query", 200)));
    },
    async searchSpaces(input: SearchSpacesInput = {}): Promise<SearchSpacesResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      let text: string | null = null;
      if (args.query !== undefined) {
        if (typeof args.query !== "string" || args.query.length > 200) {
          throw new DomainError("invalid_arguments", "query must be a string of at most 200 characters");
        }
        const trimmed = args.query.trim();
        if (trimmed.length > 0) text = trimmed;
      }
      const family = optionalString(args.family, "family", 200), tag = optionalString(args.tag, "tag", 200);
      const limit = parseLimit(args.limit), offset = parseOffset(args.offset);
      return withPagedRecords(
        (fetchLimit, fetchOffset) => adapter.searchSpaces({ query: text, family, tag, limit: fetchLimit, offset: fetchOffset }),
        limit, offset, (results, meta) => ({ query: text, family, tag, results, ...meta }),
      );
    },
    async querySpaces(input: QuerySpacesInput): Promise<QuerySpacesResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      const { echo, conditions } = normalizeConditions(args.conditions);
      return withPagedRecords(
        (fetchLimit, fetchOffset) => adapter.querySpaces(conditions, fetchLimit, fetchOffset),
        parseLimit(args.limit), parseOffset(args.offset), (results, meta) => ({ conditions: echo, results, ...meta }),
      );
    },
    readGroups: (input) => readGroups(adapter, input),
    readHomotopy: (input) => readHomotopy(adapter, input),
    readRing: (input) => readRing(adapter, input),
    readSteenrod: (input) => readSteenrod(adapter, input),
    readCharacteristicClasses: (input) => readCharacteristicClasses(adapter, input),
    async readCoverage(input: ReadCoverageInput): Promise<ReadCoverageResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      const subject = requireSubject(args.subject), theory = optionalTheory(args.theory_id);
      const variant = optionalVariant(args.variant), aspect = optionalAspect(args.aspect);
      const space = await requireSpaceRef(adapter, subject);
      const rows = (await adapter.listCoverage(space.id, { theory_id: theory, variant, aspect }))
        .map((row) => ({
          theory_id: row.theory_id, variant: row.variant, aspect: row.aspect, kind: row.kind,
          through_degree: row.through_degree, vanishes_above: row.vanishes_above, period: row.period, detail: row.detail,
        }))
        .sort((a, b) => compareText(a.theory_id, b.theory_id) || compareText(a.variant, b.variant) || compareText(a.aspect, b.aspect));
      return enforceSize({
        space, filter: { theory_id: theory, variant, aspect },
        status: rows.length > 0 ? "recorded" : "unknown_not_asserted", coverage: rows,
      });
    },
    async readTheorems(input: ReadTheoremsInput = {}): Promise<ReadTheoremsResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      let theoremId: string | null = null;
      if (args.theorem_id !== undefined) {
        if (typeof args.theorem_id !== "string" || !/^[a-z0-9][a-z0-9-]{0,99}$/.test(args.theorem_id)) {
          throw new DomainError("invalid_arguments", "theorem_id is malformed");
        }
        theoremId = args.theorem_id;
      }
      const limit = parseLimit(args.limit), offset = parseOffset(args.offset);
      return withPagedRecords(
        (fetchLimit, fetchOffset) => adapter.listTheorems({ theoremId, limit: fetchLimit, offset: fetchOffset }),
        limit, offset,
        (records, meta) => ({
          status: records.length > 0 ? "recorded" : "unknown_not_asserted",
          theorems: records.map((theorem) => ({
            id: theorem.id, name: theorem.name, statement: theorem.statement, citation: theorem.citation,
            citation_id: theorem.citation_id, locator: theorem.locator, checked_by_us: theorem.checked_by_us,
            scope: theorem.scope, corollary: theorem.corollary, canonical_url: theoremCanonicalUrl(theorem.id),
            applied_to: [...theorem.applied_to]
              .sort((a, b) => compareText(a.space.id, b.space.id) || compareText(a.relation, b.relation))
              .map((application) => ({ space: application.space, relation: application.relation })),
          })),
          ...meta,
        }),
      );
    },
    async readTrustChecks(input: ReadTrustChecksInput = {}): Promise<ReadTrustChecksResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      const subject = args.subject === undefined ? null : requireSubject(args.subject);
      const check = args.check === undefined ? null : requireString(args.check, "check", 200);
      const limit = parseLimit(args.limit), offset = parseOffset(args.offset);
      const resolved = subject === null ? null : await requireSpaceRef(adapter, subject);
      const [meta, all] = await Promise.all([adapter.getMeta(), adapter.getTrustChecks()]);
      const recordStates: ReviewStateOut[] = [];
      if (resolved) {
        const rows = await adapter.getReviewStates(resolved.id);
        const states = new Map(rows.map((row) => [`${row.table}:${row.theory_id}`, row.review_state]));
        for (const theory of THEORY_IDS) {
          recordStates.push({ table: "ring", theory_id: theory, review_state: states.get(`ring:${theory}`) ?? "absent" });
        }
        for (const theory of STEENROD_THEORY_IDS) {
          recordStates.push({ table: "steenrod_module", theory_id: theory, review_state: states.get(`steenrod_module:${theory}`) ?? "absent" });
        }
      }
      const review = { statement: "No human review yet" as const, record_states: recordStates };
      if (all === null) {
        return enforceSize({
          status: "unknown_not_asserted" as const, canonical_url: TRUST_CANONICAL_URL,
          corpus_sha256: meta.corpus_sha256, schema_version: meta.schema_version,
          projection_version: meta.projection_version, loaded_at: meta.loaded_at, review,
          checks: [], checks_total: 0, checks_failed: 0, instances_passed: 0, instances_failed: 0,
          limit, offset, truncated: false, has_more: false,
        });
      }
      let checksFailed = 0, instancesPassed = 0, instancesFailed = 0;
      for (const item of all) {
        if (item.instances_failed > 0) checksFailed += 1;
        instancesPassed += item.instances_passed;
        instancesFailed += item.instances_failed;
      }
      const filtered = all.filter((item) => check === null || item.name === check).sort((a, b) => compareText(a.name, b.name));
      const status = filtered.length > 0 ? "recorded" as const : "unknown_not_asserted" as const;
      return withPagedRecords(
        (fetchLimit, fetchOffset) => Promise.resolve(filtered.slice(fetchOffset, fetchOffset + fetchLimit)),
        limit, offset,
        (records, pageMeta) => ({
          status, canonical_url: TRUST_CANONICAL_URL, corpus_sha256: meta.corpus_sha256,
          schema_version: meta.schema_version, projection_version: meta.projection_version, loaded_at: meta.loaded_at, review,
          checks: records.map((item): TrustCheckResult => ({
            name: item.name, group: item.group, description: item.description, scope: item.scope, limits: item.limits,
            instances_passed: item.instances_passed, instances_failed: item.instances_failed, instances_skipped: item.instances_skipped,
          })),
          checks_total: all.length, checks_failed: checksFailed, instances_passed: instancesPassed, instances_failed: instancesFailed,
          ...pageMeta,
        }),
      );
    },
    async listFamilies(input: ListFamiliesInput = {}): Promise<ListFamiliesResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      return withPagedRecords(
        (fetchLimit, fetchOffset) => adapter.listFamilies(fetchLimit, fetchOffset),
        parseLimit(args.limit), parseOffset(args.offset),
        (records, meta) => ({
          families: records.map((family) => ({
            id: family.id, label: family.label, count: family.count, canonical_url: familyCanonicalUrl(family.id),
          })),
          ...meta,
        }),
      );
    },
    async expandEvidence(input: ExpandEvidenceInput): Promise<ExpandEvidenceResult> {
      const args = (input ?? {}) as Record<string, unknown>;
      const subject = requireSubject(args.subject), scope = optionalEvidenceScope(args.scope);
      const theory = optionalTheory(args.theory_id), variant = optionalVariant(args.variant);
      const space = await requireSpaceRef(adapter, subject);
      const [data, meta] = await Promise.all([adapter.readEvidence(space.id), adapter.getMeta()]);
      const derivations: EvidenceDerivation[] = data.derivations
        .filter((entry) => (theory === null || entry.theory_id === theory) && (variant === null || entry.variant === variant))
        .map((entry) => ({ theory_id: entry.theory_id, variant: entry.variant, degree: entry.degree, derivation: entry.derivation }))
        .sort((a, b) => compareText(a.theory_id, b.theory_id) || compareText(a.variant, b.variant) || a.degree - b.degree);
      const unavailable: string[] = [];
      if (data.citations.length === 0) unavailable.push("citation");
      if (data.computations.length === 0) unavailable.push("computation");
      if (derivations.length === 0) unavailable.push("derivation");
      if (data.source_locators.length === 0) unavailable.push("source_locator");
      if (data.homotopy_evidence === null) unavailable.push("homotopy_evidence");
      return enforceSize({
        space, scope, theory_id: theory, variant, summary: data.summary, citations: data.citations,
        computations: data.computations, derivations, source_locators: data.source_locators,
        homotopy_evidence: data.homotopy_evidence,
        snapshot: {
          corpus_sha256: meta.corpus_sha256, schema_version: meta.schema_version,
          projection_version: meta.projection_version, loaded_at: meta.loaded_at, spaces: meta.spaces,
        },
        unavailable,
      });
    },
  };
}
