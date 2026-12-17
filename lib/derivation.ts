import type { Computation, Space } from "./corpus";

export type Origin = {
  kind: "computed" | "derived" | "catalogue";
  label: string;
  /** One sentence, with no leading label, that names where the values came from. */
  detail: string;
};

function firstComputation(space: Space): Computation | undefined {
  return (
    space.theories.HZ?.computation ??
    Object.values(space.theories)[0]?.computation
  );
}

/**
 * The three origins, kept distinct: computed by the kernel, derived by a rule,
 * and catalogue-derived (computed in cohomology-tables, added here by name). The catalogue
 * case is deliberately not called "derived": its mathematics was computed.
 */
export function originOf(space: Space): Origin {
  const computation = firstComputation(space);

  if (space.catalogue_source === "derived_from_upstream") {
    const engine = computation?.engine ?? "the cohomology-tables kernel";
    return {
      kind: "catalogue",
      label: "Catalogue-derived",
      detail: `computed by ${engine} in Gabriel Ong’s cohomology-tables; the catalogue entry is ours, matched by name rather than by facet hash.`,
    };
  }

  if (
    space.catalogue_source.startsWith("derived:") ||
    computation?.engine.startsWith("derived")
  ) {
    const rule = computation?.algorithm_id ?? "a derivation rule";
    const model = computation?.model_source ?? "standard cell structure";
    return {
      kind: "derived",
      label: "Derived",
      detail: `from the ${model} by ${rule}.`,
    };
  }

  const engine = computation?.engine ?? "an unrecorded engine";
  const model = computation?.model_source
    ? ` from a ${computation.model_source} model`
    : "";
  return {
    kind: "computed",
    label: "Computed",
    detail: `${engine}${model}.`,
  };
}

/** The sentence for one cohomology row's `derivation` value. */
export function derivationSentence(kind: string | undefined): string {
  switch (kind) {
    case "uct":
      return "derived from homology by universal coefficients";
    case "dual":
      return "derived from homology by duality over a field";
    case "derived_rule":
      return "given by the projective rule";
    default:
      return "derivation not recorded";
  }
}

/** The one sentence about review that every page uses, verbatim. */
export const NO_REVIEW = "No human review yet";

/** Full visible coverage wording for a space invariant section. */
export function coverageClaim(space: Space): string {
  const coverage = space.coverage;
  if (!coverage?.kind) return "no coverage claim";
  if (coverage.kind === "periodic") {
    return `window 0–${coverage.computed_through_degree ?? "?"}, period ${coverage.period ?? 2}`;
  }
  if (coverage.computed_through_degree != null) {
    const through = coverage.computed_through_degree;
    return coverage.upper_vanishing_starts_at != null
      ? `complete through degree ${through}; zero above degree ${through}`
      : `complete through degree ${through}`;
  }
  return coverage.kind.replaceAll("_", " ");
}

export function coverageLabel(space: Space): string {
  const coverage = space.coverage;
  if (!coverage?.kind) return "no coverage claim";
  if (coverage.kind === "periodic") {
    return `known through degree ${coverage.computed_through_degree}, period ${coverage.period ?? 2}`;
  }
  if (coverage.computed_through_degree != null) {
    return `complete through degree ${coverage.computed_through_degree}`;
  }
  return coverage.kind.replaceAll("_", " ");
}
