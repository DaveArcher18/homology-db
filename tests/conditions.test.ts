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

test("a condition survives the URL spelling", () => {
  assert.equal(encodeCondition(torsion), "torsion,Z,cohomology,2,2");
  assert.deepEqual(parseCondition(encodeCondition(torsion)), torsion);
});

test("a blank degree means any degree", () => {
  const parsed = parseCondition("torsion,Z,homology,,2");
  assert.equal(parsed?.degree, null);
  assert.equal(encodeCondition(parsed!), "torsion,Z,homology,,2");
});

test("conditions that cannot mean anything are rejected", () => {
  for (const raw of [
    "torsion,Q,cohomology,2,2",      // torsion is over Z
    "torsion,Z,both,2,2",            // variant
    "torsion,Z,cohomology,2,1",      // n must be at least 2
    "torsion,Z,cohomology,2,x",      // n must be a number
    "torsion,Z,cohomology,x,2",      // degree must be a number
    "steenrod,2,Sq,2,",              // not a kind we parse yet
    "torsion,Z,cohomology,2",        // wrong arity
  ]) {
    assert.equal(parseCondition(raw), null, raw);
  }
});

test("repeated c parameters keep order and report the invalid ones", () => {
  const params = new URLSearchParams(
    "c=torsion,Z,cohomology,2,2&c=nonsense&c=torsion,Z,homology,,3",
  );
  const { conditions, invalid } = conditionsFromParams(params);
  assert.equal(conditions.length, 2);
  assert.deepEqual(invalid, ["nonsense"]);
  assert.equal(conditions[1].degree, null);

  const round = paramsFromConditions(conditions);
  assert.deepEqual(round.getAll("c"), [
    "torsion,Z,cohomology,2,2",
    "torsion,Z,homology,,3",
  ]);
});

test("adding the same condition twice does nothing, and removal works", () => {
  const once = addCondition([], torsion);
  assert.equal(once.length, 1);
  assert.equal(addCondition(once, { ...torsion }).length, 1);
  assert.equal(removeCondition(once, encodeCondition(torsion)).length, 0);
});

test("the sentence says what the condition asks", () => {
  assert.equal(conditionText(torsion), "2-torsion in cohomology, in degree 2");
  assert.equal(
    conditionText({ ...torsion, degree: null }),
    "2-torsion in cohomology, in any degree",
  );
});
