import { manifest, type Space } from "../../corpus.ts";
import type {
  HomotopyClaim, HomotopyData, HomotopyDegreeData, HomotopyGroup, HomotopyPi1Result, HomotopyRecordResult, HomotopyStatus,
} from "../types.ts";
export type BuiltDegree = {
  degree: number; status: HomotopyStatus; group: HomotopyGroup | null; reason: string | null;
  rawFreeRank: number | null; rawTorsion: number[] | null; rawGroupId: string | null;
};
export type BuiltHomotopy = {
  record: HomotopyRecordResult | null; components: Map<number, BuiltDegree[]>;
  pi1: Map<number, HomotopyPi1Result>; claims: Map<number, HomotopyClaim[]>;
};
let groupCache: Map<string, Record<string, unknown>> | null = null;
const VALUE_STATUSES: Record<string, true> = { computed: true, known_by_theorem: true, vanishing_by_theorem: true };
function groupById(id: string): Record<string, unknown> | null {
  if (!groupCache) {
    groupCache = new Map();
    for (const group of manifest().pi1_groups ?? []) groupCache.set(group.id, group as unknown as Record<string, unknown>);
  }
  return groupCache.get(id) ?? null;
}
function stringList(value: unknown): string[] { return Array.isArray(value) ? value.map(String) : []; }
function numberList(value: unknown): number[] { return Array.isArray(value) ? value.map(Number) : []; }
function toHomotopyGroup(raw: Record<string, unknown>): HomotopyGroup | null {
  const kind = raw.kind, id = typeof raw.id === "string" ? raw.id : undefined;
  const name = typeof raw.name === "string" ? raw.name : undefined;
  const names = { ...(id !== undefined ? { id } : {}), ...(name !== undefined ? { name } : {}) };
  if (kind === "presentation") return { kind, ...names, generators: stringList(raw.generators), relations: stringList(raw.relations) };
  if (kind === "free_product") return { kind, ...names, factors: stringList(raw.factors) };
  if (kind === "abelian") return { kind, ...names, free_rank: Number(raw.free_rank ?? 0), torsion: numberList(raw.torsion) };
  return null;
}
function routeClaim(route: Record<string, unknown>): HomotopyClaim | null {
  const kind = route.kind, carry = (route.carry_over ?? {}) as Record<string, unknown>;
  const bounds = Array.isArray(carry.degrees) ? carry.degrees as unknown[] : null;
  if (typeof route.theorem_id !== "string") return null;
  if (kind === "vanishing") return { theorem_id: route.theorem_id, claim: "zero", from_degree: 2, to_degree: null };
  if (kind === "nfg") return { theorem_id: route.theorem_id, claim: "not_finitely_generated", from_degree: 2, to_degree: null };
  if (kind === "carry" || kind === "model" || (bounds && bounds.length > 0)) {
    return {
      theorem_id: route.theorem_id, claim: "isomorphic_to",
      from_degree: bounds && bounds.length > 0 ? Number(bounds[0]) : 2,
      to_degree: bounds && bounds.length > 1 ? Number(bounds[1]) : null,
    };
  }
  return null;
}
export function buildHomotopy(space: Space): BuiltHomotopy {
  const block = space.homotopy;
  const result: BuiltHomotopy = { record: null, components: new Map(), pi1: new Map(), claims: new Map() };
  if (!block) return result;
  const route = (block.route ?? {}) as Record<string, unknown>, bounds = Array.isArray(block.degrees) ? block.degrees : [2, 16];
  result.record = {
    degree_min: Number(bounds[0] ?? 2), degree_max: Number(bounds[1] ?? 16),
    route_kind: typeof route.kind === "string" ? route.kind : "unknown",
    route_name: typeof route.name === "string" ? route.name : null,
    theorem_id: typeof route.theorem_id === "string" ? route.theorem_id : null,
  };
  for (const component of block.components ?? []) {
    const index = Number(component.index ?? 1), rows: BuiltDegree[] = [];
    for (const [degreeText, rawEntry] of Object.entries(component.degrees ?? {})) {
      const entry = rawEntry as Record<string, unknown>, status = entry.status as HomotopyStatus;
      const own = (entry.own ?? {}) as Record<string, unknown>;
      const reason = typeof entry.reason === "string" ? entry.reason : typeof own.reason === "string" ? own.reason : null;
      let group: HomotopyGroup | null = null, rawFreeRank: number | null = null, rawTorsion: number[] | null = null, rawGroupId: string | null = null;
      if (VALUE_STATUSES[status]) {
        const explicitId = typeof entry.group_id === "string" ? entry.group_id : null;
        const inline = entry.group as Record<string, unknown> | undefined;
        if (explicitId) {
          rawGroupId = explicitId;
          const found = groupById(explicitId);
          group = found ? toHomotopyGroup(found) : null;
        } else if (inline) {
          rawFreeRank = Number(inline.free_rank ?? 0); rawTorsion = numberList(inline.torsion);
          group = { kind: "abelian", free_rank: rawFreeRank, torsion: rawTorsion };
        }
      }
      rows.push({ degree: Number(degreeText), status, group, reason, rawFreeRank, rawTorsion, rawGroupId });
    }
    result.components.set(index, rows);
  }
  const pi1Raw = block.pi1 as Record<string, unknown> | undefined;
  if (pi1Raw) {
    const outcomeRaw = pi1Raw.outcome;
    const outcome = outcomeRaw === "trivial" || outcomeRaw === "nontrivial" ? outcomeRaw : "unknown";
    const groupId = typeof pi1Raw.group_id === "string" ? pi1Raw.group_id : null;
    const groupObject = pi1Raw.group as Record<string, unknown> | undefined;
    const found = groupId ? (groupById(groupId) ?? groupObject) : groupObject;
    const group = found ? toHomotopyGroup(found) : null;
    const entries = Array.isArray(pi1Raw.abelianizations)
      ? pi1Raw.abelianizations as Record<string, unknown>[] : [{ index: 1, abelianization: null }];
    for (const item of entries) {
      const index = Number(item.index ?? 1);
      const abelianization = item.abelianization as Record<string, unknown> | null | undefined;
      result.pi1.set(index, {
        outcome,
        abelianization: abelianization ? { free_rank: Number(abelianization.free_rank ?? 0), torsion: numberList(abelianization.torsion) } : null,
        group, group_id: groupId,
      });
      if (groupId) {
        const rows = (result.components.get(index) ?? []).filter((row) => row.degree !== 1);
        rows.push({
          degree: 1, status: "known_by_theorem", group, reason: "transcribed pi1",
          rawFreeRank: null, rawTorsion: null, rawGroupId: groupId,
        });
        result.components.set(index, rows);
      }
    }
  }
  const claim = routeClaim(route);
  if (claim) for (const index of result.components.keys()) result.claims.set(index, [claim]);
  return result;
}
export function homotopyDataForRead(space: Space, componentIndex: number, degrees: number[]): HomotopyData {
  const built = buildHomotopy(space), rows = built.components.get(componentIndex) ?? [];
  const requested = new Set(degrees), computed = new Set<number>(), theorem = new Set<number>(), notComputed = new Set<number>();
  for (const row of rows) {
    if (row.status === "computed") computed.add(row.degree);
    else if (row.status === "known_by_theorem" || row.status === "vanishing_by_theorem" || row.status === "not_finitely_generated") theorem.add(row.degree);
    else notComputed.add(row.degree);
  }
  const sorted = (values: Set<number>): number[] => [...values].sort((a, b) => a - b);
  return {
    record: built.record, pi1: built.pi1.get(componentIndex) ?? null,
    degrees: rows.filter((row) => requested.has(row.degree))
      .map((row): HomotopyDegreeData => ({ degree: row.degree, status: row.status, group: row.group, reason: row.reason }))
      .sort((a, b) => a.degree - b.degree),
    coverage: { computed_degrees: sorted(computed), theorem_degrees: sorted(theorem), not_computed_degrees: sorted(notComputed) },
    claims: built.claims.get(componentIndex) ?? [],
  };
}
export function homotopyRows(space: Space): BuiltDegree[] {
  const built = buildHomotopy(space), rows: BuiltDegree[] = [];
  for (const component of built.components.values()) rows.push(...component);
  return rows;
}
