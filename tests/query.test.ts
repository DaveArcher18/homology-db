import assert from "node:assert/strict";
import test from "node:test";
import { buildQuery, conditionSql, parseLimit } from "../worker/index.ts";
import type { TorsionCondition } from "../lib/conditions.ts";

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
  );
  assert.equal((sql.match(/EXISTS/g) ?? []).length, 2);
  assert.match(sql, /AND EXISTS/);
  assert.match(sql, /ORDER BY s\.name, s\.id LIMIT \?/);
  assert.equal(params.at(-1), 50);
  assert.deepEqual(params.slice(0, 4), ["HZ", "cohomology", 2, 2]);
  assert.deepEqual(params.slice(4, 8), ["HZ", "homology", 3, 4]);
});

test("an empty query matches nothing rather than everything", () => {
  const { sql, params } = buildQuery([], 50);
  assert.match(sql, /WHERE 0/);
  assert.deepEqual(params, [50]);
});

test("a missing limit is the default, not one", () => {
  assert.equal(parseLimit(null), 200);
  assert.equal(parseLimit(""), 200);
  assert.equal(parseLimit("0"), 1);
  assert.equal(parseLimit("9999"), 200);
  assert.equal(parseLimit("12.6"), 13);
});
