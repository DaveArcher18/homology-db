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
