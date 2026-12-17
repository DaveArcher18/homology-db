import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import type { Homotopy, TheoremRef } from "./homotopy";
import { join } from "node:path";

/** The corpus is the display source. D1 is only consulted for structured queries. */
const ROOT = join(process.cwd(), "corpus", "cohomology-tables-v1");

export type GroupRow = { degree: number; group: string; rank: number; torsion: string[] };

export type Computation = {
  engine: string; algorithm_id: string; model_source: string | null; citation: string | null;
  date: string | null; version: string | null; generator?: string; git_commit?: string | null;
  git_dirty?: boolean | null; tools?: Record<string, string> | null;
};

type AlgebraGenerator = { degree: number; label: string; order: string };
type CoefficientClass = { degree: number; classes: string[]; rank: number; torsion: string[]; derivation: string };
type RingProduct = [number, number, number, number, string[]];

export type Theory = {
  provenance?: string;
  computation?: Computation;
  homology?: { euler_characteristic: number | null; degrees: GroupRow[] };
  cohomology?: { complete: boolean | null; degrees: CoefficientClass[] };
  ring?: {
    presentation: string | null;
    algebra_generators: AlgebraGenerator[];
    relations: string[];
    /** [a_degree, a_index, b_degree, b_index, coefficients] */
    products: RingProduct[];
  };
};

export type Operation = [
  op: string, k: number | null, source_degree: number, source_index: number,
  image_degree: number, coefficients: string[],
];

type OperationSlot = { op: string; k: number | null; degree: number; image_degree: number; status: string; reason?: string };
type CharacteristicRow = { degree: number; coefficients: string[] };

export type SteenrodRecord = {
  status: string;
  computation?: Computation;
  closed_manifold: boolean | null;
  method_sha256: string | null;
  criterion_sha256?: string | null;
  checks: { pass: number; fail: number; not_applicable: number };
  slots: OperationSlot[];
  operations: Operation[];
  wu: CharacteristicRow[] | "not_applicable" | null;
  stiefel_whitney: CharacteristicRow[] | "not_applicable" | null;
  provenance: {
    date?: string; fpkernel_version?: string; julia_version?: string;
    git_commit?: string; git_dirty?: boolean; generator?: string;
  };
  upstream_hashes: { ring: string | null; homology: string | null };
};

type Citation = { id: string; title: string; authors?: string[]; year?: number; url?: string; role?: string; locator?: string };

export type Space = {
  schema_version: string;
  id: string;
  slug: string;
  name: string;
  kind: "finite" | "infinite";
  topological_type: string | null;
  name_tex: string | null;
  summary: string | null;
  aliases: string[];
  family: string | null;
  family_label: string | null;
  family_parameter?: number | null;
  tags: string[];
  dimension: number | null;
  catalogue_source: string;
  upstream: {
    label: string;
    match: string;
    complex?: { facets_sha256?: string | null; dimension?: number | null; f_vector?: number[] | null };
    source?: unknown;
  };
  coverage: {
    computed_through_degree?: number; upper_vanishing_starts_at?: number;
    kind?: string; period?: number; detail?: string;
  } | null;
  citations: Citation[];
  theories: Record<string, Theory>;
  steenrod: Record<string, SteenrodRecord>;
  homotopy?: Homotopy;
};

export type Family = { id: string; label: string; count: number };

export type Manifest = {
  schema_version: string;
  source: { repository: string; commit: string; license: string; catalogue: string; catalogue_sha256: string };
  counts: { spaces: number; matched_by_hash: number; matched_by_name: number; theories: number; homotopy_records?: number; pi1_transcriptions?: number; theorems?: number };
  pi1_groups?: { id: string; name: string; kind: string }[];
  theorems?: TheoremRef[];
  unmatched_upstream: string[];
  unmatched_catalogue: string[];
  methods: Record<string, string>;
  criteria: Record<string, string>;
  families: Family[];
};

export type SpaceSummary = {
  slug: string; id: string; name: string; name_tex: string | null;
  family: string | null; family_label: string | null; aliases: string[];
  kind: string; topological_type: string | null; dimension: number | null;
};

let manifestCache: Manifest | null = null;
let slugCache: string[] | null = null;
let corpusHashCache: string | null = null;
const spaceCache = new Map<string, Space>();

export function manifest(): Manifest {
  manifestCache ??= JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8")) as Manifest;
  return manifestCache;
}

export function corpusSha256(): string {
  if (corpusHashCache) return corpusHashCache;
  const digest = createHash("sha256");
  const spaces = join(ROOT, "spaces");
  for (const name of readdirSync(spaces).filter((entry) => entry.endsWith(".json")).sort()) digest.update(`${name.slice(0, -5)}\n${createHash("sha256").update(readFileSync(join(spaces, name))).digest("hex")}\n`);
  digest.update(readFileSync(join(ROOT, "manifest.json")));
  return (corpusHashCache = digest.digest("hex"));
}

export function spaceSlugs(): string[] {
  slugCache ??= readdirSync(join(ROOT, "spaces"))
    .filter((name) => name.endsWith(".json"))
    .map((name) => name.slice(0, -".json".length))
    .sort();
  return slugCache;
}

export function loadSpace(slug: string): Space {
  const cached = spaceCache.get(slug);
  if (cached) return cached;
  const space = JSON.parse(
    readFileSync(join(ROOT, "spaces", `${slug}.json`), "utf8"),
  ) as Space;
  spaceCache.set(slug, space);
  return space;
}

export function spaceIndex(): SpaceSummary[] {
  return spaceSlugs().map((slug) => {
    const space = loadSpace(slug);
    return {
      slug,
      id: space.id,
      name: space.name,
      name_tex: space.name_tex ?? null,
      family: space.family ?? null,
      family_label: space.family_label ?? null,
      aliases: space.aliases ?? [],
      kind: space.kind,
      topological_type: space.topological_type,
      dimension: space.dimension ?? null,
    };
  });
}
