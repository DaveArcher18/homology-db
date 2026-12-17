import assert from "node:assert/strict";
import test from "node:test";
import {
  addCondition,
  conditionText,
  conditionsFromParams,
  encodeCondition,
  parseCondition,
  paramsFromConditions,
  removeCondition,
  type TorsionCondition,
} from "../lib/conditions.ts";

const torsion: TorsionCondition = {
  kind: "torsion",
  coefficient: "Z",
  variant: "cohomology",
  degree: 2,
  n: 2,
};

test("a torsion condition survives the URL spelling", () => {
  assert.equal(encodeCondition(torsion), "torsion,Z,cohomology,2,2");
  assert.deepEqual(parseCondition(encodeCondition(torsion)), torsion);
});

test("a blank degree means any degree", () => {
  const parsed = parseCondition("torsion,Z,homology,,2");
  assert.equal(parsed?.degree, null);
  assert.equal(encodeCondition(parsed!), "torsion,Z,homology,,2");
});

test("a group condition carries rank and sorted invariant factors", () => {
  const parsed = parseCondition("group,Z,homology,1,1,4+2");
  assert.ok(parsed && parsed.kind === "group");
  assert.deepEqual(parsed.orders, [2, 4]);
  assert.equal(encodeCondition(parsed), "group,Z,homology,1,1,2+4");
});

test("a field group has no torsion orders", () => {
  assert.ok(parseCondition("group,F2,cohomology,2,3,"));
  assert.equal(parseCondition("group,F2,cohomology,2,3,2"), null);
  assert.equal(parseCondition("group,Q,homology,,0,")?.kind, "group");
});

test("a Steenrod condition respects the prime", () => {
  assert.ok(parseCondition("steenrod,2,Sq,2,2"));
  assert.ok(parseCondition("steenrod,3,P,1,"));
  assert.ok(parseCondition("steenrod,3,beta,0,2"));
  // Sq is p = 2 only; P and beta are odd p only; beta has no exponent.
  assert.equal(parseCondition("steenrod,3,Sq,2,"), null);
  assert.equal(parseCondition("steenrod,2,P,1,"), null);
  assert.equal(parseCondition("steenrod,3,beta,1,"), null);
  assert.equal(parseCondition("steenrod,2,Sq,0,"), null);
});

test("conditions that cannot mean anything are rejected", () => {
  for (const raw of [
    "torsion,Q,cohomology,2,2",
    "torsion,Z,both,2,2",
    "torsion,Z,cohomology,2,1",
    "torsion,Z,cohomology,2,x",
    "torsion,Z,cohomology,x,2",
    "torsion,Z,cohomology,2",
    "group,Z,homology,1,-1,",
    "group,Z,homology,1,0,1",
    "nonsense",
  ]) {
    assert.equal(parseCondition(raw), null, raw);
  }
});

test("repeated c parameters keep order and report the invalid ones", () => {
  const params = new URLSearchParams(
    "c=torsion,Z,cohomology,2,2&c=nonsense&c=group,Z,homology,,1,2",
  );
  const { conditions, invalid } = conditionsFromParams(params);
  assert.equal(conditions.length, 2);
  assert.deepEqual(invalid, ["nonsense"]);

  const round = paramsFromConditions(conditions);
  assert.deepEqual(round.getAll("c"), [
    "torsion,Z,cohomology,2,2",
    "group,Z,homology,,1,2",
  ]);
});

test("adding the same condition twice does nothing, and removal works", () => {
  const once = addCondition([], torsion);
  assert.equal(once.length, 1);
  assert.equal(addCondition(once, { ...torsion }).length, 1);
  assert.equal(removeCondition(once, encodeCondition(torsion)).length, 0);
});

test("the sentence says what each kind of condition asks", () => {
  assert.equal(conditionText(torsion), "2-torsion in cohomology, in degree 2");
  assert.equal(
    conditionText({ ...torsion, degree: null }),
    "2-torsion in cohomology, in any degree",
  );
  assert.equal(
    conditionText({
      kind: "group", coefficient: "Z", variant: "homology", degree: 1,
      rank: 1, orders: [2],
    }),
    "ℤ ⊕ ℤ/2 in homology, in degree 1",
  );
  assert.equal(
    conditionText({ kind: "steenrod", prime: 2, op: "Sq", power: 2, degree: 2 }),
    "Sq² ≠ 0 in cohomology, in degree 2",
  );
  assert.equal(
    conditionText({ kind: "steenrod", prime: 3, op: "beta", power: 0, degree: null }),
    "β ≠ 0 in cohomology, in any degree",
  );
});

test("a characteristic class condition round-trips", () => {
  const condition = {
    kind: "characteristic" as const,
    field: "w" as const,
    degree: 2,
    state: "nonzero" as const,
  };
  assert.equal(encodeCondition(condition), "char,w,2,nonzero");
  assert.deepEqual(parseCondition("char,w,2,nonzero"), condition);
  assert.deepEqual(parseCondition("char,v,3,zero"), {
    kind: "characteristic",
    field: "v",
    degree: 3,
    state: "zero",
  });
  assert.equal(conditionText(condition), "w₂ ≠ 0");
  assert.equal(conditionText({ ...condition, state: "zero" }), "w₂ = 0");
});

test("a characteristic class condition rejects nonsense", () => {
  for (const raw of [
    "char,w,0,zero",
    "char,w,2,",
    "char,x,2,zero",
    "char,w,2,maybe",
    "char,w,2",
  ]) {
    assert.equal(parseCondition(raw), null, raw);
  }
});

test("a homotopy condition round-trips", () => {
  const group = parseCondition("h,4,group,abelian:0:2");
  assert.ok(group);
  assert.equal(encodeCondition(group), "h,4,group,abelian:0:2");
  assert.equal(conditionText(group), "π₄ ≅ ℤ/2");

  const zero = parseCondition("h,4,zero");
  assert.ok(zero);
  assert.equal(encodeCondition(zero), "h,4,zero");
  assert.equal(conditionText(zero), "π₄ = 0");

  const nfg = parseCondition("h,4,nfg");
  assert.ok(nfg);
  assert.equal(encodeCondition(nfg), "h,4,nfg");
  assert.equal(conditionText(nfg), "π₄ not finitely generated");
});

test("a homotopy condition rejects nonsense", () => {
  for (const raw of [
    "h,0,zero",
    "h,4,maybe",
    "h,4,group",
    "h,4,zero,abelian:0:2",
    "h,4,group,abelian:0:1",
    "h,4,group,named:",
  ]) {
    assert.equal(parseCondition(raw), null, raw);
  }
});
