import { groupText } from "./format";

export type HomotopyDegree = {
  status: string;
  group?: { free_rank: number; torsion: (number | string)[] };
  group_id?: string | null;
  reason?: string;
  limit?: string;
  source_rows?: {
    space_id: string;
    name?: string;
    component_index: number;
    degree: number;
    degree_shift: number;
  }[];
  detail?: Record<string, unknown>;
};

export type HomotopyRoute = {
  kind?: string;
  name?: string;
  theorem?: string;
  citation?: string;
  reason?: string;
  applies?: string;
  degrees?: [number, number];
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
};

export type TheoremRef = {
  key: string;
  name: string;
  statement: string;
  citation?: string;
};

export type Claim = {
  label: "Zero" | "Not finitely generated" | "Isomorphic to";
  from: number;
  to: number | null;
  theorem: TheoremRef | null;
};

/** A stable, human-readable anchor. The same function runs on every page. */
export function theoremKey(statement: string, citation?: string): string {
  const text = `${statement}\n${citation ?? ""}`;
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return `t-${(hash >>> 0).toString(36)}`;
}

export function theoremOf(route: HomotopyRoute): TheoremRef | null {
  const carry = route.carry_over;
  const statement = carry?.theorem ?? route.theorem;
  if (!statement) return null;
  const citation = carry?.citation ?? route.citation;
  return {
    key: theoremKey(statement, citation),
    name:
      carry && route.kind !== "carry"
        ? "Carry-over"
        : route.name ?? route.kind ?? "theorem",
    statement,
    citation,
  };
}

export function claimsOf(route: HomotopyRoute): Claim[] {
  const theorem = theoremOf(route);
  const carry = route.carry_over;
  const bounds = carry?.degrees;
  if (route.kind === "vanishing") {
    return [{ label: "Zero", from: 2, to: null, theorem }];
  }
  if (route.kind === "nfg") {
    return [{ label: "Not finitely generated", from: 2, to: null, theorem }];
  }
  if (carry || route.kind === "carry" || route.kind === "model") {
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

export function groupOf(entry: HomotopyDegree): string | null {
  if (!entry.group) return null;
  return groupText(entry.group.free_rank, entry.group.torsion.map(String), "HZ");
}

export function pi1Text(pi1: NonNullable<Homotopy["pi1"]>): string {
  if (pi1.group) return `π₁ ≅ ${pi1.group.name}`;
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
