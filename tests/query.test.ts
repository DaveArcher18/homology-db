import assert from "node:assert/strict";
import test from "node:test";
import { buildQuery, conditionSql, parseLimit } from "../lib/query.ts";
import type { TorsionCondition } from "../lib/conditions.ts";
import worker, { type Env } from "../worker/index.ts";

const torsion: TorsionCondition = {
  kind: "torsion",
  coefficient: "Z",
  variant: "cohomology",
  degree: 2,
  n: 2,
};

test("torsion tests the exponent, not one summand", () => {
  const { sql, params } = conditionSql(torsion);
  assert.match(sql, /g\.theory_id = \?/);
  assert.match(sql, /g\.variant = \?/);
  assert.match(sql, /g\.exponent > 0/);
  assert.match(sql, /g\.exponent % \? = 0/);
  assert.match(sql, /g\.degree = \?/);
  assert.deepEqual(params, ["HZ", "cohomology", 2, 2]);
});

test("a blank degree is left out of the statement", () => {
  const { sql, params } = conditionSql({ ...torsion, degree: null });
  assert.doesNotMatch(sql, /g\.degree = \?/);
  assert.deepEqual(params, ["HZ", "cohomology", 2]);
});

test("conditions are ANDed into one statement", () => {
  const { sql, params } = buildQuery(
    [torsion, { ...torsion, variant: "homology", degree: 4, n: 3 }],
    50,
    0,
  );
  assert.equal((sql.match(/EXISTS/g) ?? []).length, 2);
  assert.match(sql, /AND EXISTS/);
  assert.match(sql, /SELECT DISTINCT s\.id, s\.name, s\.kind, m\.slug FROM spaces s/);
  assert.match(sql, /LEFT JOIN space_metadata m ON m\.space_id = s\.id/);
  assert.match(sql, /ORDER BY s\.name, s\.id LIMIT \? OFFSET \?/);
  assert.deepEqual(params.slice(-2), [50, 0]);
  assert.deepEqual(params.slice(0, 4), ["HZ", "cohomology", 2, 2]);
  assert.deepEqual(params.slice(4, 8), ["HZ", "homology", 3, 4]);
});

test("a group condition compares rank and the invariant factors", () => {
  const { sql, params } = conditionSql({
    kind: "group", coefficient: "F2", variant: "cohomology", degree: 2,
    rank: 1, orders: [],
  });
  assert.match(sql, /g\.theory_id = \?/);
  assert.match(sql, /g\.rank = \?/);
  assert.match(sql, /g\.torsion_key = \?/);
  assert.deepEqual(params, ["HF_2", "cohomology", 2, 1, ""]);
});

test("a Steenrod condition asks for a non-zero image", () => {
  const { sql, params } = conditionSql({
    kind: "steenrod", prime: 2, op: "Sq", power: 2, degree: 2,
  });
  assert.match(sql, /FROM steenrod_actions a/);
  assert.match(sql, /a\.op = \?/);
  assert.match(sql, /a\.power = \?/);
  assert.match(sql, /a\.source_degree = \?/);
  assert.match(sql, /json_array_length\(a\.terms\) > 0/);
  assert.deepEqual(params, ["HF_2", "Sq", 2, 2]);
});

test("an empty query matches nothing rather than everything", () => {
  const { sql, params } = buildQuery([], 50, 0);
  assert.match(sql, /WHERE 0/);
  assert.deepEqual(params, [50, 0]);
});

test("a non-zero offset appears in the statement and params", () => {
  const { sql, params } = buildQuery([torsion], 25, 75);
  assert.match(sql, /LIMIT \? OFFSET \?/);
  assert.deepEqual(params.slice(-2), [25, 75]);
});

test("a missing limit is the default, not one", () => {
  assert.equal(parseLimit(null), 200);
  assert.equal(parseLimit(""), 200);
  assert.equal(parseLimit("0"), 1);
  assert.equal(parseLimit("9999"), 200);
  assert.equal(parseLimit("12.6"), 13);
});

test("a characteristic class condition tests a stored zero or non-zero row", () => {
  const zero = conditionSql({
    kind: "characteristic", field: "w", degree: 2, state: "zero",
  });
  assert.match(zero.sql, /FROM characteristic_classes c/);
  assert.match(zero.sql, /c\.kind = \?/);
  assert.match(zero.sql, /c\.degree = \?/);
  assert.match(zero.sql, /c\.terms = '\[\]'/);
  assert.deepEqual(zero.params, ["stiefel_whitney", 2]);

  const nonzero = conditionSql({
    kind: "characteristic", field: "v", degree: 3, state: "nonzero",
  });
  assert.match(nonzero.sql, /c\.terms <> '\[\]'/);
  assert.deepEqual(nonzero.params, ["wu", 3]);
});

test("homotopy queries read stored rows, not theorem claims", () => {
  const zero = conditionSql({
    kind: "homotopy", degree: 4, state: "zero", groupId: null,
  });
  assert.match(zero.sql, /FROM homotopy_degrees h/);
  assert.match(zero.sql, /h\.free_rank = 0/);
  assert.match(zero.sql, /group_concat/);
  assert.deepEqual(zero.params, [4]);

  const nfg = conditionSql({
    kind: "homotopy", degree: 4, state: "nfg", groupId: null,
  });
  assert.match(nfg.sql, /h\.status = 'not_finitely_generated'/);

  const abelian = conditionSql({
    kind: "homotopy", degree: 4, state: "group", groupId: "abelian:0:2",
  });
  assert.match(abelian.sql, /h\.free_rank = \?/);
  assert.deepEqual(abelian.params, [4, 0, "2"]);

  const named = conditionSql({
    kind: "homotopy", degree: 1, state: "group", groupId: "named:free-4",
  });
  assert.match(named.sql, /h\.group_id = \?/);
  assert.deepEqual(named.params, [1, "named:free-4"]);
});

test("the query route runs the shared statement and keeps its response", async () => {
  const calls: { sql: string; params: unknown[] }[] = [];
  const row = { id: 7, name: "CP^2", kind: "space", slug: "cp-2" };
  const db = {
    prepare: (sql: string) => ({
      bind: (...params: unknown[]) => ({
        all: async () => {
          calls.push({ sql, params });
          return { results: [row] };
        },
      }),
    }),
  };
  const response = await worker.fetch(
    new Request("https://example.test/api/query?c=torsion,Z,cohomology,2,2"),
    { DB: db } as unknown as Env,
  );
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "public, max-age=60");
  assert.deepEqual(await response.json(), {
    results: [{ id: 7, name: "CP^2", kind: "space" }],
  });
  assert.equal(calls.length, 1);
  assert.match(calls[0].sql, /LIMIT \? OFFSET \?/);
  assert.deepEqual(calls[0].params.slice(-2), [200, 0]);
});

test("an empty or invalid query is rejected before the database is read", async () => {
  let touched = 0;
  const env = {
    DB: {
      prepare: () => {
        touched += 1;
        throw new Error("DB read");
      },
    },
  } as unknown as Env;
  for (const path of ["/api/query", "/api/query?c=bad,thing"]) {
    const response = await worker.fetch(
      new Request(`https://example.test${path}`),
      env,
    );
    assert.equal(response.status, 400);
    assert.ok("error" in (await response.json()));
  }
  assert.equal(touched, 0);
});
