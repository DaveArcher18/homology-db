import type {
  Coverage, Derivation, Group, HomotopyGroup, HomotopyReadStatus, HomotopyStatus, MathStatus, SteenrodOp, SteenrodTheoryId,
} from "./types.ts";
export type GroupStatusDecision = { status: MathStatus; group: Group | null; derivation?: Derivation };
export type RingCompleteness = {
  multiplication_complete: boolean; omitted_products: "zero" | "unknown"; unlisted_products_zero: boolean;
};
export type SteenrodSlotDecision = {
  status: "recorded" | "known_zero_by_degree" | "known_zero_by_coverage" | "unknown_not_asserted";
  ledger_status: "computed" | "zero_by_degree" | null; image_zero: boolean | null;
};
export type HomotopyStatusDecision = { status: HomotopyReadStatus; group: HomotopyGroup | null };
const ZERO_GROUP: Group = { rank: 0, torsion: [] };
const VALUE_STATUSES: Record<string, true> = { computed: true, known_by_theorem: true, vanishing_by_theorem: true };
/** Non-negative remainder of the periodic window's representative degree. */
export function periodicRepresentative(degree: number, throughDegree: number, period: number): number | null {
  if (!Number.isInteger(period) || period <= 0) return null;
  const remainder = (((throughDegree - degree) % period) + period) % period;
  const source = throughDegree - remainder;
  if (!Number.isFinite(source) || source < 0 || source > throughDegree) return null;
  return source;
}
/** Coverage licenses a missing group row as zero. */
export function coverageLicensesGroupZero(coverage: Coverage, degree: number): boolean {
  if (coverage.kind === "vanishes_above" && coverage.vanishes_above !== null && degree >= coverage.vanishes_above) return true;
  if ((coverage.kind === "complete" || coverage.kind === "window" || coverage.kind === "vanishes_above" || coverage.kind === "periodic") &&
    coverage.through_degree !== null && degree >= 0 && degree <= coverage.through_degree) return true;
  return coverage.kind === "complete" && coverage.through_degree === null;
}
export function decideGroupStatus(input: {
  degree: number; stored: Group | null; coverage: Coverage | null; storedGroupAt?: (degree: number) => Group | null;
}): GroupStatusDecision {
  const { degree, stored, coverage, storedGroupAt } = input;
  if (stored) return { status: "recorded", group: stored };
  if (!coverage) return { status: "unknown_not_asserted", group: null };
  if (coverage.kind === "periodic" && coverage.through_degree !== null &&
      coverage.period !== null && coverage.period > 0 && degree > coverage.through_degree) {
    const source = periodicRepresentative(degree, coverage.through_degree, coverage.period);
    const group = source === null ? null : (storedGroupAt?.(source) ?? null);
    if (source !== null && group) {
      return {
        status: "derived_periodic", group,
        derivation: { rule: `periodic coverage: period ${coverage.period} after degree ${coverage.through_degree}`, source_degree: source },
      };
    }
    return { status: "unknown_not_asserted", group: null };
  }
  if (coverageLicensesGroupZero(coverage, degree)) return { status: "known_zero_by_coverage", group: { ...ZERO_GROUP, torsion: [] } };
  return { status: "unknown_not_asserted", group: null };
}
/** Only a complete record that says omitted products are zero licenses reading absence as zero. */
export function interpretRingCompleteness(
  multiplicationComplete: boolean, omittedProducts: "zero" | "unknown" | null | undefined,
): RingCompleteness {
  if (multiplicationComplete === true && omittedProducts === "zero") {
    return { multiplication_complete: true, omitted_products: "zero", unlisted_products_zero: true };
  }
  return { multiplication_complete: multiplicationComplete === true, omitted_products: "unknown", unlisted_products_zero: false };
}
export function homotopyStatusGroup(
  status: HomotopyStatus | "unknown_not_asserted" | null | undefined, group: HomotopyGroup | null | undefined,
): HomotopyStatusDecision {
  if (!status) return { status: "unknown_not_asserted", group: null };
  if (status === "unknown_not_asserted") return { status, group: null };
  if (status !== "not_finitely_generated" && status !== "over_budget" && status !== "not_computed" && !VALUE_STATUSES[status]) {
    return { status: "unknown_not_asserted", group: null };
  }
  if (!VALUE_STATUSES[status]) return { status, group: null };
  return { status, group: group ?? null };
}
/** A Steenrod slot is zero-licensed only above a vanishing bound or by an unbounded complete claim. */
export function coverageLicensesSteenrodZero(coverage: Coverage, sourceDegree: number): boolean {
  if (coverage.kind === "vanishes_above" && coverage.vanishes_above !== null && sourceDegree >= coverage.vanishes_above) return true;
  return coverage.kind === "complete" && coverage.through_degree === null;
}
export function decideSteenrodSlot(input: {
  ledger_status: "computed" | "zero_by_degree" | null; image_zero?: boolean; coverage: Coverage | null; source_degree: number;
}): SteenrodSlotDecision {
  const { ledger_status, coverage, source_degree } = input;
  if (ledger_status === "zero_by_degree") return { status: "known_zero_by_degree", ledger_status: "zero_by_degree", image_zero: true };
  if (ledger_status === "computed") return { status: "recorded", ledger_status: "computed", image_zero: input.image_zero ?? true };
  if (coverage && coverageLicensesSteenrodZero(coverage, source_degree)) {
    return { status: "known_zero_by_coverage", ledger_status: null, image_zero: true };
  }
  return { status: "unknown_not_asserted", ledger_status: null, image_zero: null };
}
export function steenrodTargetDegree(theoryId: SteenrodTheoryId, op: SteenrodOp, power: number, sourceDegree: number): number {
  if (op === "Sq") return sourceDegree + power;
  if (op === "beta") return sourceDegree + 1;
  return sourceDegree + 2 * power * (Number(theoryId.slice(3)) - 1);
}
