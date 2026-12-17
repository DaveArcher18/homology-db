import assert from "node:assert/strict";
import test from "node:test";
import { groupText, groupToTeX, imageText } from "../lib/format.ts";
import { texToHtml } from "../lib/tex.ts";
import { homotopyCoverage, groupNameToTeX } from "../lib/homotopy.ts";

test("groupText uses the theory's ring, not Z everywhere", () => {
  assert.equal(groupText(0, [], "HZ"), "0");
  assert.equal(groupText(1, [], "HZ"), "ℤ");
  assert.equal(groupText(2, ["2"], "HZ"), "ℤ² ⊕ ℤ/2");
  assert.equal(groupText(1, [], "HQ"), "ℚ");
  assert.equal(groupText(3, [], "HQ"), "ℚ³");
  assert.equal(groupText(1, [], "HF_2"), "𝔽₂");
  assert.equal(groupText(2, [], "HF_11"), "𝔽₁₁²");
});

test("groupToTeX renders through the display math renderer", () => {
  assert.equal(texToHtml(groupToTeX(2, ["2"], "HZ")), "ℤ<sup>2</sup> ⊕ ℤ/2");
  assert.equal(texToHtml(groupToTeX(2, [], "HF_2")), "𝔽<sub>2</sub><sup>2</sup>");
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

test("groupNameToTeX does not corrupt inserted blackboard commands", () => {
  assert.equal(texToHtml(groupNameToTeX("Z/3 * Z/3")), "ℤ/3 * ℤ/3");
  assert.equal(texToHtml(groupNameToTeX("Z^10")), "ℤ<sup>10</sup>");
});
test("homotopy coverage names computed and theorem-backed degrees only", () => {
  const homotopy = {
    schema: "x",
    degrees: [2, 16] as [number, number],
    route: {},
    components: [
      {
        index: 1,
        degrees: {
          "2": { status: "computed" },
          "3": { status: "computed" },
          "4": { status: "known_by_theorem" },
          "5": { status: "not_computed" },
        },
      },
    ],
  };
  assert.equal(
    homotopyCoverage(homotopy),
    "computed for π₂–π₃; known by theorem for π₄.",
  );
  assert.equal(
    homotopyCoverage({ ...homotopy, components: [{ index: 1, degrees: { "2": { status: "not_computed" } } }] }),
    "No homotopy groups recorded.",
  );
});
