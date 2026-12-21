import type { Space } from "../../corpus.ts";
import type {
  ComputationProvenance, EvidenceCitation, EvidenceComputation, EvidenceData, EvidenceDerivation, TheoryId,
} from "../types.ts";
function textCompare(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
function provOf(computation: Record<string, unknown>, facets: string | null): ComputationProvenance {
  const tools: Record<string, string> = {}, rawTools = computation.tools;
  if (rawTools && typeof rawTools === "object" && !Array.isArray(rawTools)) {
    for (const [key, value] of Object.entries(rawTools as Record<string, unknown>)) tools[key] = String(value);
  }
  if (!computation.version && typeof computation.generator === "string") tools.generator = computation.generator;
  return {
    input_sha256: facets, git_commit: typeof computation.git_commit === "string" ? computation.git_commit : null,
    git_dirty: typeof computation.git_dirty === "boolean" ? computation.git_dirty : null,
    run_date: typeof computation.date === "string" ? computation.date : null,
    tool_versions: Object.keys(tools).length > 0 ? tools : {},
  };
}
export function evidenceFor(space: Space): EvidenceData {
  const citations: EvidenceCitation[] = (space.citations ?? []).map((rawCitation) => {
    const citation = rawCitation as unknown as Record<string, unknown>;
    return {
      id: String(citation.id), title: String(citation.title),
      authors: Array.isArray(citation.authors) ? citation.authors.map(String) : [],
      year: typeof citation.year === "number" ? citation.year : null, url: typeof citation.url === "string" ? citation.url : null,
      source_kind: typeof citation.source_kind === "string" ? citation.source_kind : null,
      role: typeof citation.role === "string" ? citation.role : null,
      locator: typeof citation.locator === "string" ? citation.locator : null,
    };
  });
  const facets = typeof space.upstream?.complex?.facets_sha256 === "string" ? space.upstream.complex.facets_sha256 : null;
  const computations: EvidenceComputation[] = [];
  for (const [theoryId, section] of Object.entries(space.theories)) {
    if (!section.ring || !section.computation) continue;
    const raw = section.computation as unknown as Record<string, unknown>;
    computations.push({
      id: `cohomology-tables:${space.id}:${theoryId}`,
      algorithm_id: typeof raw.algorithm_id === "string" ? raw.algorithm_id : null,
      software: typeof raw.engine === "string" ? raw.engine : null,
      software_version: typeof raw.version === "string" ? raw.version : null,
      citation_id: typeof raw.citation === "string" ? raw.citation : null,
      detail: typeof raw.model_source === "string" ? raw.model_source : null, provenance: provOf(raw, facets),
    });
  }
  for (const [prime, record] of Object.entries(space.steenrod ?? {})) {
    const raw = record.computation as unknown as Record<string, unknown> | undefined;
    if (!raw) continue;
    computations.push({
      id: `cohomology-tables:${space.id}:F${prime}`,
      algorithm_id: typeof raw.algorithm_id === "string" ? raw.algorithm_id : null,
      software: typeof raw.engine === "string" ? raw.engine : null,
      software_version: typeof raw.version === "string" ? raw.version : null,
      citation_id: typeof raw.citation === "string" ? raw.citation : null,
      detail: typeof raw.generator === "string" ? raw.generator : null, provenance: provOf(raw, facets),
    });
  }
  computations.sort((a, b) => textCompare(a.id, b.id));
  const derivations: EvidenceDerivation[] = [];
  for (const [theoryId, section] of Object.entries(space.theories)) {
    for (const variant of ["homology", "cohomology"] as const) {
      const block = section[variant] as Record<string, unknown> | undefined;
      const degrees = Array.isArray(block?.degrees) ? block.degrees as Record<string, unknown>[] : [];
      for (const entry of degrees) {
        if (typeof entry.derivation === "string" && entry.derivation.length > 0) {
          derivations.push({ theory_id: theoryId as TheoryId, variant, degree: Number(entry.degree), derivation: entry.derivation });
        }
      }
    }
  }
  derivations.sort((a, b) => textCompare(a.theory_id, b.theory_id) || textCompare(a.variant, b.variant) || a.degree - b.degree);
  const source_locators = (space.citations ?? [])
    .filter((citation) => typeof citation.locator === "string" && citation.locator.length > 0)
    .map((citation) => ({ kind: citation.id, value: citation.locator as string }))
    .sort((a, b) => textCompare(a.kind, b.kind) || textCompare(a.value, b.value));
  const homotopy = space.homotopy;
  const homotopy_evidence = homotopy ? {
    provenance: homotopy.provenance ?? null, source: homotopy.source ?? null, route: homotopy.route ?? null,
    model: homotopy.model ? {
      r: Number(homotopy.model.r), q: Number(homotopy.model.q), facets_sha256: String(homotopy.model.facets_sha256),
    } : null,
  } : null;
  return { summary: space.summary ?? null, citations, computations, derivations, source_locators, homotopy_evidence };
}
