import assert from "node:assert/strict";
import test from "node:test";
import { presentationToHtml, texToHtml } from "../lib/tex.ts";

test("texToHtml renders blackboard letters and superscripts", () => {
  assert.equal(texToHtml("\\mathbb{R}P^{4}"), "ℝP<sup>4</sup>");
  assert.equal(texToHtml("S^{2} \\times S^{1}"), "S<sup>2</sup> × S<sup>1</sup>");
  assert.equal(texToHtml("H^{*}(X;R)"), "H<sup>*</sup>(X;R)");
});

test("texToHtml renders greek letters and operators", () => {
  assert.equal(texToHtml("\\beta"), "β");
  assert.equal(texToHtml("A \\oplus B"), "A ⊕ B");
  assert.equal(texToHtml("\\frac{1}{2}"), "1/2");
});

test("texToHtml escapes before it inserts tags", () => {
  assert.equal(texToHtml("<x>"), "&lt;x&gt;");
  assert.equal(texToHtml("a & b"), "a &amp; b");
});

test("presentationToHtml formats a ring without touching identifiers", () => {
  assert.equal(
    presentationToHtml("F_2[x1]/(x1^5),  |x1| = 1"),
    "F<sub>2</sub>[x1]/(x1⁵),  |x1| = 1",
  );
  assert.equal(presentationToHtml("2*x2"), "2 · x2");
  assert.equal(presentationToHtml("x1_1"), "x1_1");
  assert.equal(presentationToHtml("x1_1^10"), "x1_1^10");
});

test("presentationToHtml escapes untrusted input", () => {
  assert.equal(presentationToHtml("<b>"), "&lt;b&gt;");
});
