/** Formatting shared by the space page sections. Pure, client-safe. */

const SUPERSCRIPTS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const SUBSCRIPTS = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

export function superscriptDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => SUPERSCRIPTS[Number(digit)] ?? digit);
}

export function subscriptDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => SUBSCRIPTS[Number(digit)] ?? digit);
}

function basePlain(theoryId: string): string {
  if (theoryId === "HZ") return "ℤ";
  if (theoryId === "HQ") return "ℚ";
  return `𝔽${subscriptDigits(theoryId.slice(3))}`;
}

function baseTeX(theoryId: string): string {
  if (theoryId === "HZ") return "\\mathbb{Z}";
  if (theoryId === "HQ") return "\\mathbb{Q}";
  return `\\mathbb{F}_{${theoryId.slice(3)}}`;
}

/** Plain Unicode group text, the aria/fallback form. */
export function groupText(rank: number, torsion: string[], theoryId: string): string {
  const base = basePlain(theoryId);
  const parts: string[] = [];
  if (rank > 0) parts.push(rank === 1 ? base : `${base}${superscriptDigits(rank)}`);
  for (const order of torsion) parts.push(`ℤ/${order}`);
  return parts.length ? parts.join(" ⊕ ") : "0";
}

/** TeX for the typeset display of a group. */
export function groupToTeX(rank: number, torsion: string[], theoryId: string): string {
  const base = baseTeX(theoryId);
  const parts: string[] = [];
  if (rank > 0) parts.push(rank === 1 ? base : `${base}^{${rank}}`);
  for (const order of torsion) parts.push(`\\mathbb{Z}/${order}`);
  return parts.length ? parts.join(" \\oplus ") : "0";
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
