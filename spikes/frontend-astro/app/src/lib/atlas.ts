import fixtureJson from "../data/atlas-fixture.json";

export type GroupEncoding = "integral" | "field_dimension";

export type GroupValue = {
  encoding: GroupEncoding;
  plain: string;
  freeRank: number | null;
  dimension: number | null;
  torsionOrders: number[];
  knowledgeState: string;
};

export type HomologyRow = GroupValue & {
  assertionId: string;
  coefficient: string;
  degree: number;
  reduced: boolean;
  conventionState: string;
  valueScope: string;
  evidenceIds: string[];
  computationIds: string[];
};

export type CohomologyGroup = GroupValue & {
  degree: number;
};

export type CohomologyRing = {
  recordId: string;
  coefficient: string;
  convention: string;
  knowledgeState: string;
  presentationPlain: string;
  presentationTex: string;
  groups: CohomologyGroup[];
  coverageKind: string;
  coverageThroughDegree: number;
  upperVanishingStartsAt: number | null;
  reviewState: string;
  provenanceKind: string;
  derivation: string;
  engine: string | null;
  engineVersion: string | null;
  provenance: Record<string, unknown>;
  sources: Array<Record<string, unknown>>;
  multiplicationComplete: boolean;
  omittedProducts: string;
};

export type Model = {
  id: string;
  name: string;
  kind: string;
  construction: string;
  chainSha256: string;
};

export type Evidence = {
  id: string;
  algorithmId: string;
  reliability: string;
  releaseStatus: string;
  computationSketch: string;
  modelId: string;
  reviewState: string;
};

export type CompletenessRegion = {
  kind: string;
  computedThroughDegree: number;
  upperVanishingStartsAt: number | null;
  detail: string;
};

export type Reliability = {
  algorithmCount: number;
  algorithms: string[];
  crossCheckState: "no_computation_record" | "single_system" | "multiple_systems";
  reviewStates: string[];
  hasTheoremCheck: boolean;
  hasCertificate: boolean;
};

export type Space = {
  id: string;
  label: string;
  tex: string;
  summary: string;
  kind: string;
  family: string;
  tags: string[];
  dimension: number | null;
  infiniteFiniteType: boolean | string;
  primaryAtlasEligible: boolean;
  classicalCore: boolean;
  properties: Array<{ key: string; label: string; value: unknown }>;
  homology: HomologyRow[];
  cohomology: CohomologyRing[];
  completeness: CompletenessRegion | null;
  models: Model[];
  evidence: Evidence[];
  dataQualityState: string;
  reliability: Reliability;
};

type RawGroup = {
  dimension?: number;
  free_rank?: number;
  torsion_orders?: number[];
  plain?: string;
};

type RawHomology = {
  assertion_id: string;
  coefficient_ring: string;
  degree: number;
  reduced: boolean;
  convention_state: string;
  value_scope: string;
  knowledge_state: string;
  evidence_ids?: string[];
  computation_ids?: string[];
  group: RawGroup;
};

type RawCohomology = {
  record_id: string;
  coefficient: string;
  convention: string;
  knowledge_state: string;
  groups: Array<RawGroup & { degree: number }>;
  presentation?: { plain?: string; tex?: string };
  coverage?: {
    kind?: string;
    through_degree?: number;
    upper_vanishing_starts_at?: number;
  };
  provenance?: Record<string, unknown> & { review_state?: string };
  sources?: Array<Record<string, unknown>>;
  algebra?: {
    multiplication?: { complete?: boolean; omitted_products?: string };
  };
};

type RawSpace = {
  id: string;
  name?: { plain?: string; tex?: string };
  summary?: string;
  kind?: string;
  taxonomy?: { family?: string; tags?: string[] };
  properties?: Array<{ key: string; label: string; value: unknown }>;
  infinite_finite_type?: boolean | string;
  primary_atlas_eligible?: boolean;
  classical_core?: boolean;
  homology?: RawHomology[];
  cohomology?: RawCohomology[];
  homology_coverage?: {
    kind?: string;
    computed_through_degree?: number;
    upper_vanishing_starts_at?: number;
    detail?: string;
  };
  models?: Array<{
    id: string;
    name?: string;
    kind?: string;
    construction?: string;
    chain_sha256?: string;
  }>;
  evidence?: Array<{
    id: string;
    algorithm_id?: string;
    reliability?: string;
    release_status?: string;
    computation_sketch?: string;
    model_id?: string;
  }>;
  data_quality?: { state?: string };
};

type RawFixture = {
  snapshot?: Record<string, unknown>;
  conceptual_spaces: RawSpace[];
};

const fixture = fixtureJson as unknown as RawFixture;

function groupValue(group: RawGroup, knowledgeState: string): GroupValue {
  const isField = typeof group.dimension === "number";
  return {
    encoding: isField ? "field_dimension" : "integral",
    plain: group.plain ?? "",
    freeRank: isField ? null : typeof group.free_rank === "number" ? group.free_rank : null,
    dimension: isField ? (group.dimension ?? 0) : null,
    torsionOrders: group.torsion_orders ?? [],
    knowledgeState,
  };
}

function buildSpace(raw: RawSpace): Space {
  const homology: HomologyRow[] = (raw.homology ?? []).map((row) => ({
    ...groupValue(row.group, row.knowledge_state),
    assertionId: row.assertion_id,
    coefficient: row.coefficient_ring,
    degree: row.degree,
    reduced: row.reduced,
    conventionState: row.convention_state,
    valueScope: row.value_scope,
    evidenceIds: row.evidence_ids ?? [],
    computationIds: row.computation_ids ?? [],
  }));

  const cohomology: CohomologyRing[] = (raw.cohomology ?? []).map((ring) => ({
    recordId: ring.record_id,
    coefficient: ring.coefficient,
    convention: ring.convention,
    knowledgeState: ring.knowledge_state,
    presentationPlain: ring.presentation?.plain ?? "",
    presentationTex: ring.presentation?.tex ?? "",
    groups: ring.groups.map((group) => ({
      ...groupValue(group, ring.knowledge_state),
      degree: group.degree,
    })),
    coverageKind: ring.coverage?.kind ?? "unknown",
    coverageThroughDegree: ring.coverage?.through_degree ?? 0,
    upperVanishingStartsAt: ring.coverage?.upper_vanishing_starts_at ?? null,
    reviewState: ring.provenance?.review_state ?? "not_recorded",
    provenanceKind: typeof ring.provenance?.kind === "string" ? ring.provenance.kind : "not_recorded",
    derivation: typeof ring.provenance?.derivation === "string" ? ring.provenance.derivation : "",
    engine: typeof ring.provenance?.engine === "string" ? ring.provenance.engine : null,
    engineVersion: typeof ring.provenance?.engine_version === "string" ? ring.provenance.engine_version : null,
    provenance: (ring.provenance ?? {}) as Record<string, unknown>,
    sources: ring.sources ?? [],
    multiplicationComplete: ring.algebra?.multiplication?.complete ?? false,
    omittedProducts: ring.algebra?.multiplication?.omitted_products ?? "not_recorded",
  }));

  const evidence: Evidence[] = (raw.evidence ?? []).map((row) => ({
    id: row.id,
    algorithmId: row.algorithm_id ?? "",
    reliability: row.reliability ?? "",
    releaseStatus: row.release_status ?? "",
    computationSketch: row.computation_sketch ?? "",
    modelId: row.model_id ?? "",
    reviewState: "not_recorded",
  }));

  const algorithms = [...new Set(evidence.map((item) => item.algorithmId).filter(Boolean))].sort();
  const crossCheckState: Reliability["crossCheckState"] =
    algorithms.length === 0 ? "no_computation_record" : algorithms.length === 1 ? "single_system" : "multiple_systems";

  return {
    id: raw.id,
    label: raw.name?.plain ?? raw.id,
    tex: raw.name?.tex ?? "",
    summary: raw.summary ?? "",
    kind: raw.kind ?? "unknown",
    family: raw.taxonomy?.family ?? "unknown",
    tags: raw.taxonomy?.tags ?? [],
    dimension: numberProperty(raw.properties, "dimension"),
    infiniteFiniteType: raw.infinite_finite_type ?? "unknown",
    primaryAtlasEligible: raw.primary_atlas_eligible ?? false,
    classicalCore: raw.classical_core ?? false,
    properties: raw.properties ?? [],
    homology,
    cohomology,
    completeness: raw.homology_coverage
      ? {
          kind: raw.homology_coverage.kind ?? "unknown",
          computedThroughDegree: raw.homology_coverage.computed_through_degree ?? 0,
          upperVanishingStartsAt: raw.homology_coverage.upper_vanishing_starts_at ?? null,
          detail: raw.homology_coverage.detail ?? "",
        }
      : null,
    models: (raw.models ?? []).map((model) => ({
      id: model.id,
      name: model.name ?? model.id,
      kind: model.kind ?? "",
      construction: model.construction ?? "",
      chainSha256: model.chain_sha256 ?? "",
    })),
    evidence,
    dataQualityState: raw.data_quality?.state ?? "not_recorded",
    reliability: {
      algorithmCount: algorithms.length,
      algorithms,
      crossCheckState,
      reviewStates: [...new Set(cohomology.map((ring) => ring.reviewState))].sort(),
      hasTheoremCheck: false,
      hasCertificate: false,
    },
  };
}

function numberProperty(
  properties: Array<{ key: string; value: unknown }> | undefined,
  key: string,
): number | null {
  const value = properties?.find((item) => item.key === key)?.value;
  return typeof value === "number" ? value : null;
}

export const spaces: Space[] = fixture.conceptual_spaces.map(buildSpace).sort((a, b) => a.id.localeCompare(b.id));
export const spaceById = new Map(spaces.map((space) => [space.id, space]));

export const families = [...new Set(spaces.map((space) => space.family))].sort();
export const coefficients = [
  ...new Set(spaces.flatMap((space) => space.homology.filter((row) => !row.reduced).map((row) => row.coefficient))),
].sort();

export type SpaceSummary = {
  id: string;
  label: string;
  summary: string;
  family: string;
  tags: string[];
  dimension: number | null;
  coefficients: string[];
  hasTorsion: boolean;
  torsionOrders: number[];
  maxDegree: number;
  crossCheckState: Reliability["crossCheckState"];
  reviewStates: string[];
};

export const summaries: SpaceSummary[] = spaces.map((space) => {
  const unreduced = space.homology.filter((row) => !row.reduced);
  const torsionOrders = [
    ...new Set(
      [...unreduced, ...space.cohomology.flatMap((ring) => ring.groups)].flatMap((group) => group.torsionOrders),
    ),
  ].sort((a, b) => a - b);
  return {
    id: space.id,
    label: space.label,
    summary: space.summary,
    family: space.family,
    tags: space.tags,
    dimension: space.dimension,
    coefficients: [...new Set(unreduced.map((row) => row.coefficient))].sort(),
    hasTorsion: torsionOrders.length > 0,
    torsionOrders,
    maxDegree: Math.max(...unreduced.map((row) => row.degree), 0),
    crossCheckState: space.reliability.crossCheckState,
    reviewStates: space.reliability.reviewStates,
  };
});

export type QuerySlot = {
  spaceId: string;
  coefficient: string;
  degree: number;
  plain: string;
  encoding: GroupEncoding;
  torsionOrders: number[];
  knowledgeState: string;
};

export const querySlots: QuerySlot[] = spaces.flatMap((space) =>
  space.homology
    .filter((row) => !row.reduced)
    .map((row) => ({
      spaceId: space.id,
      coefficient: row.coefficient,
      degree: row.degree,
      plain: row.plain,
      encoding: row.encoding,
      torsionOrders: row.torsionOrders,
      knowledgeState: row.knowledgeState,
    })),
);

export const snapshot = (fixture.snapshot ?? {}) as Record<string, unknown>;

export function unreducedHomology(space: Space): HomologyRow[] {
  return space.homology.filter((row) => !row.reduced);
}

export function homologyMatrix(space: Space): { degrees: number[]; coefficients: string[]; cells: Map<string, HomologyRow> } {
  const rows = unreducedHomology(space);
  const degrees = [...new Set(rows.map((row) => row.degree))].sort((a, b) => a - b);
  const values = [...new Set(rows.map((row) => row.coefficient))].sort();
  const cells = new Map(rows.map((row) => [`${row.coefficient}:${row.degree}`, row]));
  return { degrees, coefficients: values, cells };
}

export function formatGroup(group: GroupValue): string {
  if (group.knowledgeState !== "exact" && !group.plain) return `[${group.knowledgeState}]`;
  if (group.plain) return group.plain;
  if (group.encoding === "field_dimension") return `k^${group.dimension ?? 0}`;
  if (group.freeRank === null) return "[not computed]";
  const free = group.freeRank;
  const torsion = group.torsionOrders.map((order) => `Z/${order}`).join(" + ");
  if (free === 0 && !torsion) return "0";
  if (free === 0) return torsion;
  return torsion ? `Z^${free} + ${torsion}` : `Z^${free}`;
}
