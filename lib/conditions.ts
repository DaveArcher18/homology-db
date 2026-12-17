/**
 * A query is a list of conditions, all of which must hold. The URL is that list:
 *
 *     /query/?c=torsion,Z,cohomology,2,2&c=group,Z,homology,1,1,2
 *
 * One parameter per condition, comma-separated fields, order preserved. Shared by
 * the form and the Worker so there is one spelling, not two.
 */

export type Variant = "homology" | "cohomology";

export type Coefficient = "Z" | "Q" | "F2" | "F3" | "F5" | "F7" | "F11";

export type Prime = 2 | 3 | 5 | 7 | 11;

export type TorsionCondition = {
  kind: "torsion";
  coefficient: "Z";
  variant: Variant;
  degree: number | null;
  n: number;
};

export type GroupCondition = {
  kind: "group";
  coefficient: Coefficient;
  variant: Variant;
  degree: number | null;
  rank: number;
  /** Sorted, ascending; empty over a field and for a free group. */
  orders: number[];
};

export type SteenrodCondition = {
  kind: "steenrod";
  prime: Prime;
  op: "Sq" | "P" | "beta";
  /** 0 for β, which has no exponent. */
  power: number;
  degree: number | null;
};

export type CharacteristicCondition = {
  kind: "characteristic";
  field: "w" | "v";
  degree: number;
  state: "zero" | "nonzero";
};

export type HomotopyState = "group" | "zero" | "nfg";

export type HomotopyCondition = {
  kind: "homotopy";
  degree: number;
  state: HomotopyState;
  /** `abelian:<rank>:<orders>` or `named:<slug>`; null for zero and nfg. */
  groupId: string | null;
};

export type Condition =
  | TorsionCondition
  | GroupCondition
  | SteenrodCondition
  | CharacteristicCondition
  | HomotopyCondition;

const COEFFICIENTS: Record<Coefficient, string> = {
  Z: "HZ",
  Q: "HQ",
  F2: "HF_2",
  F3: "HF_3",
  F5: "HF_5",
  F7: "HF_7",
  F11: "HF_11",
};

const COEFFICIENT_LABELS: Record<Coefficient, string> = {
  Z: "ℤ",
  Q: "ℚ",
  F2: "𝔽₂",
  F3: "𝔽₃",
  F5: "𝔽₅",
  F7: "𝔽₇",
  F11: "𝔽₁₁",
};

const PRIMES: Prime[] = [2, 3, 5, 7, 11];
const SUPERSCRIPT = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

export function theoryForCoefficient(coefficient: Coefficient): string {
  return COEFFICIENTS[coefficient];
}

export function theoryForPrime(prime: Prime): string {
  return `HF_${prime}`;
}

export function coefficientLabel(coefficient: Coefficient): string {
  return COEFFICIENT_LABELS[coefficient];
}

export function isCoefficient(value: string): value is Coefficient {
  return value in COEFFICIENTS;
}

function superscript(value: number): string {
  return String(value).replace(/\d/g, (digit) => SUPERSCRIPT[Number(digit)] ?? digit);
}

function subscript(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => SUBSCRIPT[Number(digit)] ?? digit);
}

function parseInteger(text: string, minimum: number): number | null {
  if (!/^-?\d+$/.test(text.trim())) return null;
  const value = Number(text);
  return Number.isInteger(value) && value >= minimum ? value : null;
}

function parseDegree(text: string): { ok: boolean; degree: number | null } {
  if (text === "") return { ok: true, degree: null };
  const value = parseInteger(text, 0);
  return { ok: value !== null, degree: value };
}

export function encodeCondition(condition: Condition): string {
  if (condition.kind === "torsion") {
    return [
      "torsion", condition.coefficient, condition.variant,
      condition.degree === null ? "" : String(condition.degree), String(condition.n),
    ].join(",");
  }
  if (condition.kind === "group") {
    return [
      "group", condition.coefficient, condition.variant,
      condition.degree === null ? "" : String(condition.degree),
      String(condition.rank), condition.orders.join("+"),
    ].join(",");
  }
  if (condition.kind === "characteristic") {
    return [
      "char", condition.field, String(condition.degree), condition.state,
    ].join(",");
  }
  if (condition.kind === "homotopy") {
    const parts = ["h", String(condition.degree), condition.state];
    if (condition.groupId) parts.push(condition.groupId);
    return parts.join(",");
  }
  return [
    "steenrod", String(condition.prime), condition.op,
    String(condition.power), condition.degree === null ? "" : String(condition.degree),
  ].join(",");
}

export function parseCondition(raw: string): Condition | null {
  const parts = raw.split(",");
  const kind = parts[0];

  if (kind === "torsion" && parts.length === 5) {
    const [, coefficient, variant, degreeText, nText] = parts;
    if (coefficient !== "Z") return null;
    if (variant !== "homology" && variant !== "cohomology") return null;
    const degree = parseDegree(degreeText);
    const n = parseInteger(nText, 2);
    if (!degree.ok || n === null) return null;
    return { kind: "torsion", coefficient: "Z", variant, degree: degree.degree, n };
  }

  if (kind === "group" && parts.length === 6) {
    const [, coefficient, variant, degreeText, rankText, ordersText] = parts;
    if (!isCoefficient(coefficient)) return null;
    if (variant !== "homology" && variant !== "cohomology") return null;
    const degree = parseDegree(degreeText);
    const rank = parseInteger(rankText, 0);
    if (!degree.ok || rank === null) return null;
    const orders: number[] = [];
    for (const piece of ordersText === "" ? [] : ordersText.split("+")) {
      const order = parseInteger(piece, 2);
      if (order === null) return null;
      orders.push(order);
    }
    // Torsion exists only over Z; a field group is a dimension, with no orders.
    if (coefficient !== "Z" && orders.length > 0) return null;
    orders.sort((a, b) => a - b);
    return { kind: "group", coefficient, variant, degree: degree.degree, rank, orders };
  }

  if (kind === "char" && parts.length === 4) {
    const [, field, degreeText, state] = parts;
    if (field !== "w" && field !== "v") return null;
    if (state !== "zero" && state !== "nonzero") return null;
    // Degree 0 is the unit for w and v; it is not a useful query.
    const degree = parseInteger(degreeText, 1);
    if (degree === null) return null;
    return { kind: "characteristic", field, degree, state };
  }

  if (kind === "h" && (parts.length === 3 || parts.length === 4)) {
    const degree = parseInteger(parts[1], 1);
    const state = parts[2];
    if (degree === null) return null;
    if (state !== "group" && state !== "zero" && state !== "nfg") return null;
    if (state === "group") {
      if (parts.length !== 4) return null;
      const groupId = canonicalHomotopyGroup(parts[3]);
      if (groupId === null) return null;
      return { kind: "homotopy", degree, state, groupId };
    }
    if (parts.length !== 3) return null;
    return { kind: "homotopy", degree, state, groupId: null };
  }

  if (kind === "steenrod" && parts.length === 5) {
    const [, primeText, op, powerText, degreeText] = parts;
    const prime = Number(primeText) as Prime;
    if (!PRIMES.includes(prime)) return null;
    if (op !== "Sq" && op !== "P" && op !== "beta") return null;
    // Sq exists only at p = 2; P and β only at odd p; β has no exponent.
    if (prime === 2 && op !== "Sq") return null;
    if (prime !== 2 && op === "Sq") return null;
    const power = parseInteger(powerText, 0);
    const degree = parseDegree(degreeText);
    if (power === null || !degree.ok) return null;
    if (op === "beta" ? power !== 0 : power < 1) return null;
    return { kind: "steenrod", prime, op, power, degree: degree.degree };
  }

  return null;
}

export function conditionsFromParams(params: URLSearchParams): {
  conditions: Condition[];
  invalid: string[];
} {
  const conditions: Condition[] = [];
  const invalid: string[] = [];
  for (const raw of params.getAll("c")) {
    const parsed = parseCondition(raw);
    if (parsed) conditions.push(parsed);
    else invalid.push(raw);
  }
  return { conditions, invalid };
}

export function paramsFromConditions(conditions: Condition[]): URLSearchParams {
  const params = new URLSearchParams();
  for (const condition of conditions) params.append("c", encodeCondition(condition));
  return params;
}

export function conditionKey(condition: Condition): string {
  return encodeCondition(condition);
}

/** What the condition asks, in the order a reader needs it. */
export function conditionText(condition: Condition): string {
  const where =
    condition.degree === null ? "in any degree" : `in degree ${condition.degree}`;

  if (condition.kind === "torsion") {
    return `${condition.n}-torsion in ${condition.variant}, ${where}`;
  }

  if (condition.kind === "group") {
    return `${groupDisplay(condition)} in ${condition.variant}, ${where}`;
  }

  if (condition.kind === "homotopy") {
    const pi = `π${subscript(condition.degree)}`;
    if (condition.state === "zero") return `${pi} = 0`;
    if (condition.state === "nfg") return `${pi} not finitely generated`;
    return `${pi} ≅ ${homotopyGroupDisplay(condition.groupId)}`;
  }

  if (condition.kind === "characteristic") {
    const symbol = condition.field === "w" ? "w" : "v";
    return `${symbol}${subscript(condition.degree)} ${
      condition.state === "zero" ? "=" : "≠"
    } 0`;
  }

  const operation =
    condition.op === "beta" ? "β" : `${condition.op}${superscript(condition.power)}`;
  return `${operation} ≠ 0 in cohomology, ${where}`;
}

export function groupDisplay(condition: GroupCondition): string {
  const base = coefficientLabel(condition.coefficient);
  const parts: string[] = [];
  if (condition.rank > 0) {
    parts.push(condition.rank === 1 ? base : `${base}${superscript(condition.rank)}`);
  }
  for (const order of condition.orders) parts.push(`ℤ/${order}`);
  return parts.length ? parts.join(" ⊕ ") : "0";
}

export function addCondition(conditions: Condition[], addition: Condition): Condition[] {
  const key = conditionKey(addition);
  if (conditions.some((condition) => conditionKey(condition) === key)) {
    return conditions;
  }
  return [...conditions, addition];
}

export function removeCondition(conditions: Condition[], key: string): Condition[] {
  return conditions.filter((condition) => conditionKey(condition) !== key);
}


/** Canonical group ids: abelian from rank and torsion, or a named group. */
export function canonicalHomotopyGroup(raw: string): string | null {
  if (raw.startsWith("named:")) {
    const slug = raw.slice("named:".length);
    return /^[a-z0-9-]+$/.test(slug) ? `named:${slug}` : null;
  }
  const match = /^abelian:(\d+):(.*)$/.exec(raw);
  if (!match) return null;
  const rank = Number(match[1]);
  const orders = match[2] === "" ? [] : match[2].split("+").map(Number);
  if (!Number.isInteger(rank) || rank < 0) return null;
  if (!orders.every((order) => Number.isInteger(order) && order >= 2)) return null;
  orders.sort((a, b) => a - b);
  return `abelian:${rank}:${orders.join("+")}`;
}

function namedGroupDisplay(slug: string): string {
  const freeGroup = /^free-group-(\d+)$/.exec(slug);
  if (freeGroup) return `F${subscript(freeGroup[1])}`;
  const orientable = /^orientable-surface-genus-(\d+)$/.exec(slug);
  if (orientable) return `π${subscript(1)}(${'Σ'}${subscript(orientable[1])})`;
  const nonorientable = /^nonorientable-surface-genus-(\d+)$/.exec(slug);
  if (nonorientable) return `π${subscript(1)}(N${subscript(nonorientable[1])})`;
  if (slug === "klein-bottle") return "Klein bottle group";
  if (slug.includes("-star-")) {
    const factors = slug.split("-star-").map((part) => {
      const ab = /^abelian-(\d+)(?:-(\d+))?$/.exec(part);
      if (!ab) return part.replaceAll("-", " ");
      const rank = Number(ab[1]);
      const order = ab[2];
      if (order) return `ℤ/${order}`;
      return rank === 0 ? "1" : rank === 1 ? "ℤ" : `ℤ${superscript(rank)}`;
    });
    return factors.join(" * ");
  }
  return slug.replaceAll("-", " ");
}

export function homotopyGroupDisplay(groupId: string | null): string {
  if (!groupId) return "?";
  if (groupId.startsWith("named:")) {
    return namedGroupDisplay(groupId.slice("named:".length));
  }
  const match = /^abelian:(\d+):(.*)$/.exec(groupId);
  if (!match) return groupId;
  const rank = Number(match[1]);
  const orders = match[2] === "" ? [] : match[2].split("+");
  const parts: string[] = [];
  if (rank > 0) parts.push(rank === 1 ? "ℤ" : `ℤ${superscript(rank)}`);
  for (const order of orders) parts.push(`ℤ/${order}`);
  return parts.length ? parts.join(" ⊕ ") : "0";
}
