import assert from "node:assert/strict";
import test from "node:test";
import { groupText, imageText } from "../lib/format.ts";

test("groupText uses the theory's ring, not Z everywhere", () => {
  assert.equal(groupText(0, [], "HZ"), "0");
  assert.equal(groupText(1, [], "HZ"), "Z");
  assert.equal(groupText(2, ["2"], "HZ"), "Z^2 ⊕ Z/2");
  assert.equal(groupText(1, [], "HQ"), "Q");
  assert.equal(groupText(3, [], "HQ"), "Q^3");
  assert.equal(groupText(1, [], "HF_2"), "F2");
  assert.equal(groupText(2, [], "HF_11"), "F11^2");
});

test("imageText writes a zero image as 0, not as nothing", () => {
  assert.equal(imageText([], []), "0");
  assert.equal(imageText(["0", "0"], ["a", "b"]), "0");
});

test("imageText reads coefficients 1-based against the target classes", () => {
  assert.equal(imageText(["1", "0"], ["a", "b"]), "a");
  assert.equal(imageText(["0", "1"], ["a", "b"]), "b");
  assert.equal(imageText(["2", "3"], ["a", "b"]), "2·a + 3·b");
  assert.equal(imageText(["1"], []), "e1");
});
