/** Pure helpers, safe to import from client components. */
import { subscriptDigits } from "./format.ts";

export function theoryLabel(theoryId: string): string {
  if (theoryId === "HZ") return "ℤ";
  if (theoryId === "HQ") return "ℚ";
  return `𝔽${subscriptDigits(theoryId.slice(3))}`;
}

export function primeLabel(prime: number | string): string {
  return `𝔽${subscriptDigits(prime)}`;
}
