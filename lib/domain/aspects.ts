import {
  decideGroupStatus, decideSteenrodSlot, homotopyStatusGroup, interpretRingCompleteness,
  periodicRepresentative, steenrodTargetDegree,
} from "./coverage.ts";
import { requireSpaceRef } from "./resolve.ts";
import {
  DomainError, MAX_RESPONSE_BYTES, type AtlasAdapter, type CharacteristicClassResult, type DegreeSelectorInput,
  type Group, type GroupDegreeResult, type HomotopyClaim, type HomotopyDegreeResult, type HomotopyPi1Result,
  type ReadCharacteristicClassesInput, type ReadCharacteristicClassesResult, type ReadGroupsInput, type ReadGroupsResult,
  type ReadHomotopyInput, type ReadHomotopyResult, type ReadRingInput, type ReadRingResult, type ReadSteenrodInput,
  type ReadSteenrodResult, type RingResult, type SteenrodData, type SteenrodOp, type SteenrodSlotResult,
  type SteenrodSourceResult, type SteenrodTheoryId,
} from "./types.ts";
import {
  enforceSize, invalid, parseComponentIndex, parseDegreeSelector, parseProductsLimit, parseProductsOffset,
  requireCohomologyVariant, requireSteenrodTheory, requireSubject, requireTheory, requireVariant, utf8Bytes,
} from "./validate.ts";
export async function readGroups(adapter: AtlasAdapter, input: ReadGroupsInput): Promise<ReadGroupsResult> {
  const args = (input ?? {}) as Record<string, unknown>;
  const subject = requireSubject(args.subject), theory = requireTheory(args.theory_id), variant = requireVariant(args.variant);
  const degrees = parseDegreeSelector(args as DegreeSelectorInput, -1000, 1000);
  const space = await requireSpaceRef(adapter, subject);
  const coverage = await adapter.getCoverage(space.id, theory, variant, "groups");
  const fetchDegrees = new Set(degrees);
  if (coverage?.kind === "periodic" && coverage.through_degree !== null && coverage.period !== null && coverage.period > 0) {
    for (const degree of degrees) {
      if (degree > coverage.through_degree) {
        const source = periodicRepresentative(degree, coverage.through_degree, coverage.period);
        if (source !== null) fetchDegrees.add(source);
      }
    }
  }
  const rows = await adapter.readGroups(space.id, theory, variant, [...fetchDegrees].sort((a, b) => a - b));
  const byDegree = new Map<number, Group>(rows.map((row) => [row.degree, { rank: row.rank, torsion: row.torsion }]));
  const result: ReadGroupsResult = {
    space, theory_id: theory, variant, coverage,
    degrees: degrees.map((degree): GroupDegreeResult => {
      const decision = decideGroupStatus({
        degree, stored: byDegree.get(degree) ?? null, coverage,
        storedGroupAt: (source) => byDegree.get(source) ?? null,
      });
      return { degree, status: decision.status, group: decision.group, ...(decision.derivation ? { derivation: decision.derivation } : {}) };
    }),
  };
  return enforceSize(result);
}
export async function readHomotopy(adapter: AtlasAdapter, input: ReadHomotopyInput): Promise<ReadHomotopyResult> {
  const args = (input ?? {}) as Record<string, unknown>;
  const subject = requireSubject(args.subject), component = parseComponentIndex(args.component_index);
  const degrees = parseDegreeSelector(args as DegreeSelectorInput, 1, 1000);
  const space = await requireSpaceRef(adapter, subject);
  const data = await adapter.readHomotopy(space.id, component, degrees);
  const byDegree = new Map(data.degrees.map((row) => [row.degree, row]));
  const claims: HomotopyClaim[] = [...data.claims]
    .map((claim) => ({ theorem_id: claim.theorem_id, claim: claim.claim, from_degree: claim.from_degree, to_degree: claim.to_degree }))
    .sort((a, b) => b.from_degree - a.from_degree || (a.theorem_id < b.theorem_id ? -1 : a.theorem_id > b.theorem_id ? 1 : 0));
  const sortedCoverage = (values: number[]): number[] => [...new Set(values)].sort((a, b) => a - b);
  const pi1: HomotopyPi1Result | null = data.pi1 ? {
    outcome: data.pi1.outcome,
    abelianization: data.pi1.abelianization
      ? { free_rank: data.pi1.abelianization.free_rank, torsion: data.pi1.abelianization.torsion } : null,
    group: data.pi1.group, group_id: data.pi1.group_id,
  } : null;
  const result: ReadHomotopyResult = {
    space, component_index: component, coverage: null,
    homotopy_coverage: {
      computed_degrees: sortedCoverage(data.coverage.computed_degrees),
      theorem_degrees: sortedCoverage(data.coverage.theorem_degrees),
      not_computed_degrees: sortedCoverage(data.coverage.not_computed_degrees),
    },
    record: data.record ? {
      degree_min: data.record.degree_min, degree_max: data.record.degree_max, route_kind: data.record.route_kind,
      route_name: data.record.route_name, theorem_id: data.record.theorem_id,
    } : null,
    pi1,
    degrees: degrees.map((degree): HomotopyDegreeResult => {
      const row = byDegree.get(degree), mapped = homotopyStatusGroup(row?.status ?? null, row?.group ?? null);
      const claim = claims.find((entry) =>
        entry.from_degree <= degree && (entry.to_degree === null || degree <= entry.to_degree)) ?? null;
      return {
        degree, status: mapped.status, group: mapped.group, reason: row?.reason ?? null,
        claim: claim ? { theorem_id: claim.theorem_id, claim: claim.claim, from_degree: claim.from_degree, to_degree: claim.to_degree } : null,
      };
    }),
  };
  return enforceSize(result);
}
export async function readRing(adapter: AtlasAdapter, input: ReadRingInput): Promise<ReadRingResult> {
  const args = (input ?? {}) as Record<string, unknown>;
  const subject = requireSubject(args.subject), theory = requireTheory(args.theory_id);
  requireCohomologyVariant(args.variant);
  const productsLimit = parseProductsLimit(args.products_limit), productsOffset = parseProductsOffset(args.products_offset);
  const space = await requireSpaceRef(adapter, subject);
  const coverage = await adapter.getCoverage(space.id, theory, "cohomology", "ring");
  const data = await adapter.readRing(space.id, theory);
  if (!data) {
    return enforceSize({
      space, theory_id: theory, variant: "cohomology" as const, status: "unknown_not_asserted" as const, coverage, ring: null,
    });
  }
  const completeness = interpretRingCompleteness(data.multiplication_complete, data.omitted_products);
  const products = data.products.map((product) => ({ ...product, target_degree: product.a_degree + product.b_degree }));
  const total = products.length, window = products.slice(productsOffset, productsOffset + productsLimit + 1);
  const hasMorePage = window.length > productsLimit, page = window.slice(0, productsLimit);
  const build = (count: number, byteTrim: boolean): ReadRingResult => {
    const remaining = hasMorePage || count < page.length;
    const ring: RingResult = {
      presentation: data.presentation, generators: data.generators, relations: data.relations,
      multiplication_complete: completeness.multiplication_complete, omitted_products: completeness.omitted_products,
      products: page.slice(0, count), products_total: total, products_limit: productsLimit, products_offset: productsOffset,
      truncated: remaining, has_more: remaining,
      ...(remaining ? {
        next_offset: productsOffset + count,
        truncation: byteTrim
          ? { reason: "byte_cap" as const, max_bytes: MAX_RESPONSE_BYTES, returned_records: count }
          : { reason: "page_limit" as const },
      } : {}),
    };
    return { space, theory_id: theory, variant: "cohomology", status: "recorded", coverage, ring };
  };
  const raw = build(page.length, false);
  if (utf8Bytes(raw) <= MAX_RESPONSE_BYTES) return raw;
  if (page.length === 0) throw new DomainError("response_too_large", "Ring record exceeds the response byte cap");
  let low = 0, high = page.length - 1, best = -1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (utf8Bytes(build(mid, true)) <= MAX_RESPONSE_BYTES) { best = mid; low = mid + 1; } else high = mid - 1;
  }
  if (best <= 0) throw new DomainError("response_too_large", "Ring record exceeds the response byte cap; lower products_limit");
  return build(best, true);
}
function parseSteenrodOp(rawOp: unknown, rawPower: unknown, theory: SteenrodTheoryId): { op: SteenrodOp | null; power: number | null } {
  if (rawOp === undefined) {
    if (rawPower !== undefined) invalid("power requires op");
    return { op: null, power: null };
  }
  if (rawOp !== "Sq" && rawOp !== "P" && rawOp !== "beta") invalid("op must be Sq, P or beta");
  const prime = Number(theory.slice(3));
  if (prime === 2 && rawOp !== "Sq") invalid("Sq is the only operation at p=2");
  if (prime !== 2 && rawOp === "Sq") invalid("P and beta are the only operations at odd p");
  if (typeof rawPower !== "number" || !Number.isInteger(rawPower)) invalid("power must be an integer");
  if (rawOp === "beta" ? rawPower !== 0 : rawPower < 1) invalid("invalid power for op");
  return { op: rawOp, power: rawPower };
}
const OP_ORDER: Record<SteenrodOp, number> = { Sq: 1, P: 2, beta: 3 }
function sourcesForSlot(adapterData: SteenrodData | null, op: SteenrodOp, power: number, sourceDegree: number): SteenrodSourceResult[] {
  if (!adapterData) return [];
  return adapterData.sources
    .filter((source) => source.op === op && source.power === power && source.source_degree === sourceDegree)
    .sort((a, b) => a.position - b.position)
    .map((source) => ({
      position: source.position, label: source.label,
      image: { terms: source.image.terms, zero: source.image.terms.length === 0 },
    }));
}
export async function readSteenrod(adapter: AtlasAdapter, input: ReadSteenrodInput): Promise<ReadSteenrodResult> {
  const args = (input ?? {}) as Record<string, unknown>;
  const subject = requireSubject(args.subject), theory = requireSteenrodTheory(args.theory_id);
  requireCohomologyVariant(args.variant);
  const degrees = parseDegreeSelector(args as DegreeSelectorInput, 0, 1000);
  const { op, power } = parseSteenrodOp(args.op, args.power, theory);
  const space = await requireSpaceRef(adapter, subject);
  const coverage = await adapter.getCoverage(space.id, theory, "cohomology", "steenrod_module");
  const data = await adapter.readSteenrod(space.id, theory);
  const slotsData = data?.slots ?? [], unassertedSet = new Set<number>();
  const slotResult = (slot: SteenrodData["slots"][number]): SteenrodSlotResult => {
    const sources = slot.status === "zero_by_degree" ? null : sourcesForSlot(data, slot.op, slot.power, slot.source_degree);
    const imageZero = slot.status === "zero_by_degree" || !sources || sources.length === 0 ||
      sources.every((source) => source.image.zero);
    const decision = decideSteenrodSlot({ ledger_status: slot.status, image_zero: imageZero, coverage, source_degree: slot.source_degree });
    return {
      op: slot.op, power: slot.power, source_degree: slot.source_degree, target_degree: slot.target_degree,
      status: decision.status, ledger_status: decision.ledger_status, reason: slot.reason ?? null,
      image_zero: decision.image_zero, sources,
    };
  };
  let slots: SteenrodSlotResult[];
  if (op !== null && power !== null) {
    slots = degrees.map((degree): SteenrodSlotResult => {
      const slot = slotsData.find((entry) => entry.op === op && entry.power === power && entry.source_degree === degree);
      if (slot) return slotResult(slot);
      const decision = decideSteenrodSlot({ ledger_status: null, coverage, source_degree: degree });
      if (decision.status === "unknown_not_asserted") unassertedSet.add(degree);
      const knownZero = decision.status === "known_zero_by_coverage";
      return {
        op, power, source_degree: degree,
        target_degree: knownZero ? steenrodTargetDegree(theory, op, power, degree) : null,
        status: decision.status, ledger_status: null, reason: null, image_zero: decision.image_zero, sources: null,
      };
    });
  } else {
    const requested = new Set(degrees), degreeHasSlot = new Set(slotsData.map((entry) => entry.source_degree));
    for (const degree of degrees) if (!degreeHasSlot.has(degree)) unassertedSet.add(degree);
    slots = slotsData
      .filter((entry) => requested.has(entry.source_degree))
      .sort((a, b) => a.source_degree - b.source_degree || OP_ORDER[a.op] - OP_ORDER[b.op] || a.power - b.power)
      .map(slotResult);
  }
  const result: ReadSteenrodResult = {
    space, theory_id: theory, variant: "cohomology", coverage,
    module: data ? { status: "recorded", slot_rule: data.slot_rule } : { status: "unknown_not_asserted", slot_rule: null },
    unasserted_degrees: [...unassertedSet].sort((a, b) => a - b), slots,
  };
  return enforceSize(result);
}
export async function readCharacteristicClasses(
  adapter: AtlasAdapter, input: ReadCharacteristicClassesInput,
): Promise<ReadCharacteristicClassesResult> {
  const args = (input ?? {}) as Record<string, unknown>;
  const subject = requireSubject(args.subject), theory = requireTheory(args.theory_id, ["HF_2"]) as "HF_2";
  requireCohomologyVariant(args.variant);
  if (args.kind !== undefined && args.kind !== "wu" && args.kind !== "stiefel_whitney") invalid("kind must be wu or stiefel_whitney");
  const kind = args.kind as "wu" | "stiefel_whitney" | undefined;
  const degrees = parseDegreeSelector(args as DegreeSelectorInput, 0, 1000), degreeSet = new Set(degrees);
  const space = await requireSpaceRef(adapter, subject);
  const coverage = await adapter.getCoverage(space.id, "HF_2", "cohomology", "steenrod_module");
  const rows = await adapter.readCharacteristicClasses(space.id, "HF_2");
  const kindOrder: Record<string, number> = { wu: 0, stiefel_whitney: 1 };
  const classes: CharacteristicClassResult[] = rows
    .filter((row) => degreeSet.has(row.degree) && (kind === undefined || row.kind === kind))
    .sort((a, b) => a.degree - b.degree || (kindOrder[a.kind] ?? 0) - (kindOrder[b.kind] ?? 0))
    .map((row) => ({ kind: row.kind, degree: row.degree, terms: row.terms, zero: row.terms.length === 0 }));
  const result: ReadCharacteristicClassesResult = {
    space, theory_id: theory, variant: "cohomology",
    status: classes.length > 0 ? "recorded" : "unknown_not_asserted", coverage, classes,
  };
  return enforceSize(result);
}
