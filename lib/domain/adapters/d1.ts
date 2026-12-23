/**
 * D1 adapter for the domain seam: parameterized SQL over the canonical tables
 * in `schema/v0.2.sql` and the derived projection in `schema/projection.sql`.
 * No Node modules and no corpus files; this runs inside a Worker.
 */
import { buildQuery } from "../../query.ts";
import { spaceDisplayName } from "../display.ts";
import {
  spaceCanonicalUrl, type Aspect, type AtlasAdapter, type CharacteristicClassData, type CharacteristicTheoryId,
  type CorpusMeta, type Coverage, type CoverageFilter, type CoverageKind, type CoverageRecord,
  type EvidenceCitation, type EvidenceComputation, type EvidenceData, type EvidenceDerivation, type FamilyRecord,
  type GroupRowData, type HomotopyClaim, type HomotopyData, type HomotopyDegreeData, type HomotopyGroup,
  type HomotopyPi1Result, type HomotopyRecordResult, type HomotopyStatus, type ReviewState, type ReviewStateRow,
  type RingData, type RingProduct, type SearchAdapterParams, type SourceLocator, type SpaceRecord, type SpaceRef,
  type SteenrodData, type SteenrodOp, type SteenrodSlotData, type SteenrodSourceData, type SteenrodTerm,
  type SteenrodTheoryId, type TheoryId, type TheoremApplication, type TheoremRecord, type TheoremRelation,
  type TrustCheckRecord, type Variant,
} from "../types.ts";
export type D1Result<T> = { results: T[]; meta?: { rows_read?: number } };
export interface D1BoundStatement { all<T = Record<string, unknown>>(): Promise<D1Result<T>>; }
export interface D1PreparedStatement { bind(...values: unknown[]): D1BoundStatement; }
export interface D1Database { prepare(sql: string): D1PreparedStatement }
export type D1AtlasAdapter = AtlasAdapter & { rowsRead(): number; resetRowsRead(): void };
type SpaceRow = { id: string; name: string; kind: "finite" | "infinite"; name_tex: string | null; slug: string; summary: string | null; family: string | null; family_label: string | null; topological_type: string | null; dimension: number | null; tags: string };
type RefRow = { id: string; name: string; name_tex: string | null; slug: string };
type CoverageRow = { theory_id: TheoryId; variant: Variant; aspect: Aspect; kind: CoverageKind; through_degree: number | null; vanishes_above: number | null; period: number | null; detail: string | null };
type GroupRow = { id: string; name: string; kind: HomotopyGroup["kind"]; free_rank: number | null; torsion: string | null; generators: string | null; relations: string | null; factors: string | null };
type GroupCols = { g_id: string | null; g_name: string | null; g_kind: HomotopyGroup["kind"] | null; g_free_rank: number | null; g_torsion: string | null; g_generators: string | null; g_relations: string | null; g_factors: string | null };
type DegreeRow = { degree: number; status: HomotopyStatus; free_rank: number | null; torsion: string | null; group_id: string | null; reason: string | null } & GroupCols;
type Pi1Row = { outcome: HomotopyPi1Result["outcome"]; abelianization_free_rank: number | null; abelianization_torsion: string | null; group_id: string | null } & GroupCols;
type SteenrodRow = { op: SteenrodOp; power: number; source_degree: number; target_degree: number; status: "computed" | "zero_by_degree"; reason: string | null };
type ActionRow = { op: SteenrodOp; power: number; source_degree: number; source_position: number; target_degree: number; terms: string };
const SPACE_SELECT = `
SELECT s.id, s.name, s.kind, m.name_tex, m.slug, m.summary, m.family, m.family_label, m.topological_type, m.dimension,
       COALESCE((SELECT json_group_array(tag) FROM (
         SELECT tag FROM space_tags t WHERE t.space_id = s.id ORDER BY t.position)), '[]') AS tags
FROM spaces s LEFT JOIN space_metadata m ON m.space_id = s.id`;
function stringList(raw: string | null): string[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  return Array.isArray(value) ? value.map(String) : [];
}
function numberList(raw: string | null): number[] {
  if (raw === null) return [];
  const value: unknown = JSON.parse(raw);
  return Array.isArray(value) ? value.map(Number) : [];
}
function toolVersions(raw: string | null): Record<string, string> {
  if (raw === null) return {};
  const value: unknown = JSON.parse(raw), result: Record<string, string> = {};
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) result[key] = String(item);
  }
  return result;
}
function parseJson(raw: string | null): unknown { return raw === null ? null : JSON.parse(raw); }
function groupFromRow(row: GroupRow): HomotopyGroup {
  const names = { id: row.id, name: row.name };
  if (row.kind === "presentation") return { kind: row.kind, ...names, generators: stringList(row.generators), relations: stringList(row.relations) };
  if (row.kind === "free_product") return { kind: row.kind, ...names, factors: stringList(row.factors) };
  return { kind: "abelian", ...names, free_rank: Number(row.free_rank ?? 0), torsion: numberList(row.torsion) };
}
function groupFromCols(row: GroupCols): HomotopyGroup | null {
  if (row.g_id === null) return null;
  return groupFromRow({
    id: row.g_id, name: row.g_name ?? "", kind: row.g_kind ?? "abelian", free_rank: row.g_free_rank,
    torsion: row.g_torsion, generators: row.g_generators, relations: row.g_relations, factors: row.g_factors,
  });
}
function mapSpace(row: SpaceRow): SpaceRecord {
  return {
    id: row.id, name: row.name, display_name: spaceDisplayName(row.name, row.name_tex), name_tex: row.name_tex,
    canonical_url: spaceCanonicalUrl(row.slug), kind: row.kind,
    summary: row.summary, family: row.family, family_label: row.family_label, topological_type: row.topological_type,
    dimension: row.dimension, tags: JSON.parse(row.tags) as string[],
  };
}
const mapRef = (row: RefRow): SpaceRef => ({
  id: row.id, name: row.name, display_name: spaceDisplayName(row.name, row.name_tex), name_tex: row.name_tex,
  canonical_url: spaceCanonicalUrl(row.slug),
});
function termsFromJson(raw: string, degree: number, labels: Map<string, string>): SteenrodTerm[] {
  return (JSON.parse(raw) as [number, string][]).map(([rawPosition, rawCoefficient]) => {
    const position = Number(rawPosition);
    return { position, label: labels.get(`${degree}:${position}`) ?? `#${position}`, coefficient: String(rawCoefficient) };
  });
}
export function createD1Adapter(db: D1Database): D1AtlasAdapter {
  let rowsRead = 0;
  async function all<T>(sql: string, params: unknown[] = []): Promise<T[]> {
    const result = await db.prepare(sql).bind(...params).all<T>();
    rowsRead += result.meta?.rows_read ?? 0;
    return result.results;
  }
  async function labelMap(spaceId: string, theoryId: string): Promise<Map<string, string>> {
    const rows = await all<{ degree: number; position: number; label: string }>(
      `SELECT degree, position, label FROM cohomology_generators WHERE space_id = ? AND theory_id = ? ORDER BY degree, position`,
      [spaceId, theoryId]);
    return new Map(rows.map((row) => [`${row.degree}:${row.position}`, row.label]));
  }
  return {
    async getSpace(id) {
      const rows = await all<SpaceRow>(`${SPACE_SELECT} WHERE s.id = ?`, [id]);
      return rows.length === 0 ? null : mapSpace(rows[0]);
    },
    async findSpacesByNormalizedName(normalizedName) {
      const rows = await all<RefRow>(
        `SELECT s.id, s.name, m.name_tex, m.slug FROM spaces s JOIN space_metadata m ON m.space_id = s.id WHERE m.normalized_name = ? ORDER BY s.id`, [normalizedName]);
      return rows.map(mapRef);
    },
    async findSpacesByNormalizedAlias(normalizedAlias) {
      const rows = await all<RefRow>(
        `SELECT s.id, s.name, m.name_tex, m.slug FROM space_aliases a JOIN spaces s ON s.id = a.space_id JOIN space_metadata m ON m.space_id = s.id WHERE a.normalized_alias = ? ORDER BY s.id`, [normalizedAlias]);
      return rows.map(mapRef);
    },
    async searchSpaces(params: SearchAdapterParams) {
      const clauses: string[] = [], values: unknown[] = [];
      if (params.family !== null) { clauses.push("m.family = ?"); values.push(params.family); }
      if (params.tag !== null) {
        clauses.push("EXISTS (SELECT 1 FROM space_tags tag WHERE tag.space_id = s.id AND tag.tag = ?)"); values.push(params.tag);
      }
      if (params.query !== null) {
        clauses.push("(instr(lower(s.name), ?) > 0 OR instr(lower(s.id), ?) > 0 OR EXISTS (SELECT 1 FROM space_aliases a WHERE a.space_id = s.id AND instr(lower(a.alias), ?) > 0))");
        const needle = params.query.toLowerCase(); values.push(needle, needle, needle);
      }
      const where = clauses.length === 0 ? "" : `WHERE ${clauses.join(" AND ")}`;
      values.push(params.limit, params.offset);
      const rows = await all<SpaceRow>(
        `${SPACE_SELECT} ${where} ORDER BY s.name COLLATE NOCASE, s.id LIMIT ? OFFSET ?`, values);
      return rows.map(mapSpace);
    },
    async querySpaces(conditions, limit, offset) {
      const { sql, params } = buildQuery(conditions, limit, offset);
      const page = await all<{ id: string }>(sql, params);
      if (page.length === 0) return [];
      const rows = await all<SpaceRow>(
        `${SPACE_SELECT} WHERE s.id IN (SELECT value FROM json_each(?))`, [JSON.stringify(page.map((row) => row.id))]);
      const byId = new Map(rows.map((row) => [row.id, mapSpace(row)]));
      return page.map((row) => byId.get(row.id)).filter((row): row is SpaceRecord => row !== undefined);
    },
    async readGroups(spaceId, theoryId, variant, degrees): Promise<GroupRowData[]> {
      const rows = await all<{ degree: number; rank: number; torsion: string }>(
        `SELECT g.degree, g.rank, COALESCE((SELECT json_group_array(order_value) FROM (SELECT order_value FROM group_torsion t WHERE t.space_id = g.space_id AND t.theory_id = g.theory_id AND t.variant = g.variant AND t.degree = g.degree ORDER BY t.position)), '[]') AS torsion FROM groups g WHERE g.space_id = ? AND g.theory_id = ? AND g.variant = ? AND g.degree IN (SELECT value FROM json_each(?)) ORDER BY g.degree`,
        [spaceId, theoryId, variant, JSON.stringify(degrees)]);
      return rows.map((row) => ({
        degree: Number(row.degree), rank: Number(row.rank), torsion: (JSON.parse(row.torsion) as number[]).map(Number),
      }));
    },
    async getCoverage(spaceId, theoryId, variant, aspect): Promise<Coverage | null> {
      const rows = await all<{ kind: CoverageKind; through_degree: number | null; vanishes_above: number | null; period: number | null; detail: string | null }>(
        `SELECT kind, through_degree, vanishes_above, period, detail FROM coverage WHERE space_id = ? AND theory_id = ? AND variant = ? AND aspect = ?`,
        [spaceId, theoryId, variant, aspect]);
      if (rows.length === 0) return null;
      const row = rows[0];
      return { kind: row.kind, through_degree: row.through_degree, vanishes_above: row.vanishes_above, period: row.period, detail: row.detail };
    },
    async listCoverage(spaceId, filter) {
      const clauses = ["space_id = ?"], values: unknown[] = [spaceId];
      if (filter.theory_id !== null) { clauses.push("theory_id = ?"); values.push(filter.theory_id); }
      if (filter.variant !== null) { clauses.push("variant = ?"); values.push(filter.variant); }
      if (filter.aspect !== null) { clauses.push("aspect = ?"); values.push(filter.aspect); }
      const rows = await all<CoverageRow>(
        `SELECT theory_id, variant, aspect, kind, through_degree, vanishes_above, period, detail FROM coverage WHERE ${clauses.join(" AND ")} ORDER BY theory_id, variant, aspect`, values);
      return rows.map((row) => ({ ...row }));
    },
    async readHomotopy(spaceId, componentIndex, degrees): Promise<HomotopyData> {
      const recordRows = await all<HomotopyRecordResult>(
        `SELECT degree_min, degree_max, route_kind, route_name, theorem_id FROM homotopy_records WHERE space_id = ?`, [spaceId]);
      const groupCols = `g.id AS g_id, g.name AS g_name, g.kind AS g_kind, g.free_rank AS g_free_rank, g.torsion AS g_torsion, g.generators AS g_generators, g.relations AS g_relations, g.factors AS g_factors`;
      const degreeRows = await all<DegreeRow>(
        `SELECT d.degree, d.status, d.free_rank, d.torsion, d.group_id, d.reason, ${groupCols} FROM homotopy_degrees d LEFT JOIN homotopy_groups g ON g.id = d.group_id WHERE d.space_id = ? AND d.component_index = ?`, [spaceId, componentIndex]);
      const pi1Rows = await all<Pi1Row>(
        `SELECT p.outcome, p.abelianization_free_rank, p.abelianization_torsion, p.group_id, ${groupCols} FROM homotopy_pi1 p LEFT JOIN homotopy_groups g ON g.id = p.group_id WHERE p.space_id = ? AND p.component_index = ?`, [spaceId, componentIndex]);
      const claimRows = await all<HomotopyClaim>(
        `SELECT theorem_id, claim, from_degree, to_degree FROM homotopy_claims WHERE space_id = ? AND component_index = ?`, [spaceId, componentIndex]);
      const computed = new Set<number>(), theorem = new Set<number>(), notComputed = new Set<number>();
      const requested = new Set(degrees), mapped: HomotopyDegreeData[] = [];
      for (const row of degreeRows) {
        const degree = Number(row.degree);
        if (row.status === "computed") computed.add(degree);
        else if (row.status === "known_by_theorem" || row.status === "vanishing_by_theorem" || row.status === "not_finitely_generated") theorem.add(degree);
        else notComputed.add(degree);
        if (!requested.has(degree)) continue;
        let group: HomotopyGroup | null = null;
        if (row.status === "computed" || row.status === "known_by_theorem" || row.status === "vanishing_by_theorem") {
          group = row.group_id !== null ? groupFromCols(row)
            : { kind: "abelian", free_rank: Number(row.free_rank ?? 0), torsion: numberList(row.torsion) };
        }
        mapped.push({ degree, status: row.status, group, reason: row.reason });
      }
      mapped.sort((a, b) => a.degree - b.degree);
      const sorted = (values: Set<number>): number[] => [...values].sort((a, b) => a - b);
      const pi1Row = pi1Rows[0];
      const pi1: HomotopyPi1Result | null = !pi1Row ? null : {
        outcome: pi1Row.outcome,
        abelianization: pi1Row.abelianization_free_rank === null && pi1Row.abelianization_torsion === null ? null : {
          free_rank: Number(pi1Row.abelianization_free_rank ?? 0), torsion: numberList(pi1Row.abelianization_torsion),
        },
        group: pi1Row.group_id !== null ? groupFromCols(pi1Row) : null, group_id: pi1Row.group_id,
      };
      return {
        record: recordRows.length === 0 ? null : {
          degree_min: Number(recordRows[0].degree_min), degree_max: Number(recordRows[0].degree_max),
          route_kind: recordRows[0].route_kind, route_name: recordRows[0].route_name, theorem_id: recordRows[0].theorem_id,
        },
        pi1, degrees: mapped,
        coverage: { computed_degrees: sorted(computed), theorem_degrees: sorted(theorem), not_computed_degrees: sorted(notComputed) },
        claims: claimRows.map((claim) => ({
          theorem_id: claim.theorem_id, claim: claim.claim, from_degree: Number(claim.from_degree),
          to_degree: claim.to_degree === null ? null : Number(claim.to_degree),
        })),
      };
    },
    async readRing(spaceId, theoryId) {
      const ringRows = await all<{ algebra: string; multiplication_complete: number }>(
        `SELECT algebra, multiplication_complete FROM rings WHERE space_id = ? AND theory_id = ?`, [spaceId, theoryId]);
      if (ringRows.length === 0) return null;
      const algebra = JSON.parse(ringRows[0].algebra) as Record<string, unknown>;
      const generators = await all<{ degree: number; position: number; label: string }>(
        `SELECT degree, position, label FROM cohomology_generators WHERE space_id = ? AND theory_id = ? ORDER BY degree, position`, [spaceId, theoryId]);
      const rawProducts = Array.isArray(algebra.products) ? algebra.products as unknown[][] : [];
      const complete = Number(ringRows[0].multiplication_complete) === 1;
      return {
        presentation: typeof algebra.presentation === "string" ? algebra.presentation : null,
        generators: generators.map((row) => ({ degree: Number(row.degree), position: Number(row.position), label: row.label })),
        relations: Array.isArray(algebra.relations) ? algebra.relations.map(String) : [],
        multiplication_complete: complete, omitted_products: complete ? "zero" : "unknown",
        products: rawProducts.map((product): Omit<RingProduct, "target_degree"> => ({
          a_degree: Number(product[0]), a_position: Number(product[1]), b_degree: Number(product[2]), b_position: Number(product[3]),
          coefficients: Array.isArray(product[4]) ? (product[4] as unknown[]).map(String) : [],
        })),
      };
    },
    async readSteenrod(spaceId, theoryId) {
      const modules = await all<{ slot_rule: string }>(
        `SELECT slot_rule FROM steenrod_modules WHERE space_id = ? AND theory_id = ?`, [spaceId, theoryId]);
      if (modules.length === 0) return null;
      // Slot/action order follows corpus JSON order; canonical tables have no position column.
      const slotRows = await all<SteenrodRow>(
        `SELECT op, power, source_degree, target_degree, status, reason FROM steenrod_slots WHERE space_id = ? AND theory_id = ? ORDER BY rowid`, [spaceId, theoryId]);
      const actionRows = await all<ActionRow>(
        `SELECT op, power, source_degree, source_position, target_degree, terms FROM steenrod_actions WHERE space_id = ? AND theory_id = ? ORDER BY rowid`, [spaceId, theoryId]);
      const labels = actionRows.length === 0 ? new Map<string, string>() : await labelMap(spaceId, theoryId);
      const slots: SteenrodSlotData[] = slotRows.map((row) => ({
        op: row.op, power: row.op === "beta" ? 0 : Number(row.power),
        source_degree: Number(row.source_degree), target_degree: Number(row.target_degree),
        status: row.status === "zero_by_degree" ? "zero_by_degree" : "computed", reason: row.reason ?? null,
      }));
      const sources: SteenrodSourceData[] = actionRows.map((row) => {
        const position = Number(row.source_position), sourceDegree = Number(row.source_degree);
        const terms = termsFromJson(row.terms, Number(row.target_degree), labels);
        return {
          op: row.op, power: row.op === "beta" ? 0 : Number(row.power), source_degree: sourceDegree, position,
          label: labels.get(`${sourceDegree}:${position}`) ?? `#${position}`, image: { terms, zero: terms.length === 0 },
        };
      });
      return { slot_rule: modules[0].slot_rule, slots, sources };
    },
    async readCharacteristicClasses(spaceId, _theoryId): Promise<CharacteristicClassData[]> {
      const rows = await all<{ kind: "wu" | "stiefel_whitney"; degree: number; terms: string }>(
        `SELECT kind, degree, terms FROM characteristic_classes WHERE space_id = ? AND theory_id = 'HF_2' ORDER BY rowid`, [spaceId]);
      if (rows.length === 0) return [];
      const labels = await labelMap(spaceId, "HF_2");
      return rows.map((row) => ({
        kind: row.kind, degree: Number(row.degree), terms: termsFromJson(row.terms, Number(row.degree), labels),
      }));
    },
    async listTheorems(params): Promise<TheoremRecord[]> {
      const where = params.theoremId === null ? "" : "WHERE th.id = ?";
      const values: unknown[] = params.theoremId === null ? [] : [params.theoremId];
      values.push(params.limit, params.offset);
      const rows = await all<{
        id: string; name: string; statement: string; citation: string | null; citation_id: string | null;
        locator: string | null; checked_by_us: number | null; scope: string | null; corollary: string | null;
      }>(
        `SELECT th.id, th.name, th.statement, th.citation, th.citation_id, th.locator, tm.checked_by_us, tm.scope, tm.corollary FROM theorems th LEFT JOIN theorem_metadata tm ON tm.theorem_id = th.id ${where} ORDER BY th.id LIMIT ? OFFSET ?`, values);
      if (rows.length === 0) return [];
      const applicationRows = await all<{
        theorem_id: string; relation: TheoremRelation; id: string; name: string; name_tex: string | null; slug: string;
      }>(
        `SELECT a.theorem_id, a.relation, s.id, s.name, m.name_tex, m.slug FROM theorem_applications a JOIN spaces s ON s.id = a.space_id LEFT JOIN space_metadata m ON m.space_id = s.id WHERE a.theorem_id IN (SELECT value FROM json_each(?)) ORDER BY a.theorem_id, s.id, a.relation`,
        [JSON.stringify(rows.map((row) => row.id))]);
      const applications = new Map<string, TheoremApplication[]>();
      for (const row of applicationRows) {
        const list = applications.get(row.theorem_id) ?? [];
        list.push({ space: mapRef(row), relation: row.relation });
        applications.set(row.theorem_id, list);
      }
      return rows.map((row) => ({
        id: row.id, name: row.name, statement: row.statement, citation: row.citation,
        citation_id: row.citation_id, locator: row.locator,
        checked_by_us: row.checked_by_us === null ? null : row.checked_by_us === 1,
        scope: row.scope, corollary: row.corollary, applied_to: applications.get(row.id) ?? [],
      }));
    },
    async getTrustChecks(): Promise<TrustCheckRecord[] | null> {
      const present = await all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'trust_checks'");
      if (present.length === 0) return null;
      const rows = await all<{
        check_name: string; group_name: string; description: string; scope_note: string;
        limits_note: string; instances_passed: number; instances_failed: number; instances_skipped: number;
      }>(
        `SELECT check_name, group_name, description, scope_note, limits_note, instances_passed, instances_failed, instances_skipped FROM trust_checks ORDER BY check_name`);
      if (rows.length === 0) return null;
      return rows.map((row) => ({
        name: row.check_name, group: row.group_name, description: row.description, scope: row.scope_note, limits: row.limits_note,
        instances_passed: Number(row.instances_passed), instances_failed: Number(row.instances_failed), instances_skipped: Number(row.instances_skipped),
      }));
    },
    async getMeta(): Promise<CorpusMeta> {
      const rows = await all<{ key: string; value: string }>("SELECT key, value FROM meta");
      const values = new Map(rows.map((row) => [row.key, row.value]));
      const spacesRaw = values.get("spaces"), spaces = spacesRaw === undefined ? null : Number(spacesRaw);
      return {
        corpus_sha256: values.get("corpus_sha256") ?? null, schema_version: values.get("schema_version") ?? null,
        projection_version: values.get("projection_version") ?? null, loaded_at: values.get("loaded_at") ?? null,
        spaces: spaces !== null && Number.isFinite(spaces) ? spaces : null,
      };
    },
    async getReviewStates(spaceId): Promise<ReviewStateRow[]> {
      type State = Exclude<ReviewState, "absent">;
      const rings = await all<{ theory_id: TheoryId; review_state: State }>(
        "SELECT theory_id, review_state FROM rings WHERE space_id = ? ORDER BY theory_id", [spaceId]);
      const modules = await all<{ theory_id: TheoryId; review_state: State }>(
        `SELECT theory_id, review_state FROM steenrod_modules WHERE space_id = ? ORDER BY CAST(substr(theory_id, 4) AS INTEGER)`, [spaceId]);
      return [
        ...rings.map((row) => ({ table: "ring" as const, theory_id: row.theory_id, review_state: row.review_state })),
        ...modules.map((row) => ({ table: "steenrod_module" as const, theory_id: row.theory_id, review_state: row.review_state })),
      ];
    },
    async listFamilies(limit, offset) {
      const rows = await all<{ id: string; label: string; space_count: number }>(
        "SELECT id, label, space_count FROM families ORDER BY position LIMIT ? OFFSET ?", [limit, offset]);
      return rows.map((row) => ({ id: row.id, label: row.label, count: Number(row.space_count) }));
    },
    async readEvidence(spaceId): Promise<EvidenceData> {
      const summaryRows = await all<{ summary: string | null }>("SELECT summary FROM space_metadata WHERE space_id = ?", [spaceId]);
      const summary = summaryRows.length === 0 ? null : summaryRows[0].summary;
      const citationRows = await all<{
        id: string; title: string; authors: string | null; year: number | null;
        url: string | null; source_kind: string | null; role: string | null; locator: string | null;
      }>(
        `SELECT c.id, c.title, c.authors, c.year, c.url, c.source_kind, sc.role, sc.locator FROM space_citations sc JOIN citations c ON c.id = sc.citation_id WHERE sc.space_id = ? ORDER BY sc.rowid`, [spaceId]);
      const citations: EvidenceCitation[] = citationRows.map((row) => ({
        id: String(row.id), title: String(row.title), authors: stringList(row.authors), year: row.year === null ? null : Number(row.year),
        url: row.url, source_kind: row.source_kind, role: row.role, locator: row.locator,
      }));
      const computationRows = await all<{
        id: string; algorithm_id: string | null; software: string | null; software_version: string | null;
        citation_id: string | null; detail: string | null; provenance_id: string | null; input_sha256: string | null;
        git_commit: string | null; git_dirty: number | null; run_date: string | null; tool_versions: string | null;
      }>(
        `SELECT c.id, c.algorithm_id, c.software, c.software_version, c.citation_id, c.detail, p.computation_id AS provenance_id, p.input_sha256, p.git_commit, p.git_dirty, p.run_date, p.tool_versions FROM computations c LEFT JOIN computation_provenance p ON p.computation_id = c.id WHERE c.space_id = ? ORDER BY c.id`, [spaceId]);
      const computations: EvidenceComputation[] = computationRows.map((row) => ({
        id: row.id, algorithm_id: row.algorithm_id, software: row.software, software_version: row.software_version,
        citation_id: row.citation_id, detail: row.detail,
        provenance: row.provenance_id === null ? null : {
          input_sha256: row.input_sha256, git_commit: row.git_commit,
          git_dirty: row.git_dirty === null ? null : row.git_dirty === 1,
          run_date: row.run_date, tool_versions: toolVersions(row.tool_versions),
        },
      }));
      const derivationRows = await all<{ theory_id: TheoryId; variant: Variant; degree: number; derivation: string }>(
        `SELECT theory_id, variant, degree, derivation FROM group_derivations WHERE space_id = ? ORDER BY theory_id, variant, degree`, [spaceId]);
      const derivations: EvidenceDerivation[] = derivationRows.map((row) => ({
        theory_id: row.theory_id, variant: row.variant, degree: Number(row.degree), derivation: row.derivation,
      }));
      const locatorRows = await all<SourceLocator>(
        `SELECT citation_id AS kind, locator AS value FROM space_citations WHERE space_id = ? AND locator IS NOT NULL AND locator <> ''`, [spaceId]);
      const source_locators = locatorRows.map((row) => ({ kind: row.kind, value: row.value }))
        .sort((a, b) => (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0) || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0));
      const evidenceRows = await all<{ provenance: string | null; source: string | null; route: string | null }>(
        "SELECT provenance, source, route FROM homotopy_evidence WHERE space_id = ?", [spaceId]);
      const modelRows = await all<{ r: number; q: number; facets_sha256: string }>(
        "SELECT r, q, facets_sha256 FROM homotopy_models WHERE space_id = ?", [spaceId]);
      const homotopy_evidence = evidenceRows.length === 0 ? null : {
        provenance: parseJson(evidenceRows[0].provenance), source: parseJson(evidenceRows[0].source), route: parseJson(evidenceRows[0].route),
        model: modelRows.length === 0 ? null : {
          r: Number(modelRows[0].r), q: Number(modelRows[0].q), facets_sha256: String(modelRows[0].facets_sha256),
        },
      };
      return { summary, citations, computations, derivations, source_locators, homotopy_evidence };
    },
    rowsRead: (): number => rowsRead,
    resetRowsRead: (): void => { rowsRead = 0; },
  };
}
