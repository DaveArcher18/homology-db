/** Pure helpers, safe to import from client components. */
export function theoryLabel(theoryId: string): string {
  if (theoryId === "HZ") return "Z";
  if (theoryId === "HQ") return "Q";
  return `F${theoryId.slice(3)}`;
}
