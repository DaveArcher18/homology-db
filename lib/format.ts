/** Formatting shared by the space page sections. Pure, client-safe. */

export function groupText(rank: number, torsion: string[], theoryId: string): string {
  const base =
    theoryId === "HZ" ? "Z" : theoryId === "HQ" ? "Q" : `F${theoryId.slice(3)}`;
  const parts: string[] = [];
  if (rank > 0) parts.push(rank === 1 ? base : `${base}^${rank}`);
  for (const order of torsion) parts.push(`Z/${order}`);
  return parts.length ? parts.join(" ⊕ ") : "0";
}

/** Coordinates are 1-based, in the class list of the target degree. */
export function imageText(coefficients: string[], target: string[]): string {
  const terms = coefficients.flatMap((coefficient, index) => {
    if (coefficient === "0") return [];
    const label = target[index] ?? `e${index + 1}`;
    return [coefficient === "1" ? label : `${coefficient}·${label}`];
  });
  return terms.length ? terms.join(" + ") : "0";
}
