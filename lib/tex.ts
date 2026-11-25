/**
 * The old atlas rendered TeX at build time into unicode + <sup>/<sub>, with the
 * TeX kept as provenance. Same approach here: no math library, no runtime cost.
 * Input is our own corpus, and it is HTML-escaped before anything is inserted.
 */

const BLACKBOARD: Record<string, string> = {
  R: "ℝ", C: "ℂ", Q: "ℚ", Z: "ℤ", N: "ℕ", P: "ℙ", F: "𝔽", H: "ℍ",
};

const SYMBOLS: Record<string, string> = {
  oplus: "⊕", otimes: "⊗", times: "×", wedge: "∧", cong: "≅", simeq: "≃",
  to: "→", mapsto: "↦", cup: "∪", cap: "∩", partial: "∂", infty: "∞",
  cdot: "·", pm: "±", equiv: "≡", subset: "⊂", in: "∈", sum: "∑", prod: "∏",
  Sigma: "Σ", Lambda: "Λ", Omega: "Ω", Pi: "Π", Delta: "Δ", Gamma: "Γ",
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε", lambda: "λ",
  mu: "μ", nu: "ν", pi: "π", rho: "ρ", sigma: "σ", tau: "τ", phi: "φ",
  chi: "χ", psi: "ψ", omega: "ω",
  mathrm: "", operatorname: "", text: "", mathit: "", mathbf: "", left: "",
  right: "", quad: " ", qquad: "  ",
};

export function texToHtml(tex: string): string {
  let s = tex
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  s = s.replace(/\\mathbb\s*\{([A-Za-z])\}/g, (_, letter: string) => BLACKBOARD[letter] ?? letter);
  s = s.replace(/\\(?:mathrm|operatorname|text|mathit|mathbf)\s*\{([^{}]*)\}/g, "$1");
  s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2");

  s = s.replace(/\^\{([^{}]*)\}/g, "<sup>$1</sup>");
  s = s.replace(/_\{([^{}]*)\}/g, "<sub>$1</sub>");

  s = s.replace(/\\([A-Za-z]+)\s?/g, (_, name: string) => SYMBOLS[name] ?? name);
  s = s.replace(/\\[,;!]/g, "");

  s = s.replace(/\^(\S)/g, "<sup>$1</sup>");
  s = s.replace(/_(\S)/g, "<sub>$1</sub>");
  s = s.replace(/[{}]/g, "");

  return s.replace(/\s+/g, " ").trim();
}

export function plainToHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
