import assert from "node:assert/strict";
import test from "node:test";
import { displayTex, presentationToHtml, presentationToText, texToHtml, texToText, typesetLocator, typesetText } from "../lib/tex.ts";
import { spaceDisplayName } from "../lib/domain/display.ts";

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
  assert.equal(texToHtml("\\mathbb{C}P^{2}\\#\\mathbb{C}P^{2}"), "ℂP<sup>2</sup>#ℂP<sup>2</sup>");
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

test("typesetText renders inline prose mathematics", () => {
  assert.equal(typesetText("H^2 x H^2 -> H^4"), "H² × H² → H⁴"); assert.equal(typesetText("pi_1 = G_1 * G_2 and not Z/2"), "π₁ = G₁ * G₂ and not ℤ/2");
  assert.equal(typesetText("S^2 x R and M(Z/11,2), F11"), "S² × ℝ and M(ℤ/11,2), 𝔽₁₁");
  assert.equal(typesetLocator("connected_sums_3d.txt: (S^2twistS^1)#5"), "connected_sums_3d.txt: (S² ×̃ S¹)#5"); assert.equal(typesetLocator("spherical_3manifolds.txt: P_9"), "spherical_3manifolds.txt: P₉");
});

test("presentationToHtml escapes untrusted input", () => {
  assert.equal(presentationToHtml("<b>"), "&lt;b&gt;");
});

test("display names keep parameters and render a point as a word", () => {
  const name = "Brieskorn homology sphere Sigma(2,3,7)";
  assert.equal(displayTex("\\Sigma_{\\mathrm{P}}^{3}", name), "\\Sigma(2,3,7)");
  assert.equal(displayTex("\\ast", "Point"), null);
  assert.equal(texToText("\\Sigma(2,3,7)"), "Σ(2,3,7)");
  assert.equal(texToText("\\mathrm{cube\\ space}"), "cube space");
  assert.equal(presentationToText("H_2 = Z^475"), "H₂ = ℤ⁴⁷⁵");
  assert.equal(presentationToHtml("H^2 x R 3-manifold"), "H<sup>2</sup> × R 3-manifold");
});

test("texToText keeps unicode superscripts and subscripts", () => {
  assert.equal(texToText("S^{2}\\times \\mathrm{Poincare\\ sphere}"), "S²× Poincaré sphere");
});

test("space display names are ready-to-display Unicode using site rules", () => {
  assert.equal(spaceDisplayName("Product S^2 x S^1", "S^{2}\\times S^{1}"), "S² × S¹");
  assert.equal(spaceDisplayName("Complex projective plane CP^2", "\\mathbb{C}P^{2}"), "ℂP²");
  assert.equal(spaceDisplayName("Brieskorn homology sphere Sigma(2,3,7)", "\\Sigma_{\\mathrm{P}}^{3}"), "Σ(2,3,7)");
  assert.equal(spaceDisplayName("Product (S^2twistS^1)", "S^{2}\\widetilde{\\times}S^{1}"), "S² ×̃ S¹");
  assert.equal(spaceDisplayName("N_10 × S¹", "N_10 \\times S^{1}"), "N₁₀ × S¹");
  assert.equal(spaceDisplayName("Point", "\\ast"), "Point");
  assert.equal(spaceDisplayName("Same Name", null), "Same Name");
});
