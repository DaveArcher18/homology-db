/** Client-safe discovery helpers for browse groups and space search. */
import type { Family, SpaceSummary } from "./corpus.ts";
import { texToText } from "./tex.ts";

export const FAMILY_FILTER_THRESHOLD = 10;
const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

export function naturalCompare(a: string, b: string): number {
  return collator.compare(a, b);
}

export function sortFamilies(families: Family[]): Family[] {
  return [...families].sort((a, b) => naturalCompare(a.label, b.label) || naturalCompare(a.id, b.id));
}

export function sortSpaceSummaries(spaces: SpaceSummary[]): SpaceSummary[] {
  return [...spaces].sort((a, b) => naturalCompare(a.id, b.id) || naturalCompare(a.slug, b.slug));
}

export function filterSpaceSummaries(spaces: SpaceSummary[], query: string): SpaceSummary[] {
  const needle = query.trim().normalize("NFKC").toLowerCase();
  if (!needle) return spaces.slice();
  const compactNeedle = needle.replace(/[_\s]+/g, "");
  return spaces.filter((space) => {
    const fields = [
      space.name,
      space.id,
      space.slug,
      space.name_tex ? texToText(space.name_tex) : "",
      ...space.aliases,
    ].map((field) => field.normalize("NFKC").toLowerCase());
    return fields.some(
      (field) => field.includes(needle) || field.replace(/[_\s]+/g, "").includes(compactNeedle),
    );
  });
}
