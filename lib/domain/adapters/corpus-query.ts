import { theoryForCoefficient, type Condition } from "../../conditions.ts";
import type { Space } from "../../corpus.ts";
import { homotopyRows } from "./corpus-homotopy.ts";
type Row = { degree: number; rank: number; orders: number[] };
export function torsionOrder(value: unknown): number {
  const digits = String(value).replace(/\D/g, "");
  return digits.length > 0 ? Number(digits) : 0;
}
function groupRows(space: Space, theoryId: string, variant: string): Row[] {
  const section = (space.theories as Record<string, unknown>)[theoryId] as Record<string, unknown> | undefined;
  const block = section?.[variant] as Record<string, unknown> | undefined;
  const degrees = Array.isArray(block?.degrees) ? block.degrees as Record<string, unknown>[] : [];
  return degrees.map((entry) => ({
    degree: Number(entry.degree), rank: Number(entry.rank ?? 0),
    orders: Array.isArray(entry.torsion) ? entry.torsion.map(torsionOrder) : [],
  }));
}
function lcm(values: number[]): number {
  let result = 0;
  for (const value of values) {
    if (!Number.isFinite(value) || value <= 0) continue;
    if (result === 0) { result = value; continue; }
    let a = result, b = value;
    while (b !== 0) { const next = a % b; a = b; b = next; }
    result = (result / a) * value;
  }
  return result;
}
function nonzeroCount(coefficients: unknown): number {
  return Array.isArray(coefficients) ? coefficients.filter((value) => !["0", "-0", ""].includes(String(value))).length : 0;
}
function characteristicRows(space: Space, kind: "wu" | "stiefel_whitney"): Array<{ degree: number; nonzero: number }> {
  const record = (space.steenrod as Record<string, unknown> | undefined)?.["2"] as Record<string, unknown> | undefined;
  const rows = record?.[kind];
  if (!Array.isArray(rows)) return [];
  return (rows as Record<string, unknown>[]).map((entry) => ({ degree: Number(entry.degree), nonzero: nonzeroCount(entry.coefficients) }));
}
function matchesCondition(space: Space, condition: Condition): boolean {
  if (condition.kind === "torsion") {
    return groupRows(space, "HZ", condition.variant).some((row) => {
      if (condition.degree !== null && row.degree !== condition.degree) return false;
      const exponent = lcm(row.orders);
      return exponent > 0 && exponent % condition.n === 0;
    });
  }
  if (condition.kind === "group") {
    const theoryId = theoryForCoefficient(condition.coefficient), key = condition.orders.join(",");
    return groupRows(space, theoryId, condition.variant).some((row) => {
      if (condition.degree !== null && row.degree !== condition.degree) return false;
      return row.rank === condition.rank && row.orders.slice().sort((a, b) => a - b).join(",") === key;
    });
  }
  if (condition.kind === "characteristic") {
    const kind = condition.field === "w" ? "stiefel_whitney" : "wu";
    return characteristicRows(space, kind).some((row) =>
      row.degree === condition.degree && (condition.state === "zero" ? row.nonzero === 0 : row.nonzero > 0));
  }
  if (condition.kind === "homotopy") {
    return homotopyRows(space).some((row) => {
      if (row.degree !== condition.degree) return false;
      if (condition.state === "nfg") return row.status === "not_finitely_generated";
      const valueStatus = row.status === "computed" || row.status === "known_by_theorem" || row.status === "vanishing_by_theorem";
      if (condition.state === "zero") {
        return valueStatus && row.rawGroupId === null && row.rawFreeRank === 0 && (row.rawTorsion?.length ?? 0) === 0;
      }
      const groupId = condition.groupId ?? "";
      if (groupId.startsWith("named:")) return row.rawGroupId === groupId;
      const match = /^abelian:(\d+):(.*)$/.exec(groupId);
      if (!match) return false;
      const orders = match[2] === "" ? [] : match[2].split("+");
      return valueStatus && row.rawGroupId === null && row.rawFreeRank === Number(match[1]) &&
        (row.rawTorsion ?? []).join(",") === orders.join(",");
    });
  }
  const record = (space.steenrod as Record<string, unknown> | undefined)?.[String(condition.prime)] as Record<string, unknown> | undefined;
  const operations = Array.isArray(record?.operations) ? record.operations as unknown[][] : [];
  return operations.some((operation) => {
    const [op, k, sourceDegree, , , coefficients] = operation, power = op === "beta" ? 0 : Number(k);
    if (op !== condition.op || power !== condition.power) return false;
    if (condition.degree !== null && Number(sourceDegree) !== condition.degree) return false;
    return nonzeroCount(coefficients) > 0;
  });
}
export function matchesConditions(space: Space, conditions: Condition[]): boolean {
  return conditions.every((condition) => matchesCondition(space, condition));
}
export function compareByNameId(a: { name: string; id: string }, b: { name: string; id: string }): number {
  const left = a.name.toLowerCase(), right = b.name.toLowerCase();
  if (left !== right) return left < right ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}
