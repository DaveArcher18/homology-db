/**
 * Shared condition-to-SQL translation for `/api/query` and MCP queries.
 *
 * A query is a list of conditions, ANDed. Each condition becomes one EXISTS, so a
 * combined query is still one statement and one D1 read. The URL spelling lives
 * in `lib/conditions.ts`, shared with the form.
 */

import {
  theoryForCoefficient,
  theoryForPrime,
  type Condition,
} from "./conditions.ts";

const MAX_LIMIT = 200;
const DEFAULT_LIMIT = 200;

export function parseLimit(value: string | null): number {
  if (value === null || value.trim() === "") return DEFAULT_LIMIT;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return DEFAULT_LIMIT;
  return Math.min(Math.max(Math.round(parsed), 1), MAX_LIMIT);
}

/**
 * "Has an element of order n" is `n` dividing the exponent, not `n` dividing one
 * summand order: for Z/2 ⊕ Z/3 those differ at n = 6.
 */
export function conditionSql(condition: Condition): { sql: string; params: unknown[] } {
  if (condition.kind === "torsion") {
    const params: unknown[] = ["HZ", condition.variant, condition.n];
    let sql =
      "EXISTS (SELECT 1 FROM groups g WHERE g.space_id = s.id " +
      "AND g.theory_id = ? AND g.variant = ? " +
      "AND g.exponent > 0 AND g.exponent % ? = 0";
    if (condition.degree !== null) {
      sql += " AND g.degree = ?";
      params.push(condition.degree);
    }
    return { sql: sql + ")", params };
  }

  if (condition.kind === "group") {
    // A group is its rank plus its invariant factors; `torsion_key` is those
    // factors ascending and joined, so one equality is exact up to isomorphism.
    const params: unknown[] = [
      theoryForCoefficient(condition.coefficient),
      condition.variant,
    ];
    let sql =
      "EXISTS (SELECT 1 FROM groups g WHERE g.space_id = s.id " +
      "AND g.theory_id = ? AND g.variant = ?";
    if (condition.degree !== null) {
      sql += " AND g.degree = ?";
      params.push(condition.degree);
    }
    sql += " AND g.rank = ? AND g.torsion_key = ?";
    params.push(condition.rank, condition.orders.join(","));
    return { sql: sql + ")", params };
  }

  if (condition.kind === "characteristic") {
    // Only closed manifolds over F_2 carry these rows; absence stays unknown.
    const kind = condition.field === "w" ? "stiefel_whitney" : "wu";
    const test = condition.state === "zero" ? "= '[]'" : "<> '[]'";
    return {
      sql:
        "EXISTS (SELECT 1 FROM characteristic_classes c WHERE c.space_id = s.id " +
        "AND c.theory_id = 'HF_2' AND c.kind = ? AND c.degree = ? " +
        `AND c.terms ${test})`,
      params: [kind, condition.degree],
    };
  }

  if (condition.kind === "homotopy") {
    // Stored rows only: a theorem claim is never a query predicate.
    const base =
      "EXISTS (SELECT 1 FROM homotopy_degrees h WHERE h.space_id = s.id " +
      "AND h.degree = ?";
    if (condition.state === "nfg") {
      return {
        sql: base + " AND h.status = 'not_finitely_generated')",
        params: [condition.degree],
      };
    }
    if (condition.state === "zero") {
      return {
        sql:
          base +
          " AND h.status IN ('computed','known_by_theorem','vanishing_by_theorem')" +
          " AND h.free_rank = 0 AND COALESCE((SELECT group_concat(value, ',')" +
          " FROM json_each(h.torsion)), '') = '')",
        params: [condition.degree],
      };
    }
    const groupId = condition.groupId ?? "";
    if (groupId.startsWith("named:")) {
      return {
        sql: base + " AND h.group_id = ?)",
        params: [condition.degree, groupId],
      };
    }
    const match = /^abelian:(\d+):(.*)$/.exec(groupId);
    if (!match) return { sql: "0", params: [] };
    const orders = match[2] === "" ? [] : match[2].split("+");
    return {
      sql:
        base +
        " AND h.group_id IS NULL AND h.free_rank = ?" +
        " AND COALESCE((SELECT group_concat(value, ',') FROM json_each(h.torsion)), '') = ?)",
      params: [condition.degree, Number(match[1]), orders.join(",")],
    };
  }

  // "There is a class in H^i whose image under this operation is non-zero."
  const params: unknown[] = [
    theoryForPrime(condition.prime),
    condition.op,
    condition.power,
  ];
  let sql =
    "EXISTS (SELECT 1 FROM steenrod_actions a WHERE a.space_id = s.id " +
    "AND a.theory_id = ? AND a.op = ? AND a.power = ?";
  if (condition.degree !== null) {
    sql += " AND a.source_degree = ?";
    params.push(condition.degree);
  }
  sql += " AND json_array_length(a.terms) > 0";
  return { sql: sql + ")", params };
}

export function buildQuery(
  conditions: Condition[],
  limit: number,
  offset: number,
): { sql: string; params: unknown[] } {
  const params: unknown[] = [];
  const clauses = conditions.map((condition) => {
    const built = conditionSql(condition);
    params.push(...built.params);
    return built.sql;
  });
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "WHERE 0";
  const sql =
    `SELECT DISTINCT s.id, s.name, s.kind, m.slug FROM spaces s ` +
    "LEFT JOIN space_metadata m ON m.space_id = s.id " +
    `${where} ORDER BY s.name, s.id LIMIT ? OFFSET ?`;
  params.push(limit, offset);
  return { sql, params };
}
