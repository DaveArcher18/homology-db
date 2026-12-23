import { corpusSha256, loadSpace, manifest, spaceIndex, type Space, type SteenrodRecord } from "../../corpus.ts";
import {
  COVERAGE_KINDS, SLOT_RULE, THEORY_IDS, normalizeName, spaceCanonicalUrl,
  type Aspect, type AtlasAdapter, type CharacteristicClassData, type CharacteristicTheoryId, type CorpusMeta,
  type Coverage, type CoverageFilter, type CoverageKind, type CoverageRecord, type EvidenceData, type FamilyRecord,
  type GroupRowData, type HomotopyData, type ReviewStateRow, type RingData, type RingGenerator, type SearchAdapterParams,
  type SpaceRecord, type SpaceRef, type SteenrodData, type SteenrodOp, type SteenrodSlotData, type SteenrodSourceData,
  type SteenrodTerm, type SteenrodTheoryId, type TheoryId, type TheoremApplication, type TheoremRecord,
  type TheoremRelation, type TrustCheckRecord, type Variant,
} from "../types.ts";
import { spaceRefOf } from "../validate.ts";
import { spaceDisplayName } from "../display.ts";
import { compareByNameId, matchesConditions, torsionOrder } from "./corpus-query.ts";
import { evidenceFor } from "./corpus-evidence.ts";
import { homotopyDataForRead } from "./corpus-homotopy.ts";
type Index = {
  records: Map<string, SpaceRecord>; ordered: SpaceRecord[]; aliases: Map<string, string[]>;
  names: Map<string, SpaceRef[]>; aliasIndex: Map<string, SpaceRef[]>; slugById: Map<string, string>;
};
let cachedIndex: Index | null = null;
let cachedApplications: Map<string, TheoremApplication[]> | null = null;
function textCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
function getIndex(): Index {
  if (cachedIndex) return cachedIndex;
  const records = new Map<string, SpaceRecord>(), ordered: SpaceRecord[] = [];
  const aliases = new Map<string, string[]>(), names = new Map<string, SpaceRef[]>();
  const aliasIndex = new Map<string, SpaceRef[]>(), slugById = new Map<string, string>();
  const push = (map: Map<string, SpaceRef[]>, key: string, ref: SpaceRef): void => {
    const list = map.get(key) ?? [];
    list.push(ref);
    map.set(key, list);
  };
  for (const summary of spaceIndex()) {
    const space = loadSpace(summary.slug);
    const record: SpaceRecord = {
      id: space.id, name: space.name, display_name: spaceDisplayName(space.name, space.name_tex ?? null),
      name_tex: space.name_tex ?? null, canonical_url: spaceCanonicalUrl(space.slug),
      kind: space.kind, summary: space.summary ?? null, family: space.family ?? null, family_label: space.family_label ?? null,
      topological_type: space.topological_type ?? null, dimension: space.dimension ?? null, tags: [...(space.tags ?? [])],
    };
    records.set(record.id, record);
    ordered.push(record);
    slugById.set(record.id, space.slug);
    aliases.set(record.id, [...(space.aliases ?? [])]);
    const ref = spaceRefOf(record), normalizedName = normalizeName(space.name);
    if (normalizedName) push(names, normalizedName, ref);
    for (const alias of space.aliases ?? []) {
      const normalizedAlias = normalizeName(alias);
      if (normalizedAlias) push(aliasIndex, normalizedAlias, ref);
    }
  }
  cachedIndex = { records, ordered, aliases, names, aliasIndex, slugById };
  return cachedIndex;
}
function rawSpace(id: string): Space | null {
  const slug = getIndex().slugById.get(id);
  return slug ? loadSpace(slug) : null;
}
function coverageRowsFor(space: Space): CoverageRecord[] {
  const raw = space.coverage as Record<string, unknown> | null | undefined;
  if (!raw) return [];
  const through = typeof raw.computed_through_degree === "number" ? raw.computed_through_degree : null;
  if (through === null) return [];
  const detail = typeof raw.detail === "string" ? raw.detail : null;
  let base: Coverage | null = null;
  if (raw.kind === "periodic" && typeof raw.period === "number" && raw.period > 0) {
    base = { kind: "periodic", through_degree: through, vanishes_above: null, period: raw.period, detail };
  } else if (typeof raw.upper_vanishing_starts_at === "number") {
    base = { kind: "vanishes_above", through_degree: through, vanishes_above: raw.upper_vanishing_starts_at, period: null, detail };
  } else if (typeof raw.kind === "string" && (COVERAGE_KINDS as readonly string[]).includes(raw.kind)) {
    base = {
      kind: raw.kind as CoverageKind, through_degree: through,
      vanishes_above: typeof raw.upper_vanishing_starts_at === "number" ? raw.upper_vanishing_starts_at : null,
      period: typeof raw.period === "number" ? raw.period : null, detail,
    };
  }
  if (!base) return [];
  const rows: CoverageRecord[] = [];
  for (const [theoryId, section] of Object.entries(space.theories)) {
    const theory = theoryId as TheoryId;
    rows.push({ ...base, theory_id: theory, variant: "homology", aspect: "groups" });
    rows.push({ ...base, theory_id: theory, variant: "cohomology", aspect: "groups" });
    if (section.ring) rows.push({ ...base, theory_id: theory, variant: "cohomology", aspect: "ring" });
  }
  for (const prime of Object.keys(space.steenrod ?? {})) {
    const theory = `HF_${prime}` as TheoryId;
    if ((THEORY_IDS as readonly string[]).includes(theory)) {
      rows.push({ ...base, theory_id: theory, variant: "cohomology", aspect: "steenrod_module" });
    }
  }
  return rows;
}
function labelMap(space: Space, theoryId: string): Map<string, string> {
  const map = new Map<string, string>();
  const section = (space.theories as Record<string, unknown>)[theoryId] as Record<string, unknown> | undefined;
  const cohomology = section?.cohomology as Record<string, unknown> | undefined;
  const degrees = Array.isArray(cohomology?.degrees) ? cohomology.degrees as Record<string, unknown>[] : [];
  for (const entry of degrees) {
    const classes = Array.isArray(entry.classes) ? entry.classes as string[] : [];
    classes.forEach((label, position) => map.set(`${Number(entry.degree)}:${position + 1}`, label));
  }
  return map;
}
function termsFromCoefficients(coefficients: unknown, degree: number, labels: Map<string, string>): SteenrodTerm[] {
  if (!Array.isArray(coefficients)) return [];
  const terms: SteenrodTerm[] = [];
  coefficients.forEach((raw, index) => {
    const coefficient = String(raw);
    if (["0", "-0", ""].includes(coefficient)) return;
    const position = index + 1;
    terms.push({ position, coefficient, label: labels.get(`${degree}:${position}`) ?? `#${position}` });
  });
  return terms;
}
function theoremApplications(): Map<string, TheoremApplication[]> {
  if (cachedApplications) return cachedApplications;
  const index = getIndex(), byTheorem = new Map<string, Map<string, TheoremApplication>>();
  const add = (theoremId: string, spaceId: string, relation: TheoremRelation): void => {
    if (!theoremId) return;
    const record = index.records.get(spaceId);
    if (!record) return;
    const entries = byTheorem.get(theoremId) ?? new Map<string, TheoremApplication>();
    entries.set(`${spaceId}|${relation}`, { space: spaceRefOf(record), relation });
    byTheorem.set(theoremId, entries);
  };
  for (const record of index.ordered) {
    const raw = rawSpace(record.id);
    if (!raw) continue;
    if (raw.catalogue_source === "derived:projective") add("projective-rule", record.id, "derived_rule");
    const route = (raw.homotopy?.route ?? {}) as Record<string, unknown>;
    if (typeof route.theorem_id === "string") add(route.theorem_id, record.id, "governing");
    if (Array.isArray(route.supporting_theorem_ids)) {
      for (const theoremId of route.supporting_theorem_ids) {
        if (typeof theoremId === "string") add(theoremId, record.id, "supporting");
      }
    }
  }
  cachedApplications = new Map();
  for (const [theoremId, entries] of byTheorem) {
    cachedApplications.set(theoremId, [...entries.values()].sort((a, b) =>
      textCompare(a.space.id, b.space.id) || textCompare(a.relation, b.relation)));
  }
  return cachedApplications;
}
export function createCorpusAdapter(): AtlasAdapter {
  return {
    async getSpace(id: string): Promise<SpaceRecord | null> { return getIndex().records.get(id) ?? null; },
    async findSpacesByNormalizedName(normalizedName: string): Promise<SpaceRef[]> {
      return [...(getIndex().names.get(normalizedName) ?? [])].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    },
    async findSpacesByNormalizedAlias(normalizedAlias: string): Promise<SpaceRef[]> {
      return [...(getIndex().aliasIndex.get(normalizedAlias) ?? [])].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    },
    async searchSpaces(params: SearchAdapterParams): Promise<SpaceRecord[]> {
      const index = getIndex(), needle = params.query === null ? null : params.query.toLowerCase();
      return index.ordered
        .filter((record) => {
          if (params.family !== null && record.family !== params.family) return false;
          if (params.tag !== null && !record.tags.includes(params.tag)) return false;
          if (needle === null) return true;
          return record.name.toLowerCase().includes(needle) || record.id.toLowerCase().includes(needle) ||
            (index.aliases.get(record.id) ?? []).some((alias) => alias.toLowerCase().includes(needle));
        })
        .sort(compareByNameId).slice(params.offset, params.offset + params.limit);
    },
    async querySpaces(conditions, limit: number, offset: number): Promise<SpaceRecord[]> {
      const index = getIndex(), rows: SpaceRecord[] = [];
      for (const record of index.ordered) {
        const raw = rawSpace(record.id);
        if (raw && matchesConditions(raw, conditions)) rows.push(record);
      }
      return rows.sort(compareByNameId).slice(offset, offset + limit);
    },
    async readGroups(spaceId: string, theoryId: TheoryId, variant: Variant, degrees: number[]): Promise<GroupRowData[]> {
      const space = rawSpace(spaceId);
      if (!space) return [];
      const section = (space.theories as Record<string, unknown>)[theoryId] as Record<string, unknown> | undefined;
      const block = section?.[variant] as Record<string, unknown> | undefined;
      const entries = Array.isArray(block?.degrees) ? block.degrees as Record<string, unknown>[] : [];
      const wanted = new Set(degrees);
      return entries.filter((entry) => wanted.has(Number(entry.degree)))
        .map((entry) => ({
          degree: Number(entry.degree), rank: Number(entry.rank ?? 0),
          torsion: Array.isArray(entry.torsion) ? entry.torsion.map(torsionOrder) : [],
        }))
        .sort((a, b) => a.degree - b.degree);
    },
    async getCoverage(spaceId: string, theoryId: TheoryId, variant: Variant, aspect: Aspect): Promise<Coverage | null> {
      const space = rawSpace(spaceId);
      if (!space) return null;
      const row = coverageRowsFor(space).find((entry) =>
        entry.theory_id === theoryId && entry.variant === variant && entry.aspect === aspect);
      if (!row) return null;
      return { kind: row.kind, through_degree: row.through_degree, vanishes_above: row.vanishes_above, period: row.period, detail: row.detail };
    },
    async listCoverage(spaceId: string, filter: CoverageFilter): Promise<CoverageRecord[]> {
      const space = rawSpace(spaceId);
      if (!space) return [];
      return coverageRowsFor(space)
        .filter((row) =>
          (filter.theory_id === null || row.theory_id === filter.theory_id) &&
          (filter.variant === null || row.variant === filter.variant) &&
          (filter.aspect === null || row.aspect === filter.aspect))
        .sort((a, b) => textCompare(a.theory_id, b.theory_id) || textCompare(a.variant, b.variant) || textCompare(a.aspect, b.aspect));
    },
    async readHomotopy(spaceId: string, componentIndex: number, degrees: number[]): Promise<HomotopyData> {
      const space = rawSpace(spaceId);
      if (!space) {
        return {
          record: null, pi1: null, degrees: [],
          coverage: { computed_degrees: [], theorem_degrees: [], not_computed_degrees: [] }, claims: [],
        };
      }
      return homotopyDataForRead(space, componentIndex, degrees);
    },
    async readRing(spaceId: string, theoryId: TheoryId): Promise<RingData | null> {
      const space = rawSpace(spaceId);
      const section = space ? (space.theories as Record<string, unknown>)[theoryId] as Record<string, unknown> | undefined : undefined;
      const ring = section?.ring as Record<string, unknown> | undefined;
      if (!section || !ring) return null;
      const labels = labelMap(space!, theoryId);
      const generators: RingGenerator[] = [...labels.entries()]
        .map(([key, label]) => {
          const [degreeText, positionText] = key.split(":");
          return { degree: Number(degreeText), position: Number(positionText), label };
        })
        .sort((a, b) => a.degree - b.degree || a.position - b.position);
      const products = Array.isArray(ring.products) ? ring.products as unknown[][] : [];
      const cohomology = section.cohomology as Record<string, unknown> | undefined, complete = cohomology?.complete === true;
      return {
        presentation: typeof ring.presentation === "string" ? ring.presentation : null, generators,
        relations: Array.isArray(ring.relations) ? ring.relations.map(String) : [],
        multiplication_complete: complete, omitted_products: complete ? "zero" : "unknown",
        products: products.map(([a_degree, a_position, b_degree, b_position, coefficients]) => ({
          a_degree: Number(a_degree), a_position: Number(a_position), b_degree: Number(b_degree), b_position: Number(b_position),
          coefficients: Array.isArray(coefficients) ? coefficients.map(String) : [],
        })),
      };
    },
    async readSteenrod(spaceId: string, theoryId: SteenrodTheoryId): Promise<SteenrodData | null> {
      const space = rawSpace(spaceId);
      if (!space) return null;
      const prime = theoryId.slice(3);
      const record = (space.steenrod as Record<string, SteenrodRecord> | undefined)?.[prime];
      if (!record) return null;
      const labels = labelMap(space, theoryId);
      const slots: SteenrodSlotData[] = (record.slots ?? []).map((slot) => {
        const op = slot.op as SteenrodOp;
        return {
          op, power: op === "beta" ? 0 : Number(slot.k ?? 0), source_degree: Number(slot.degree),
          target_degree: Number(slot.image_degree), status: slot.status === "zero_by_degree" ? "zero_by_degree" : "computed",
          reason: typeof slot.reason === "string" ? slot.reason : null,
        };
      });
      const sources: SteenrodSourceData[] = [];
      for (const operation of record.operations ?? []) {
        const [rawOp, rawPower, rawSource, rawPosition, rawTarget, coefficients] = operation;
        const op = rawOp as SteenrodOp, power = op === "beta" ? 0 : Number(rawPower ?? 0);
        const sourceDegree = Number(rawSource), terms = termsFromCoefficients(coefficients, Number(rawTarget), labels);
        sources.push({
          op, power, source_degree: sourceDegree, position: Number(rawPosition),
          label: labels.get(`${sourceDegree}:${Number(rawPosition)}`) ?? `#${rawPosition}`, image: { terms, zero: terms.length === 0 },
        });
      }
      return { slot_rule: SLOT_RULE, slots, sources };
    },
    async readCharacteristicClasses(spaceId: string, _theoryId: CharacteristicTheoryId): Promise<CharacteristicClassData[]> {
      const space = rawSpace(spaceId);
      if (!space) return [];
      const record = (space.steenrod as Record<string, SteenrodRecord> | undefined)?.["2"];
      if (!record) return [];
      const labels = labelMap(space, "HF_2"), rows: CharacteristicClassData[] = [];
      for (const kind of ["wu", "stiefel_whitney"] as const) {
        const entries = record[kind];
        if (!Array.isArray(entries)) continue;
        for (const entry of entries) {
          const degree = Number(entry.degree);
          rows.push({ kind, degree, terms: termsFromCoefficients(entry.coefficients, degree, labels) });
        }
      }
      return rows;
    },
    async listTheorems(params: { theoremId: string | null; limit: number; offset: number }): Promise<TheoremRecord[]> {
      const applications = theoremApplications();
      const theorems = (manifest().theorems ?? [])
        .filter((theorem) => params.theoremId === null || theorem.id === params.theoremId)
        .sort((a, b) => textCompare(a.id, b.id)).slice(params.offset, params.offset + params.limit);
      return theorems.map((theorem) => ({
        id: theorem.id, name: theorem.name, statement: theorem.statement,
        citation: typeof theorem.citation === "string" ? theorem.citation : null, citation_id: null,
        locator: typeof theorem.locator === "string" ? theorem.locator : null,
        checked_by_us: typeof theorem.checked_by_us === "boolean" ? theorem.checked_by_us : null,
        scope: typeof theorem.scope === "string" ? theorem.scope : null,
        corollary: typeof theorem.corollary === "string" ? theorem.corollary : null,
        applied_to: applications.get(theorem.id) ?? [],
      }));
    },
    async getTrustChecks(): Promise<TrustCheckRecord[] | null> { return null; },
    async getMeta(): Promise<CorpusMeta> {
      const spaceCount = manifest().counts.spaces;
      return {
        corpus_sha256: corpusSha256(), schema_version: manifest().schema_version ?? null, projection_version: null, loaded_at: null,
        spaces: typeof spaceCount === "number" ? spaceCount : getIndex().ordered.length,
      };
    },
    async getReviewStates(spaceId: string): Promise<ReviewStateRow[]> {
      const space = rawSpace(spaceId);
      if (!space) return [];
      const rows: ReviewStateRow[] = [];
      for (const [theoryId, section] of Object.entries(space.theories)) {
        if (section.ring) rows.push({ table: "ring", theory_id: theoryId as TheoryId, review_state: "imported_unreviewed" });
      }
      for (const prime of Object.keys(space.steenrod ?? {})) {
        rows.push({ table: "steenrod_module", theory_id: `HF_${prime}` as TheoryId, review_state: "imported_unreviewed" });
      }
      return rows;
    },
    async listFamilies(limit: number, offset: number): Promise<FamilyRecord[]> {
      return (manifest().families ?? []).slice(offset, offset + limit)
        .map((family) => ({ id: family.id, label: family.label, count: family.count }));
    },
    async readEvidence(spaceId: string): Promise<EvidenceData> {
      const space = rawSpace(spaceId);
      return space ? evidenceFor(space) : { summary: null, citations: [], computations: [], derivations: [], source_locators: [], homotopy_evidence: null };
    },
  };
}
export const corpusAdapter = createCorpusAdapter();
