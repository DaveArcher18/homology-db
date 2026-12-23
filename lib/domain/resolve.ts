import { DomainError, normalizeName, type AtlasAdapter, type ResolveResult, type SpaceRef, type SpaceRecord } from "./types.ts";
function refOf(space: SpaceRecord | SpaceRef): SpaceRef {
  return { id: space.id, name: space.name, display_name: space.display_name, name_tex: space.name_tex, canonical_url: space.canonical_url };
}
export async function resolveSpaceQuery(adapter: AtlasAdapter, query: string): Promise<ResolveResult> {
  const exact = await adapter.getSpace(query);
  if (exact) return { status: "resolved", match: "id", space: refOf(exact) };
  const normalized = normalizeName(query);
  if (normalized) {
    const [nameMatches, aliasMatches] = await Promise.all([
      adapter.findSpacesByNormalizedName(normalized), adapter.findSpacesByNormalizedAlias(normalized),
    ]);
    const candidates = new Map<string, { space: SpaceRef; byName: boolean }>();
    for (const space of nameMatches) candidates.set(space.id, { space: refOf(space), byName: true });
    for (const space of aliasMatches) if (!candidates.has(space.id)) candidates.set(space.id, { space: refOf(space), byName: false });
    const ordered = [...candidates.values()].sort((a, b) => a.space.id < b.space.id ? -1 : a.space.id > b.space.id ? 1 : 0);
    if (ordered.length === 1) return { status: "resolved", match: ordered[0].byName ? "name" : "alias", space: ordered[0].space };
    if (ordered.length > 1) return { status: "ambiguous", query, candidates: ordered.map((entry) => entry.space) };
  }
  return { status: "not_found", query };
}
export async function requireSpaceRef(adapter: AtlasAdapter, subject: string): Promise<SpaceRef> {
  const result = await resolveSpaceQuery(adapter, subject);
  if (result.status === "resolved") return result.space;
  if (result.status === "ambiguous") {
    throw new DomainError("subject_ambiguous", "Subject matches multiple spaces", { candidates: result.candidates });
  }
  throw new DomainError("subject_not_found", `No space matches subject: ${subject}`);
}
