import type { Condition } from "../conditions.ts";
import { SITE_URL } from "../site.ts";
export type { Condition };
export const CANONICAL_BASE = SITE_URL;
export const MAX_RESPONSE_BYTES = 262144, MAX_DEGREES = 20, DEFAULT_LIMIT = 50, MAX_LIMIT = 200;
export const DEFAULT_PRODUCTS_LIMIT = 200, MAX_PRODUCTS_LIMIT = 1000, SLOT_RULE = "steenrod-slots/1";
export const THEORY_IDS = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"] as const;
export type TheoryId = (typeof THEORY_IDS)[number];
export const STEENROD_THEORY_IDS = ["HF_2", "HF_3", "HF_5", "HF_7", "HF_11"] as const;
export type SteenrodTheoryId = (typeof STEENROD_THEORY_IDS)[number];
export type CharacteristicTheoryId = "HF_2";
export const VARIANTS = ["homology", "cohomology"] as const;
export type Variant = (typeof VARIANTS)[number];
export const ASPECTS = ["groups", "ring", "steenrod_module"] as const;
export type Aspect = (typeof ASPECTS)[number];
export const COVERAGE_KINDS = ["complete", "window", "vanishes_above", "periodic", "unknown"] as const;
export type CoverageKind = (typeof COVERAGE_KINDS)[number];
export const spaceCanonicalUrl = (slug: string): string => `${CANONICAL_BASE}/spaces/${slug}/`;
export const familyCanonicalUrl = (id: string): string => `${CANONICAL_BASE}/spaces/family/${id}/`;
export const theoremCanonicalUrl = (id: string): string => `${CANONICAL_BASE}/theorems/#${id}`;
export const TRUST_CANONICAL_URL = `${CANONICAL_BASE}/trust/`;
/** Shared with the Python importer's `normalize_name`: trim, collapse whitespace, NFC, lowercase. */
export function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").normalize("NFC").toLowerCase();
}
export type ErrorCode = "invalid_arguments" | "subject_not_found" | "subject_ambiguous" | "theory_not_found" | "response_too_large" | "rate_limited" | "internal_error";
export type ErrorEnvelope = { error: { code: ErrorCode; message: string; details?: Record<string, unknown> } };
export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly details?: Record<string, unknown>;
  constructor(code: ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message); this.name = "DomainError"; this.code = code; this.details = details;
  }
  toEnvelope(): ErrorEnvelope {
    return { error: { code: this.code, message: this.message, ...(this.details ? { details: this.details } : {}) } };
  }
}
export type SpaceRef = { id: string; name: string; display_name: string; name_tex: string | null; canonical_url: string };
export type SpaceRecord = SpaceRef & {
  kind: "finite" | "infinite"; summary: string | null; family: string | null; family_label: string | null;
  topological_type: string | null; dimension: number | null; tags: string[];
};
export type Coverage = { kind: CoverageKind; through_degree: number | null; vanishes_above: number | null; period: number | null; detail: string | null };
export type CoverageRecord = Coverage & { theory_id: TheoryId; variant: Variant; aspect: Aspect };
export type Group = { rank: number; torsion: number[] };
export type MathStatus = "recorded" | "known_zero_by_coverage" | "unknown_not_asserted" | "derived_periodic";
export type Derivation = { rule: string; source_degree: number };
export type HomotopyStatus = "computed" | "known_by_theorem" | "vanishing_by_theorem" | "not_finitely_generated" | "over_budget" | "not_computed";
export type HomotopyReadStatus = HomotopyStatus | "unknown_not_asserted";
export type HomotopyGroup =
  | { kind: "abelian"; id?: string; name?: string; free_rank: number; torsion: number[] }
  | { kind: "presentation"; id?: string; name?: string; generators: string[]; relations: string[] }
  | { kind: "free_product"; id?: string; name?: string; factors: string[] };
export type Truncation = { reason: "page_limit" | "byte_cap"; max_bytes?: number; returned_records?: number; omitted?: string[] };
export type PageMeta = { limit: number; offset: number; truncated: boolean; has_more: boolean; next_offset?: number; truncation?: Truncation };
export type DegreeRangeInput = { from?: number; to?: number };
export type DegreeSelectorInput = { degree?: number; degrees?: number[]; range?: DegreeRangeInput };
export type ResolveSubjectInput = { query: string };
export type ResolveResult = { status: "resolved"; match: "id" | "name" | "alias"; space: SpaceRef } | { status: "ambiguous"; query: string; candidates: SpaceRef[] } | { status: "not_found"; query: string };
export type SearchSpacesInput = { query?: string; family?: string; tag?: string; limit?: number; offset?: number };
export type SearchSpacesResult = { query: string | null; family: string | null; tag: string | null; results: SpaceRecord[] } & PageMeta;
export type ConditionInput = {
  kind: "torsion"; coefficient: "Z"; variant: Variant; degree: number | null; n: number;
} | {
  kind: "group"; coefficient: "Z" | "Q" | "F2" | "F3" | "F5" | "F7" | "F11"; variant: Variant; degree: number | null; rank: number; orders: number[];
} | {
  kind: "steenrod"; prime: 2 | 3 | 5 | 7 | 11; op: "Sq" | "P" | "beta"; power: number; degree: number | null;
} | {
  kind: "characteristic"; field: "w" | "v"; degree: number; state: "zero" | "nonzero";
} | {
  kind: "homotopy"; degree: number; state: "group" | "zero" | "nfg"; group_id: string | null;
};
export type QuerySpacesInput = { conditions: ConditionInput[]; limit?: number; offset?: number };
export type QuerySpacesResult = { conditions: ConditionInput[]; results: SpaceRecord[] } & PageMeta;
export type ReadGroupsInput = { subject: string; theory_id: TheoryId; variant: Variant } & DegreeSelectorInput;
export type GroupDegreeResult = { degree: number; status: MathStatus; group: Group | null; derivation?: Derivation };
export type ReadGroupsResult = { space: SpaceRef; theory_id: TheoryId; variant: Variant; coverage: Coverage | null; degrees: GroupDegreeResult[] };
export type ReadHomotopyInput = { subject: string; component_index?: number } & DegreeSelectorInput;
export type HomotopyClaim = { theorem_id: string; claim: "zero" | "not_finitely_generated" | "isomorphic_to"; from_degree: number; to_degree: number | null };
export type HomotopyDegreeResult = { degree: number; status: HomotopyReadStatus; group: HomotopyGroup | null; reason: string | null; claim: HomotopyClaim | null };
export type HomotopyRecordResult = { degree_min: number; degree_max: number; route_kind: string; route_name: string | null; theorem_id: string | null };
export type HomotopyPi1Result = { outcome: "trivial" | "nontrivial" | "unknown"; abelianization: { free_rank: number; torsion: number[] } | null; group: HomotopyGroup | null; group_id: string | null };
export type ReadHomotopyResult = {
  space: SpaceRef; component_index: number; coverage: null;
  homotopy_coverage: { computed_degrees: number[]; theorem_degrees: number[]; not_computed_degrees: number[] };
  record: HomotopyRecordResult | null; pi1: HomotopyPi1Result | null; degrees: HomotopyDegreeResult[];
};
export type ReadRingInput = { subject: string; theory_id: TheoryId; variant: "cohomology"; products_limit?: number; products_offset?: number };
export type RingGenerator = { degree: number; position: number; label: string };
export type RingProduct = { a_degree: number; a_position: number; b_degree: number; b_position: number; target_degree: number; coefficients: string[] };
export type RingResult = {
  presentation: string | null; generators: RingGenerator[]; relations: string[]; multiplication_complete: boolean; omitted_products: "zero" | "unknown" | null;
  products: RingProduct[]; products_total: number; products_limit: number; products_offset: number; truncated: boolean; has_more: boolean; next_offset?: number; truncation?: Truncation;
};
export type ReadRingResult = { space: SpaceRef; theory_id: TheoryId; variant: "cohomology"; status: "recorded" | "unknown_not_asserted"; coverage: Coverage | null; ring: RingResult | null };
export type SteenrodOp = "Sq" | "P" | "beta";
export type ReadSteenrodInput = { subject: string; theory_id: SteenrodTheoryId; variant: "cohomology"; op?: SteenrodOp; power?: number } & DegreeSelectorInput;
export type SteenrodTerm = { position: number; label: string; coefficient: string };
export type SteenrodSourceResult = { position: number; label: string; image: { terms: SteenrodTerm[]; zero: boolean } };
export type SteenrodSlotStatus = "recorded" | "known_zero_by_degree" | "known_zero_by_coverage" | "unknown_not_asserted" | "derived_periodic";
export type SteenrodSlotResult = {
  op: SteenrodOp; power: number; source_degree: number; target_degree: number | null; status: SteenrodSlotStatus;
  ledger_status: "computed" | "zero_by_degree" | null; reason: string | null; image_zero: boolean | null; sources: SteenrodSourceResult[] | null;
};
export type ReadSteenrodResult = {
  space: SpaceRef; theory_id: SteenrodTheoryId; variant: "cohomology"; coverage: Coverage | null;
  module: { status: "recorded" | "unknown_not_asserted"; slot_rule: string | null }; unasserted_degrees: number[]; slots: SteenrodSlotResult[];
};
export type ReadCharacteristicClassesInput = { subject: string; theory_id: CharacteristicTheoryId; variant: "cohomology"; kind?: "wu" | "stiefel_whitney" } & DegreeSelectorInput;
export type CharacteristicClassResult = { kind: "wu" | "stiefel_whitney"; degree: number; terms: SteenrodTerm[]; zero: boolean };
export type ReadCharacteristicClassesResult = { space: SpaceRef; theory_id: CharacteristicTheoryId; variant: "cohomology"; status: "recorded" | "unknown_not_asserted"; coverage: Coverage | null; classes: CharacteristicClassResult[] };
export type ReadCoverageInput = { subject: string; theory_id?: TheoryId; variant?: Variant; aspect?: Aspect };
export type ReadCoverageResult = { space: SpaceRef; filter: { theory_id: TheoryId | null; variant: Variant | null; aspect: Aspect | null }; status: "recorded" | "unknown_not_asserted"; coverage: CoverageRecord[] };
export type ReadTheoremsInput = { theorem_id?: string; limit?: number; offset?: number };
export type TheoremRelation = "governing" | "supporting" | "derived_rule";
export type TheoremApplication = { space: SpaceRef; relation: TheoremRelation };
export type TheoremResult = {
  id: string; name: string; statement: string; citation: string | null; citation_id: string | null; locator: string | null;
  checked_by_us: boolean | null; scope: string | null; corollary: string | null; canonical_url: string; applied_to: TheoremApplication[];
};
export type ReadTheoremsResult = { status: "recorded" | "unknown_not_asserted"; theorems: TheoremResult[] } & PageMeta;
export type ReviewState = "imported_unreviewed" | "human_review_pending" | "human_reviewed" | "absent";
export type ReviewStateOut = { table: "ring" | "steenrod_module"; theory_id: TheoryId; review_state: ReviewState };
export type ReadTrustChecksInput = { subject?: string; check?: string; limit?: number; offset?: number };
export type TrustCheckResult = { name: string; group: string; description: string; scope: string; limits: string; instances_passed: number; instances_failed: number; instances_skipped: number };
export type ReadTrustChecksResult = {
  status: "recorded" | "unknown_not_asserted"; canonical_url: string; corpus_sha256: string | null; schema_version: string | null; projection_version: string | null; loaded_at: string | null;
  review: { statement: "No human review yet"; record_states: ReviewStateOut[] };
  checks: TrustCheckResult[]; checks_total: number; checks_failed: number; instances_passed: number; instances_failed: number;
} & PageMeta;
export type ListFamiliesInput = { limit?: number; offset?: number };
export type FamilyResult = { id: string; label: string; count: number; canonical_url: string };
export type ListFamiliesResult = { families: FamilyResult[] } & PageMeta;
export type EvidenceScope = "space" | "groups" | "ring" | "steenrod" | "characteristic_classes" | "homotopy";
export type ExpandEvidenceInput = { subject: string; scope?: EvidenceScope; theory_id?: TheoryId; variant?: Variant };
export type EvidenceCitation = { id: string; title: string; authors: string[]; year: number | null; url: string | null; source_kind: string | null; role: string | null; locator: string | null };
export type ComputationProvenance = { input_sha256: string | null; git_commit: string | null; git_dirty: boolean | null; run_date: string | null; tool_versions: Record<string, string> | null };
export type EvidenceComputation = { id: string; algorithm_id: string | null; software: string | null; software_version: string | null; citation_id: string | null; detail: string | null; provenance: ComputationProvenance | null };
export type EvidenceDerivation = { theory_id: TheoryId; variant: Variant; degree: number; derivation: string };
export type SourceLocator = { kind: string; value: string };
export type HomotopyEvidence = { provenance: unknown; source: unknown; route: unknown; model: { r: number; q: number; facets_sha256: string } | null };
export type Snapshot = { corpus_sha256: string | null; schema_version: string | null; projection_version: string | null; loaded_at: string | null; spaces: number | null };
export type ExpandEvidenceResult = {
  space: SpaceRef; scope: string; theory_id: TheoryId | null; variant: Variant | null; summary: string | null;
  citations: EvidenceCitation[]; computations: EvidenceComputation[]; derivations: EvidenceDerivation[]; source_locators: SourceLocator[];
  homotopy_evidence: HomotopyEvidence | null; snapshot: Snapshot; unavailable: string[];
};
export type GroupRowData = { degree: number; rank: number; torsion: number[] };
export type CoverageFilter = { theory_id: TheoryId | null; variant: Variant | null; aspect: Aspect | null };
export type HomotopyDegreeData = { degree: number; status: HomotopyStatus; group: HomotopyGroup | null; reason: string | null };
export type HomotopyData = {
  record: HomotopyRecordResult | null; pi1: HomotopyPi1Result | null; degrees: HomotopyDegreeData[];
  coverage: { computed_degrees: number[]; theorem_degrees: number[]; not_computed_degrees: number[] }; claims: HomotopyClaim[];
};
export type RingData = {
  presentation: string | null; generators: RingGenerator[]; relations: string[]; multiplication_complete: boolean; omitted_products: "zero" | "unknown" | null;
  products: Array<Omit<RingProduct, "target_degree">>;
};
export type SteenrodSlotData = { op: SteenrodOp; power: number; source_degree: number; target_degree: number; status: "computed" | "zero_by_degree"; reason: string | null };
export type SteenrodSourceData = { op: SteenrodOp; power: number; source_degree: number; position: number; label: string; image: { terms: SteenrodTerm[]; zero: boolean } };
export type SteenrodData = { slot_rule: string; slots: SteenrodSlotData[]; sources: SteenrodSourceData[] };
export type CharacteristicClassData = { kind: "wu" | "stiefel_whitney"; degree: number; terms: SteenrodTerm[] };
export type TheoremRecord = {
  id: string; name: string; statement: string; citation: string | null; citation_id: string | null; locator: string | null;
  checked_by_us: boolean | null; scope: string | null; corollary: string | null; applied_to: TheoremApplication[];
};
export type TrustCheckRecord = TrustCheckResult;
export type ReviewStateRow = { table: "ring" | "steenrod_module"; theory_id: TheoryId; review_state: Exclude<ReviewState, "absent"> };
export type FamilyRecord = { id: string; label: string; count: number };
export type EvidenceData = { summary: string | null; citations: EvidenceCitation[]; computations: EvidenceComputation[]; derivations: EvidenceDerivation[]; source_locators: SourceLocator[]; homotopy_evidence: HomotopyEvidence | null };
export type CorpusMeta = Snapshot;
export type SearchAdapterParams = { query: string | null; family: string | null; tag: string | null; limit: number; offset: number };
/** Narrow domain-shaped storage seam implemented by the corpus and D1 adapters. */
export type AtlasAdapter = {
  getSpace(id: string): Promise<SpaceRecord | null>;
  findSpacesByNormalizedName(normalizedName: string): Promise<SpaceRef[]>;
  findSpacesByNormalizedAlias(normalizedName: string): Promise<SpaceRef[]>;
  searchSpaces(params: SearchAdapterParams): Promise<SpaceRecord[]>;
  querySpaces(conditions: Condition[], limit: number, offset: number): Promise<SpaceRecord[]>;
  readGroups(spaceId: string, theoryId: TheoryId, variant: Variant, degrees: number[]): Promise<GroupRowData[]>;
  getCoverage(spaceId: string, theoryId: TheoryId, variant: Variant, aspect: Aspect): Promise<Coverage | null>;
  listCoverage(spaceId: string, filter: CoverageFilter): Promise<CoverageRecord[]>;
  readHomotopy(spaceId: string, componentIndex: number, degrees: number[]): Promise<HomotopyData>;
  readRing(spaceId: string, theoryId: TheoryId): Promise<RingData | null>;
  readSteenrod(spaceId: string, theoryId: SteenrodTheoryId): Promise<SteenrodData | null>;
  readCharacteristicClasses(spaceId: string, theoryId: CharacteristicTheoryId): Promise<CharacteristicClassData[]>;
  listTheorems(params: { theoremId: string | null; limit: number; offset: number }): Promise<TheoremRecord[]>;
  getTrustChecks(): Promise<TrustCheckRecord[] | null>;
  getMeta(): Promise<CorpusMeta>;
  getReviewStates(spaceId: string): Promise<ReviewStateRow[]>;
  listFamilies(limit: number, offset: number): Promise<FamilyRecord[]>;
  readEvidence(spaceId: string): Promise<EvidenceData>;
};
export type AtlasReads = {
  resolveSubject(input: ResolveSubjectInput): Promise<ResolveResult>;
  searchSpaces(input?: SearchSpacesInput): Promise<SearchSpacesResult>;
  querySpaces(input: QuerySpacesInput): Promise<QuerySpacesResult>;
  readGroups(input: ReadGroupsInput): Promise<ReadGroupsResult>;
  readHomotopy(input: ReadHomotopyInput): Promise<ReadHomotopyResult>;
  readRing(input: ReadRingInput): Promise<ReadRingResult>;
  readSteenrod(input: ReadSteenrodInput): Promise<ReadSteenrodResult>;
  readCharacteristicClasses(input: ReadCharacteristicClassesInput): Promise<ReadCharacteristicClassesResult>;
  readCoverage(input: ReadCoverageInput): Promise<ReadCoverageResult>;
  readTheorems(input?: ReadTheoremsInput): Promise<ReadTheoremsResult>;
  readTrustChecks(input?: ReadTrustChecksInput): Promise<ReadTrustChecksResult>;
  listFamilies(input?: ListFamiliesInput): Promise<ListFamiliesResult>;
  expandEvidence(input: ExpandEvidenceInput): Promise<ExpandEvidenceResult>;
};
