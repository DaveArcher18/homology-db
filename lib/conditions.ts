/**
 * A query is a list of conditions, all of which must hold. The URL is that list:
 *
 *     /query/?c=torsion,Z,cohomology,2,2
 *
 * One parameter per condition, comma-separated fields, order preserved. Shared by
 * the form and the Worker so there is one spelling, not two.
 */

export type Variant = "homology" | "cohomology";

export type TorsionCondition = {
  kind: "torsion";
  coefficient: "Z";
  variant: Variant;
  degree: number | null;
  n: number;
};

export type Condition = TorsionCondition;

export function encodeCondition(condition: Condition): string {
  return [
    condition.kind,
    condition.coefficient,
    condition.variant,
    condition.degree === null ? "" : String(condition.degree),
    String(condition.n),
  ].join(",");
}

export function parseCondition(raw: string): Condition | null {
  const parts = raw.split(",");
  if (parts.length !== 5) return null;
  const [kind, coefficient, variant, degreeText, nText] = parts;
  if (kind !== "torsion" || coefficient !== "Z") return null;
  if (variant !== "homology" && variant !== "cohomology") return null;

  const n = Number(nText);
  if (!Number.isInteger(n) || n < 2) return null;

  let degree: number | null = null;
  if (degreeText !== "") {
    const parsed = Number(degreeText);
    if (!Number.isInteger(parsed) || parsed < 0) return null;
    degree = parsed;
  }

  return { kind: "torsion", coefficient: "Z", variant, degree, n };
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
  return `${condition.n}-torsion in ${condition.variant}, ${where}`;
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
