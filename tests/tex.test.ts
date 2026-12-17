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
  assert.equal(texToHtml("\\widetilde{\\times}"), "×̃");
  assert.equal(texToHtml("\\ast"), "∗");
});

test("texToHtml escapes before it inserts tags", () => {
  assert.equal(texToHtml("<x>"), "&lt;x&gt;");
  assert.equal(texToHtml("a & b"), "a &amp; b");
});

test("presentationToHtml typesets rings, labels and powers", () => {
  assert.equal(
    presentationToHtml("F_2[x1]/(x1^5),  |x1| = 1"),
    "𝔽<sub>2</sub>[x<sub>1</sub>]/(x<sub>1</sub><sup>5</sup>),  |x<sub>1</sub>| = 1",
  );
  assert.equal(presentationToHtml("2*x2"), "2 · x<sub>2</sub>");
  assert.equal(presentationToHtml("x1_1"), "x<sub>1,1</sub>");
  assert.equal(presentationToHtml("x1_1^10"), "x<sub>1,1</sub><sup>10</sup>");
  assert.equal(presentationToHtml("Lambda_F_2(x1_1)"), "Λ<sub>𝔽₂</sub>(x<sub>1,1</sub>)");
  assert.equal(presentationToHtml("1//2*x2"), "1/2 · x<sub>2</sub>");
});

test("presentationToHtml escapes untrusted input", () => {
  assert.equal(presentationToHtml("<b>"), "&lt;b&gt;");
});
