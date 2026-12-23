import { canonicalHomotopyGroup, type Condition } from "../conditions.ts";
import {
  ASPECTS, DomainError, MAX_DEGREES, MAX_LIMIT, MAX_PRODUCTS_LIMIT, MAX_RESPONSE_BYTES, STEENROD_THEORY_IDS, THEORY_IDS, VARIANTS,
  type Aspect, type ConditionInput, type DegreeSelectorInput, type PageMeta, type SpaceRecord, type SpaceRef,
  type SteenrodTheoryId, type TheoryId, type Variant,
} from "./types.ts";
export function invalid(message: string): never {
  throw new DomainError("invalid_arguments", message);
}
export function utf8Bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}
export function enforceSize<T>(value: T): T {
  if (utf8Bytes(value) > MAX_RESPONSE_BYTES) {
    throw new DomainError("response_too_large", `Response exceeds the ${MAX_RESPONSE_BYTES}-byte cap; reduce the degree range or page size`);
  }
  return value;
}
export function spaceRefOf(space: SpaceRecord): SpaceRef {
  return { id: space.id, name: space.name, display_name: space.display_name, name_tex: space.name_tex, canonical_url: space.canonical_url };
}
export function requireSubject(value: unknown): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 200) invalid("subject must be a string of 1..200 characters");
  return value;
}
export function requireString(value: unknown, name: string, max = 200): string {
  if (typeof value !== "string" || value.length < 1 || value.length > max) invalid(`${name} must be a string of 1..${max} characters`);
  return value;
}
export function optionalString(value: unknown, name: string, max = 200): string | null {
  return value === undefined ? null : requireString(value, name, max);
}
function integerArg(value: unknown, name: string, min: number, max?: number): number {
  if (typeof value !== "number" || !Number.isInteger(value)) invalid(`${name} must be an integer`);
  if (value < min || (max !== undefined && value > max)) invalid(`${name} must be in ${min}..${max ?? "∞"}`);
  return value;
}
export function parseLimit(value: unknown): number { return value === undefined ? 50 : integerArg(value, "limit", 1, MAX_LIMIT); }
export function parseOffset(value: unknown): number { return value === undefined ? 0 : integerArg(value, "offset", 0); }
export function parseProductsLimit(value: unknown): number { return value === undefined ? 200 : integerArg(value, "products_limit", 1, MAX_PRODUCTS_LIMIT); }
export function parseProductsOffset(value: unknown): number { return value === undefined ? 0 : integerArg(value, "products_offset", 0); }
export function parseComponentIndex(value: unknown): number { return value === undefined ? 1 : integerArg(value, "component_index", 1); }
export function requireTheory(value: unknown, allowed: readonly TheoryId[] = THEORY_IDS): TheoryId {
  if (typeof value !== "string" || value.length === 0) invalid("theory_id is required");
  if (!(THEORY_IDS as readonly string[]).includes(value)) throw new DomainError("theory_not_found", `Unknown theory: ${value}`);
  if (!(allowed as readonly string[]).includes(value)) throw new DomainError("theory_not_found", `Theory ${value} is not supported by this read`);
  return value as TheoryId;
}
export function requireSteenrodTheory(value: unknown): SteenrodTheoryId {
  return requireTheory(value, STEENROD_THEORY_IDS) as SteenrodTheoryId;
}
export function optionalTheory(value: unknown): TheoryId | null {
  return value === undefined ? null : requireTheory(value);
}
export function requireVariant(value: unknown): Variant {
  if (typeof value !== "string" || !(VARIANTS as readonly string[]).includes(value)) invalid("variant must be homology or cohomology");
  return value as Variant;
}
export function requireCohomologyVariant(value: unknown): "cohomology" {
  if (value !== "cohomology") invalid("variant must be cohomology for this read");
  return "cohomology";
}
export function optionalVariant(value: unknown): Variant | null {
  return value === undefined ? null : requireVariant(value);
}
export function optionalAspect(value: unknown): Aspect | null {
  if (value === undefined) return null;
  if (typeof value !== "string" || !(ASPECTS as readonly string[]).includes(value)) invalid("aspect must be groups, ring or steenrod_module");
  return value as Aspect;
}
export function optionalEvidenceScope(value: unknown): string {
  const scopes = ["space", "groups", "ring", "steenrod", "characteristic_classes", "homotopy"];
  if (value === undefined) return "space";
  if (typeof value !== "string" || !scopes.includes(value)) invalid("invalid evidence scope");
  return value;
}
export function parseDegreeSelector(input: DegreeSelectorInput, min: number, max: number): number[] {
  const present = (["degree", "degrees", "range"] as const).filter((key) => input[key] !== undefined);
  if (present.length !== 1) invalid("provide exactly one of degree, degrees or range");
  if (input.degree !== undefined) return [integerArg(input.degree, "degree", min, max)];
  if (input.degrees !== undefined) {
    if (!Array.isArray(input.degrees) || input.degrees.length < 1 || input.degrees.length > MAX_DEGREES) {
      invalid(`degrees must be an array of 1..${MAX_DEGREES} integers`);
    }
    const seen = new Set<number>();
    const degrees = input.degrees.map((entry) => {
      const degree = integerArg(entry, "degree", min, max);
      if (seen.has(degree)) invalid("degrees must be unique");
      seen.add(degree);
      return degree;
    });
    return degrees.sort((a, b) => a - b);
  }
  const range = input.range;
  if (!range || typeof range !== "object" || Array.isArray(range)) invalid("range must be an object");
  const from = integerArg(range.from, "range.from", min, max), to = integerArg(range.to, "range.to", min, max);
  if (from > to) invalid("range.from must be <= range.to");
  if (to - from + 1 > MAX_DEGREES) invalid(`range must contain at most ${MAX_DEGREES} degrees`);
  const degrees: number[] = [];
  for (let degree = from; degree <= to; degree += 1) degrees.push(degree);
  return degrees;
}
export function withPagedRecords<T, R extends object>(
  load: (limit: number, offset: number) => Promise<T[]>,
  limit: number, offset: number, assemble: (records: T[], meta: PageMeta) => R,
): Promise<R> {
  return (async () => {
    const rows = await load(limit + 1, offset);
    const hasMorePage = rows.length > limit, page = hasMorePage ? rows.slice(0, limit) : rows;
    const metaFor = (count: number, byteTrim: boolean): PageMeta => {
      const remaining = hasMorePage || count < page.length;
      const meta: PageMeta = { limit, offset, truncated: remaining, has_more: remaining };
      if (remaining) {
        meta.next_offset = offset + count;
        meta.truncation = byteTrim
          ? { reason: "byte_cap", max_bytes: MAX_RESPONSE_BYTES, returned_records: count }
          : { reason: "page_limit" };
      }
      return meta;
    };
    const raw = assemble(page, metaFor(page.length, false));
    if (utf8Bytes(raw) <= MAX_RESPONSE_BYTES) return raw;
    let low = 0, high = page.length - 1, best = -1;
    while (low <= high) {
      const mid = (low + high) >> 1;
      if (utf8Bytes(assemble(page.slice(0, mid), metaFor(mid, true))) <= MAX_RESPONSE_BYTES) { best = mid; low = mid + 1; } else high = mid - 1;
    }
    if (best <= 0) throw new DomainError("response_too_large", "Single record exceeds the response byte cap");
    return assemble(page.slice(0, best), metaFor(best, true));
  })();
}
function nullableDegree(value: unknown, label: string): number | null {
  return value === null ? null : integerArg(value, label, 0);
}
function normalizeCondition(raw: unknown, index: number): ConditionInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) invalid(`conditions[${index}] must be an object`);
  const value = raw as Record<string, unknown>, kind = value.kind;
  if (kind === "torsion") {
    if (value.coefficient !== "Z") invalid(`conditions[${index}].coefficient must be Z`);
    return {
      kind: "torsion", coefficient: "Z", variant: requireVariant(value.variant),
      degree: nullableDegree(value.degree, `conditions[${index}].degree`), n: integerArg(value.n, `conditions[${index}].n`, 2),
    };
  }
  if (kind === "group") {
    const coefficients = ["Z", "Q", "F2", "F3", "F5", "F7", "F11"];
    if (typeof value.coefficient !== "string" || !coefficients.includes(value.coefficient)) invalid(`conditions[${index}].coefficient is invalid`);
    const variant = requireVariant(value.variant), degree = nullableDegree(value.degree, `conditions[${index}].degree`);
    const rank = integerArg(value.rank, `conditions[${index}].rank`, 0);
    if (!Array.isArray(value.orders)) invalid(`conditions[${index}].orders must be an array`);
    const orders = value.orders.map((entry) => integerArg(entry, `conditions[${index}].orders[]`, 2)).sort((a, b) => a - b);
    if (value.coefficient !== "Z" && orders.length > 0) invalid(`conditions[${index}]: a field group has no torsion orders`);
    return { kind: "group", coefficient: value.coefficient as "Z" | "Q" | "F2" | "F3" | "F5" | "F7" | "F11", variant, degree, rank, orders };
  }
  if (kind === "steenrod") {
    const prime = value.prime;
    if (prime !== 2 && prime !== 3 && prime !== 5 && prime !== 7 && prime !== 11) invalid(`conditions[${index}].prime is invalid`);
    const op = value.op;
    if (op !== "Sq" && op !== "P" && op !== "beta") invalid(`conditions[${index}].op is invalid`);
    if (prime === 2 && op !== "Sq") invalid(`conditions[${index}]: Sq only at p=2`);
    if (prime !== 2 && op === "Sq") invalid(`conditions[${index}]: P and beta only at odd p`);
    const power = integerArg(value.power, `conditions[${index}].power`, 0);
    if (op === "beta" ? power !== 0 : power < 1) invalid(`conditions[${index}].power is invalid`);
    return { kind: "steenrod", prime, op, power, degree: nullableDegree(value.degree, `conditions[${index}].degree`) };
  }
  if (kind === "characteristic") {
    if (value.field !== "w" && value.field !== "v") invalid(`conditions[${index}].field is invalid`);
    if (value.state !== "zero" && value.state !== "nonzero") invalid(`conditions[${index}].state is invalid`);
    return { kind: "characteristic", field: value.field, state: value.state, degree: integerArg(value.degree, `conditions[${index}].degree`, 1) };
  }
  if (kind === "homotopy") {
    const degree = integerArg(value.degree, `conditions[${index}].degree`, 1), state = value.state;
    if (state !== "group" && state !== "zero" && state !== "nfg") invalid(`conditions[${index}].state is invalid`);
    const rawGroupId = value.group_id !== undefined ? value.group_id : value.groupId;
    if (state === "group") {
      if (typeof rawGroupId !== "string") invalid(`conditions[${index}].group_id is required`);
      const groupId = canonicalHomotopyGroup(rawGroupId);
      if (groupId === null) invalid(`conditions[${index}].group_id is invalid`);
      return { kind: "homotopy", degree, state, group_id: groupId };
    }
    if (rawGroupId !== null && rawGroupId !== undefined) invalid(`conditions[${index}].group_id must be null for zero and nfg`);
    return { kind: "homotopy", degree, state, group_id: null };
  }
  return invalid(`conditions[${index}].kind is invalid`);
}
export function normalizeConditions(raw: unknown): { echo: ConditionInput[]; conditions: Condition[] } {
  if (!Array.isArray(raw) || raw.length === 0) invalid("conditions must be a non-empty array");
  const echo = raw.map((entry, index) => normalizeCondition(entry, index));
  const conditions = echo.map((entry): Condition => entry.kind === "homotopy"
    ? { kind: "homotopy", degree: entry.degree, state: entry.state, groupId: entry.group_id } : entry);
  return { echo, conditions };
}
