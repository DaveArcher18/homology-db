import { groupText, groupToTeX, subscriptDigits } from "./format.ts";

export type HomotopyDegree = {
  status: string;
  group?: { free_rank: number; torsion: (number | string)[] };
  group_id?: string | null;
  reason?: string;
  limit?: string;
  source_rows?: {
    space_id: string;
    name?: string;
    name_tex?: string | null;
    component_index: number;
    degree: number;
    degree_shift: number;
  }[];
  detail?: Record<string, unknown>;
  method?: string;
  checks?: unknown;
};

export type HomotopyRoute = {
  kind?: string;
  name?: string;
  theorem?: string;
  citation?: string;
  reason?: string;
  applies?: string;
  degrees?: [number, number];
  theorem_id?: string | null;
  supporting_theorem_ids?: string[];
  carry_over?: {
    theorem?: string;
    citation?: string;
    applies?: string;
    degrees?: [number, number];
    degree_shift?: number;
    sources?: string[];
  };
};

export type HomotopyComponent = {
  index: number;
  degrees: Record<string, HomotopyDegree>;
};

export type Homotopy = {
  schema: string;
  degrees: [number, number];
  route: HomotopyRoute;
  components: HomotopyComponent[];
  pi1?: {
    outcome?: string;
    group_id?: string | null;
    group?: {
      id: string;
      name: string;
      kind: string;
      free_rank?: number | null;
      torsion?: (number | string)[] | null;
      generators?: string[] | null;
      relations?: string[] | null;
      factors?: string[] | null;
      citation?: string;
      locator?: string;
    } | null;
    certificate_sha256?: string | null;
    abelianizations?: {
      index: number;
      abelianization?: { free_rank: number; torsion: (number | string)[] };
    }[];
  } | null;
  model?: { r: number; q: number; facets_sha256: string } | null;
  provenance?: {
    generator?: string;
    values_from?: string;
    kenzo_commits?: string[];
    runs?: { started?: string; ended?: string; end?: string; run?: string }[];
    teocalli?: {
      commit?: string;
      julia?: string;
      model?: string;
      route?: string;
      packages?: Record<string, string>;
    };
  } | null;
  source?: unknown;
};

export type TheoremRef = {
  id: string;
  name: string;
  statement: string;
  citation?: string | null;
  locator?: string | null;
  corollary?: string;
  checked_by_us?: boolean;
  scope?: string;
};

export type Claim = {
  label: "Zero" | "Not finitely generated" | "Isomorphic to";
  from: number;
  to: number | null;
  theorem: TheoremRef | null;
};

export function theoremOf(
  route: HomotopyRoute,
  theorems: TheoremRef[],
): TheoremRef | null {
  if (!route.theorem_id) return null;
  return theorems.find((theorem) => theorem.id === route.theorem_id) ?? null;
}

export function claimsOf(route: HomotopyRoute, theorem: TheoremRef | null): Claim[] {
  const bounds = route.carry_over?.degrees;
  if (route.kind === "vanishing") {
    return [{ label: "Zero", from: 2, to: null, theorem }];
  }
  if (route.kind === "nfg") {
    return [{ label: "Not finitely generated", from: 2, to: null, theorem }];
  }
  if (route.carry_over || route.kind === "carry" || route.kind === "model") {
    return [
      {
        label: "Isomorphic to",
        from: bounds?.[0] ?? 2,
        to: bounds?.[1] ?? null,
        theorem,
      },
    ];
  }
  return [];
}

const STATUS_TEXT: Record<string, string> = {
  computed: "computed",
  known_by_theorem: "known by theorem",
  vanishing_by_theorem: "zero by theorem",
  not_finitely_generated: "not finitely generated",
  over_budget: "not computed",
  not_computed: "not computed",
};

export function statusText(status: string): string {
  return STATUS_TEXT[status] ?? status.replaceAll("_", " ");
}

const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

export function piLabel(degree: number | string): string {
  return `π${String(degree).replace(/\d/g, (digit) => SUBSCRIPT[Number(digit)] ?? digit)}`;
}

function compressRanges(degrees: Set<number>): string {
  const sorted = [...degrees].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let index = 0; index < sorted.length; ) {
    let end = index;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end += 1;
    parts.push(
      end === index
        ? piLabel(sorted[index])
        : `${piLabel(sorted[index])}–${piLabel(sorted[end])}`,
    );
    index = end + 1;
  }
  return parts.join(", ");
}

/** Visible coverage line for the homotopy table: only known degrees, by provenance kind. */
export function homotopyCoverage(homotopy: Homotopy): string {
  const computed = new Set<number>();
  const byTheorem = new Set<number>();
  for (const component of homotopy.components) {
    for (const [degree, entry] of Object.entries(component.degrees)) {
      const value = Number(degree);
      if (entry.status === "computed") computed.add(value);
      else if (
        entry.status === "known_by_theorem" ||
        entry.status === "vanishing_by_theorem" ||
        entry.status === "not_finitely_generated"
      ) {
        byTheorem.add(value);
      }
    }
  }
  const parts: string[] = [];
  if (computed.size > 0) parts.push(`computed for ${compressRanges(computed)}`);
  if (byTheorem.size > 0) parts.push(`known by theorem for ${compressRanges(byTheorem)}`);
  if (parts.length === 0) return "No homotopy groups recorded.";
  return `${parts.join("; ")}.`;
}

export function groupOf(entry: HomotopyDegree): string | null {
  if (!entry.group) return null;
  return groupText(entry.group.free_rank, entry.group.torsion.map(String), "HZ");
}

export function groupNameToTeX(name: string): string {
  let s = name;
  s = s.replace(/F_(\d+)/g, "F_{$1}");
  s = s.replace(/Z\/(\d+)/g, "\\mathbb{Z}/$1");
  s = s.replace(/Z\^(\d+)/g, "\\mathbb{Z}^{$1}");
  s = s.replace(/\bZ\b/g, "\\mathbb{Z}");
  s = s.replace(/\bQ\b/g, "\\mathbb{Q}");
  s = s.replace(/pi_(\d+)/g, "\\pi_{$1}");
  s = s.replace(/Sigma_(\d+)/g, "\\Sigma_{$1}");
  s = s.replace(/N_(\d+)/g, "N_{$1}");
  return s;
}

export function groupNameToPlain(name: string): string {
  let s = name;
  s = s.replace(/F_(\d+)/g, (_, n: string) => `F${subscriptDigits(n)}`);
  s = s.replace(/Z\/(\d+)/g, "ℤ/$1");
  s = s.replace(/\bZ\b/g, "ℤ");
  s = s.replace(/\bQ\b/g, "ℚ");
  s = s.replace(/pi_(\d+)/g, (_, n: string) => `π${subscriptDigits(n)}`);
  s = s.replace(/Sigma_(\d+)/g, (_, n: string) => `Σ${subscriptDigits(n)}`);
  s = s.replace(/N_(\d+)/g, (_, n: string) => `N${subscriptDigits(n)}`);
  return s;
}

export function pi1ToTeX(pi1: NonNullable<Homotopy["pi1"]>): string {
  if (pi1.group) {
    if (
      pi1.group.kind === "abelian" &&
      pi1.group.free_rank != null &&
      pi1.group.torsion != null
    ) {
      return `\\pi_{1} \\cong ${groupToTeX(pi1.group.free_rank, pi1.group.torsion.map(String), "HZ")}`;
    }
    return `\\pi_{1} \\cong ${groupNameToTeX(pi1.group.name)}`;
  }
  if (pi1.outcome === "trivial") return "\\pi_{1} = 1";
  if (pi1.outcome !== "nontrivial") return "\\pi_{1}\\text{ not recorded}";
  const abelianization = pi1.abelianizations?.[0]?.abelianization;
  if (!abelianization) return "\\pi_{1}\\text{ non-trivial}";
  return `\\pi_{1}\\text{ non-trivial} \\cdot H_{1} = ${groupToTeX(
    abelianization.free_rank,
    abelianization.torsion.map(String),
    "HZ",
  )}`;
}

export function pi1Text(pi1: NonNullable<Homotopy["pi1"]>): string {
  if (pi1.group) {
    if (
      pi1.group.kind === "abelian" &&
      pi1.group.free_rank != null &&
      pi1.group.torsion != null
    ) {
      return `π₁ ≅ ${groupText(pi1.group.free_rank, pi1.group.torsion.map(String), "HZ")}`;
    }
    return `π₁ ≅ ${groupNameToPlain(pi1.group.name)}`;
  }
  if (pi1.outcome === "trivial") return "π₁ = 1";
  if (pi1.outcome !== "nontrivial") return "π₁ not recorded";
  const abelianization = pi1.abelianizations?.[0]?.abelianization;
  if (!abelianization) return "π₁ non-trivial";
  const text = groupText(
    abelianization.free_rank,
    abelianization.torsion.map(String),
    "HZ",
  );
  return `π₁ non-trivial · H₁ = ${text}`;
}
