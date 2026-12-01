/** The cup-product square, built from a theory's basis and stored products. */

import type { Theory } from "./corpus.ts";
import { imageText } from "./format.ts";

export type BasisClass = { degree: number; index: number; label: string };

/** A square larger than this is shown as the sparse product list instead. */
export const MATRIX_LIMIT = 12;

export function basisClasses(theory: Theory | undefined): BasisClass[] {
  const degrees = [...(theory?.cohomology?.degrees ?? [])].sort(
    (a, b) => a.degree - b.degree,
  );
  return degrees.flatMap((entry) =>
    entry.classes.map((label, index) => ({
      degree: entry.degree,
      index: index + 1,
      label,
    })),
  );
}

export function hasMatrix(theory: Theory | undefined): boolean {
  return basisClasses(theory).length <= MATRIX_LIMIT;
}

export type ProductSquare = {
  classes: BasisClass[];
  /** cells[row][column], already formatted for display. */
  cells: string[][];
  zeros: number;
};

/**
 * One cell per ordered pair of basis classes. A pair with no stored product is
 * zero because the corpus records every ring as complete with omitted products
 * zero; the importer writes that claim into `rings` on load.
 */
export function productSquare(theory: Theory): ProductSquare {
  const classes = basisClasses(theory);
  const byDegree = new Map<number, string[]>();
  for (const entry of theory.cohomology?.degrees ?? []) {
    byDegree.set(entry.degree, entry.classes);
  }
  const products = new Map<string, string[]>();
  for (const [aDegree, aIndex, bDegree, bIndex, coefficients] of
    theory.ring?.products ?? []) {
    products.set(`${aDegree}:${aIndex}:${bDegree}:${bIndex}`, coefficients);
  }
  const cells = classes.map((a) =>
    classes.map((b) => {
      const coefficients = products.get(
        `${a.degree}:${a.index}:${b.degree}:${b.index}`,
      );
      if (!coefficients) return "0";
      return imageText(coefficients, byDegree.get(a.degree + b.degree) ?? []);
    }),
  );
  const zeros = cells.flat().filter((cell) => cell === "0").length;
  return { classes, cells, zeros };
}
