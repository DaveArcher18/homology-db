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

const SUPERSCRIPTS: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴",
  "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹",
};

/**
 * Upstream ring presentations are plain strings such as
 * `Z[x2]/(2*x2, x2^3)` or `F_2[x1_1,x1_2]/(x1_1*x1_2)`.
 * This only changes how they are displayed; the string itself is untouched.
 * Escaping happens first, and only the generated <sub> tags are inserted after.
 */
export function presentationToHtml(presentation: string): string {
  let s = presentation
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Coefficient rings only: F_2, F_11, Z_2. Identifiers such as x1_1 stay as-is.
  s = s.replace(/\b([FZ])_(\d+)/g, "$1<sub>$2</sub>");
  // One digit after ^; leave longer exponents alone rather than mangle them.
  s = s.replace(/\^([0-9])(?![0-9])/g, (_, digit: string) => SUPERSCRIPTS[digit] ?? digit);
  s = s.replace(/\*/g, " · ");

  return s;
}
