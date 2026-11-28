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
  first<T = Record<string, unknown>>(): Promise<T | null>;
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
  const positive = (name: string): number | undefined => {
    const value = number(name);
    return value !== undefined && value > 0 ? value : undefined;
  };
  const theory = url.searchParams.get("theory") ?? undefined;
  const variant = url.searchParams.get("variant") ?? undefined;
  const has = url.searchParams.get("has") ?? undefined;
  // A degree with no exponent is not a Steenrod condition; the form says so, and
  // ignoring it here keeps the API honest for clients that send it alone.
  const sqPower = positive("sq_power");
  return {
    theory: theory && THEORIES.includes(theory) ? theory : undefined,
    variant: variant && VARIANTS.includes(variant) ? variant : undefined,
    degree_min: number("degree_min"),
    degree_max: number("degree_max"),
    min_rank: number("min_rank"),
    torsion_multiple_of: positive("torsion_multiple_of"),
    vanishes_above: number("vanishes_above"),
    has: has === "ring" || has === "steenrod" ? has : undefined,
    sq_power: sqPower,
    sq_degree: sqPower === undefined ? undefined : number("sq_degree"),
    limit: Math.min(Math.max(Math.round(number("limit") ?? 50), 1), 200),
  };
}

/**
 * Build one SQL statement from a fixed grammar. Every fragment is a constant; the
 * only interpolated values are bound parameters. There is no query language here,
 * which is the point: the filter set is the interface.
 *
 * Two kinds of filter share this statement.
 *
 * Same-group filters — theory, variant, degree range, minimum rank, torsion and
 * the vanishing bound — all have to hold of ONE `groups` row. They force the join,
 * and the torsion and coverage subqueries are correlated to that row's key, not
 * merely to the space. Without the correlation "2-torsion in degree 4" was
 * satisfied by 2-torsion in degree 7, by another theory, or by the other variant.
 *
 * Space-level filters — `has=ring`, `has=steenrod` and the Sq condition — describe
 * the space. `has` still names a structure record, and a record belongs to one
 * theory, so it follows `g.theory_id` when a theory is selected; with no theory
 * selected, any theory's record will do.
 *
 * The Sq clause is the exception: `Sq` is an operation in mod-2 cohomology only
 * (`steenrod_actions` stores `op = 'Sq'` for HF_2 alone, and coverage forces the
 * Steenrod module to `variant = 'cohomology'`). It therefore asks about the space,
 * not about the group row, and it references neither `g.theory_id` nor
 * `g.variant`. Consequence, stated on the form: `variant=homology` together with
 * an Sq filter is not a contradiction — it means "a space with that homology group
 * whose cohomology also has a non-zero Sq^k". Returning nothing would invent a
 * contradiction the query does not have.
 */
export function buildQuery(filters: Filter): { sql: string; params: unknown[] } {
  const where: string[] = [];
  const params: unknown[] = [];

  const wantsGroups =
    filters.theory !== undefined ||
    filters.variant !== undefined ||
    filters.degree_min !== undefined ||
    filters.degree_max !== undefined ||
    filters.min_rank !== undefined ||
    filters.torsion_multiple_of !== undefined ||
    filters.vanishes_above !== undefined;

  if (wantsGroups) {
    if (filters.theory) { where.push("g.theory_id = ?"); params.push(filters.theory); }
    if (filters.variant) { where.push("g.variant = ?"); params.push(filters.variant); }
    if (filters.degree_min !== undefined) { where.push("g.degree >= ?"); params.push(filters.degree_min); }
    if (filters.degree_max !== undefined) { where.push("g.degree <= ?"); params.push(filters.degree_max); }
    if (filters.min_rank !== undefined) { where.push("g.rank >= ?"); params.push(filters.min_rank); }
    // Torsion of the same group: same space, theory, variant and degree. The
    // torsion table has no row of its own for "no torsion", so this is only ever a
    // positive claim; a group without a matching row is not asserted to be zero.
    if (filters.torsion_multiple_of !== undefined) {
      where.push(
        "EXISTS (SELECT 1 FROM group_torsion t WHERE t.space_id = g.space_id " +
          "AND t.theory_id = g.theory_id AND t.variant = g.variant " +
          "AND t.degree = g.degree AND t.order_value % ? = 0)",
      );
      params.push(filters.torsion_multiple_of);
    }
    // The coverage claim for that same theory and variant. Only a row whose kind
    // claims vanishing is a vanishing claim: `complete` and `periodic` rows carry no
    // bound, and a NULL `vanishes_above` does not match, because absence is unknown
    // rather than zero.
    if (filters.vanishes_above !== undefined) {
      where.push(
        "EXISTS (SELECT 1 FROM coverage c WHERE c.space_id = g.space_id " +
          "AND c.theory_id = g.theory_id AND c.variant = g.variant " +
          "AND c.aspect = 'groups' AND c.kind = 'vanishes_above' " +
          "AND c.vanishes_above <= ?)",
      );
      params.push(filters.vanishes_above);
    }
  }

  // Ring and Steenrod-module records are cohomology records for one theory, so a
  // selected theory narrows them to that theory's record.
  if (filters.has === "ring") {
    where.push(
      "EXISTS (SELECT 1 FROM rings r WHERE r.space_id = s.id" +
        (filters.theory ? " AND r.theory_id = g.theory_id" : "") + ")",
    );
  }
  if (filters.has === "steenrod") {
    where.push(
      "EXISTS (SELECT 1 FROM steenrod_modules m WHERE m.space_id = s.id" +
        (filters.theory ? " AND m.theory_id = g.theory_id" : "") + ")",
    );
  }
  if (filters.sq_power !== undefined) {
    where.push(
      "EXISTS (SELECT 1 FROM steenrod_actions a WHERE a.space_id = s.id " +
        "AND a.op = 'Sq' AND a.power = ? AND json_array_length(a.terms) > 0" +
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
    `${clause} ORDER BY s.name, s.id LIMIT ?`;
  params.push(filters.limit ?? 50);
  return { sql, params };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      // The corpus hash is written at import. An older database has no meta
      // table, which is a state worth reporting rather than an error.
      try {
        const row = await env.DB.prepare(
          "SELECT value FROM meta WHERE key = 'corpus_sha256'",
        ).first<{ value: string }>();
        return Response.json({ ok: true, corpus_sha256: row?.value ?? null });
      } catch {
        return Response.json({ ok: true, corpus_sha256: null });
      }
    }

    if (url.pathname === "/api/query") {
      const filters = parseFilters(url);
      const { sql, params } = buildQuery(filters);
      const { results } = await env.DB.prepare(sql).bind(...params).all();
      return Response.json(
        { filters, results },
        { headers: { "Cache-Control": "public, max-age=60" } },
      );
    }

    return new Response("Not found", { status: 404 });
  },
};
