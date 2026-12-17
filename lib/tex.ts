/**
 * The old atlas rendered TeX at build time into unicode + <sup>/<sub>, with the
 * TeX kept as provenance. Same approach here: no math library, no runtime cost.
 * Input is our own corpus, and it is HTML-escaped before anything is inserted.
 */

import { subscriptDigits } from "./format.ts";

const BLACKBOARD: Record<string, string> = {
  R: "ℝ", C: "ℂ", Q: "ℚ", Z: "ℤ", N: "ℕ", P: "ℙ", F: "𝔽", H: "ℍ",
};

const SYMBOLS: Record<string, string> = {
  oplus: "⊕", otimes: "⊗", times: "×", wedge: "∧", cong: "≅", simeq: "≃",
  to: "→", mapsto: "↦", cup: "∪", cap: "∩", partial: "∂", infty: "∞",
  cdot: "·", pm: "±", equiv: "≡", subset: "⊂", in: "∈", sum: "∑", prod: "∏",
  neq: "≠", le: "≤", leq: "≤", ge: "≥", geq: "≥", ast: "∗",
  Sigma: "Σ", Lambda: "Λ", Omega: "Ω", Pi: "Π", Delta: "Δ", Gamma: "Γ",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", lambda: "λ",
  mu: "μ", nu: "ν", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ",
  chi: "χ", psi: "ψ", omega: "ω",
  mathrm: "", operatorname: "", text: "", mathit: "", mathbf: "", left: "",
  right: "", quad: " ", qquad: "  ",
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function texToHtml(tex: string): string {
  let s = escapeHtml(tex);

  s = s.replace(/\\widetilde\s*\{\s*\\times\s*\}/g, "×̃");
  s = s.replace(/\\mathbb\s*\{([A-Za-z])\}/g, (_, letter: string) => BLACKBOARD[letter] ?? letter);
  s = s.replace(/\\(?:mathrm|operatorname|text|mathit|mathbf)\s*\{([^{}]*)\}/g, "$1");
  s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2");

  s = s.replace(/\^\{([^{}]*)\}/g, "<sup>$1</sup>");
  s = s.replace(/_\{([^{}]*)\}/g, "<sub>$1</sub>");

  s = s.replace(/\\([A-Za-z]+)/g, (_, name: string) => SYMBOLS[name] ?? name);
  s = s.replace(/\\[,;!#]/g, "");

  s = s.replace(/\^(\S)/g, "<sup>$1</sup>");
  s = s.replace(/_(\S)/g, "<sub>$1</sub>");
  s = s.replace(/[{}]/g, "");

  return s.replace(/\s+/g, " ").trim();
}

export function plainToHtml(text: string): string {
  return escapeHtml(text);
}

/**
 * Typesets the plain mathematical expressions in the corpus: ring
 * presentations, generator/class labels, relations and image coordinates.
 * Only display changes; the stored strings are untouched.
 */
export function presentationToHtml(source: string): string {
  let s = escapeHtml(source);

  s = s.replace(/\bLambda_F_(\d+)\b/g, (_, n: string) => `Λ<sub>𝔽${subscriptDigits(n)}</sub>`);
  s = s.replace(/\bLambda_([ZQ])\b/g, (_, letter: string) => `Λ<sub>${BLACKBOARD[letter]}</sub>`);
  s = s.replace(/\bF_(\d+)\b/g, (_, n: string) => `𝔽<sub>${n}</sub>`);
  s = s.replace(/\bZ\b/g, "ℤ").replace(/\bQ\b/g, "ℚ");
  s = s.replace(/\bx(\d+)_(\d+)\b/g, (_, a: string, b: string) => `x<sub>${a},${b}</sub>`);
  s = s.replace(/\bx(\d+)\b/g, (_, a: string) => `x<sub>${a}</sub>`);
  s = s.replace(/\be(\d+)\b/g, (_, a: string) => `e<sub>${a}</sub>`);
  s = s.replace(/(\d+)\/\/(\d+)/g, "$1/$2");
  s = s.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
  s = s.replace(/\*/g, " · ");

  return s;
}
