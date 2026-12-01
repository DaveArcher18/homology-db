import assert from "node:assert/strict";
import test from "node:test";
import type { Theory } from "../lib/corpus.ts";
import { loadSpace } from "../lib/corpus.ts";
import {
  MATRIX_LIMIT,
  basisClasses,
  hasMatrix,
  productSquare,
} from "../lib/cup-products.ts";

const space = loadSpace("s2xr-rp2xs1");

test("the integral ring is a 4x4 square with 7 zero cells", () => {
  const { classes, cells, zeros } = productSquare(space.theories.HZ);
  assert.deepEqual(
    classes.map((entry) => entry.label),
    ["1", "x1", "x2", "x3"],
  );
  assert.equal(cells.length, 4);
  assert.equal(cells.flat().length, 16);
  assert.equal(zeros, 7);

  const at = (row: string, column: string) => {
    const i = classes.findIndex((entry) => entry.label === row);
    const j = classes.findIndex((entry) => entry.label === column);
    return cells[i][j];
  };
  assert.equal(at("1", "x1"), "x1");
  assert.equal(at("x1", "x2"), "x3");
  assert.equal(at("x2", "x1"), "x3");
  assert.equal(at("x1", "x1"), "0");
  assert.equal(at("x2", "x2"), "0");
  assert.equal(at("x3", "x3"), "0");
});

test("the field square uses the field basis, not the integral one", () => {
  const { classes, cells } = productSquare(space.theories.HF_2);
  assert.deepEqual(
    classes.map((entry) => entry.label),
    ["1", "x1_1", "x1_2", "x2_1", "x2_2", "x3"],
  );
  const at = (row: string, column: string) => {
    const i = classes.findIndex((entry) => entry.label === row);
    const j = classes.findIndex((entry) => entry.label === column);
    return cells[i][j];
  };
  // The presentation says x1_2^2 = 0; the square must say so too.
  assert.equal(at("x1_2", "x1_2"), "0");
  assert.equal(at("x1_1", "x1_1"), "x2_1 + x2_2");
  assert.equal(at("x1_1", "x1_2"), "x2_1");
});

test("every stored product appears in the square", () => {
  for (const theoryId of ["HZ", "HF_2"]) {
    const theory = space.theories[theoryId];
    const { classes, cells } = productSquare(theory);
    for (const [aDegree, aIndex, bDegree, bIndex] of theory.ring?.products ?? []) {
      const i = classes.findIndex(
        (entry) => entry.degree === aDegree && entry.index === aIndex,
      );
      const j = classes.findIndex(
        (entry) => entry.degree === bDegree && entry.index === bIndex,
      );
      assert.ok(i >= 0 && j >= 0, `${theoryId}: class outside the basis`);
      assert.notEqual(cells[i][j], "?", `${theoryId}: product missing`);
    }
  }
});

test("the square falls back above twelve classes", () => {
  const degrees = Array.from({ length: MATRIX_LIMIT + 1 }, (_, degree) => ({
    degree,
    classes: [`e${degree}`],
    rank: 1,
    torsion: [],
    derivation: "test",
  }));
  const theory = { cohomology: { complete: true, degrees } } as Theory;
  assert.equal(basisClasses(theory).length, MATRIX_LIMIT + 1);
  assert.equal(hasMatrix(theory), false);
  assert.equal(hasMatrix(space.theories.HZ), true);
});
