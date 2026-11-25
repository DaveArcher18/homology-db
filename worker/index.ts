/**
 * The only runtime database access in the project.
 *
 * Static pages are rendered from the corpus at build time, so browsing costs no
 * D1 reads. This Worker exists for structured search: "find a space with these
 * properties", which cannot be answered from a pre-rendered page.
 */

/** Minimal D1 surface, so the worker typechecks without the Workers types package. */
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}
interface D1Database {
  prepare(sql: string): D1Statement;
}

export interface Env {
  DB: D1Database;
}

type Filter = {
  theory?: string;
  variant?: string;
  degree_min?: number;
  degree_max?: number;
  min_rank?: number;
  torsion_multiple_of?: number;
  vanishes_above?: number;
  has?: "ring" | "steenrod";
  sq_power?: number;
  sq_degree?: number;
  limit?: number;
};

const THEORIES = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"];
const VARIANTS = ["homology", "cohomology"];

export function parseFilters(url: URL): Filter {
  const number = (name: string): number | undefined => {
    const value = url.searchParams.get(name);
    if (value === null || value === "") return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : undefined;
  };
  const theory = url.searchParams.get("theory") ?? undefined;
  const variant = url.searchParams.get("variant") ?? undefined;
  const has = url.searchParams.get("has") ?? undefined;
  return {
    theory: theory && THEORIES.includes(theory) ? theory : undefined,
    variant: variant && VARIANTS.includes(variant) ? variant : undefined,
    degree_min: number("degree_min"),
    degree_max: number("degree_max"),
    min_rank: number("min_rank"),
    torsion_multiple_of: number("torsion_multiple_of"),
    vanishes_above: number("vanishes_above"),
    has: has === "ring" || has === "steenrod" ? has : undefined,
    sq_power: number("sq_power"),
    sq_degree: number("sq_degree"),
    limit: Math.min(Math.max(Math.round(number("limit") ?? 50), 1), 200),
  };
}

/**
 * Build one SQL statement from a fixed grammar. Every fragment is a constant; the
 * only interpolated values are bound parameters. There is no query language here,
 * which is the point: the filter set is the interface.
 */
export function buildQuery(filters: Filter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];

  const wantsGroups =
    filters.theory !== undefined ||
    filters.variant !== undefined ||
    filters.degree_min !== undefined ||
    filters.degree_max !== undefined ||
    filters.min_rank !== undefined;

  if (wantsGroups) {
    if (filters.theory) { where.push("g.theory_id = ?"); params.push(filters.theory); }
    if (filters.variant) { where.push("g.variant = ?"); params.push(filters.variant); }
    if (filters.degree_min !== undefined) { where.push("g.degree >= ?"); params.push(filters.degree_min); }
    if (filters.degree_max !== undefined) { where.push("g.degree <= ?"); params.push(filters.degree_max); }
    if (filters.min_rank !== undefined) { where.push("g.rank >= ?"); params.push(filters.min_rank); }
  }
  if (filters.torsion_multiple_of !== undefined) {
    where.push(
      "EXISTS (SELECT 1 FROM group_torsion t WHERE t.space_id = s.id " +
        "AND t.order_value % ? = 0)",
    );
    params.push(filters.torsion_multiple_of);
  }
  if (filters.vanishes_above !== undefined) {
    where.push(
      "EXISTS (SELECT 1 FROM coverage c WHERE c.space_id = s.id " +
        "AND c.aspect = 'groups' AND c.vanishes_above <= ?)",
    );
    params.push(filters.vanishes_above);
  }
  if (filters.has === "ring") {
    where.push("EXISTS (SELECT 1 FROM rings r WHERE r.space_id = s.id)");
  }
  if (filters.has === "steenrod") {
    where.push("EXISTS (SELECT 1 FROM steenrod_modules m WHERE m.space_id = s.id)");
  }
  if (filters.sq_power !== undefined) {
    where.push(
      "EXISTS (SELECT 1 FROM steenrod_actions a WHERE a.space_id = s.id " +
        "AND a.op = 'Sq' AND a.power = ? AND a.terms <> '[]'" +
        (filters.sq_degree !== undefined ? " AND a.source_degree = ?" : "") +
        ")",
    );
    params.push(filters.sq_power);
    if (filters.sq_degree !== undefined) params.push(filters.sq_degree);
  }

  const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const sql =
    `SELECT DISTINCT s.id, s.name, s.kind FROM spaces s ` +
    (wantsGroups ? `JOIN groups g ON g.space_id = s.id ` : "") +
    `${clause} ORDER BY s.name LIMIT ?`;
  params.push(filters.limit ?? 50);
  return { sql, params };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      return Response.json({ ok: true });
    }

    if (url.pathname === "/api/query") {
      const filters = parseFilters(url);
      const { sql, params } = buildQuery(filters);
      const { results } = await env.DB.prepare(sql).bind(...params).all();
      return Response.json({ filters, results });
    }

    return new Response("Not found", { status: 404 });
  },
};
