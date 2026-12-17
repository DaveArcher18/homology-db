import assert from "node:assert/strict";
import test from "node:test";
import { loadSpace } from "../lib/corpus.ts";
import { coverageLabel, derivationSentence, originOf } from "../lib/derivation.ts";

test("a computed space names the engine and the model source", () => {
  const origin = originOf(loadSpace("real-projective-space-4"));
  assert.equal(origin.kind, "computed");
  assert.match(origin.detail, /FpKernel/);
  assert.match(origin.detail, /Sage/);
});

test("a projective space names the rule and the cell structure", () => {
  const origin = originOf(loadSpace("real-projective-space-6"));
  assert.equal(origin.kind, "derived");
  assert.match(origin.detail, /projective-rule\/1/);
  assert.match(origin.detail, /standard cell structure/);
});

test("a catalogue-derived space is not called derived", () => {
  const origin = originOf(loadSpace("n7-xs1"));
  assert.equal(origin.kind, "catalogue");
  assert.match(origin.detail, /cohomology-tables/);
  assert.match(origin.detail, /catalogue entry is ours/);
});

test("every origin sentence is non-empty and untagged", () => {
  for (const slug of ["sphere-2", "n7-xs1", "complex-projective-space-10"]) {
    const origin = originOf(loadSpace(slug));
    assert.ok(origin.detail.length > 10);
    assert.doesNotMatch(origin.detail, /undefined/);
  }
});

test("cohomology derivation kinds have sentences, unknowns do not pretend", () => {
  assert.match(derivationSentence("uct"), /universal coefficients/);
  assert.match(derivationSentence("dual"), /duality/);
  assert.equal(derivationSentence(undefined), "derivation not recorded");
});

test("coverage labels say what the claim licenses", () => {
  assert.equal(
    coverageLabel(loadSpace("sphere-2")),
    "complete through degree 2",
  );
  assert.match(
    coverageLabel(loadSpace("complex-projective-space-infinity")),
    /period 2/,
  );
  assert.equal(coverageLabel(loadSpace("n7-xs1")), "no coverage claim");
});
