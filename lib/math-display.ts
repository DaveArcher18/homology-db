/**
 * The old atlas rendered TeX at build time into unicode + <sup>/<sub>, with the
 * TeX kept as provenance. Same approach here: no math library, no runtime cost.
 * Input is our own corpus, and it is HTML-escaped before anything is inserted.
 * Pure string rules shared by the site typesetter and Worker-safe domain reads.
 */

import { subscriptDigits, superscriptDigits } from "./format.ts";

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
  s = s.replace(/\\ /g, " ").replace(/\bPoincare\b/g, "Poincaré");
  s = s.replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, "$1/$2");

  s = s.replace(/\^\{([^{}]*)\}/g, "<sup>$1</sup>");
  s = s.replace(/_\{([^{}]*)\}/g, "<sub>$1</sub>");

  s = s.replace(/\\([A-Za-z]+)/g, (_, name: string) => SYMBOLS[name] ?? name);
  s = s.replace(/\\#/g, "#").replace(/\\[,;!]/g, "");

  s = s.replace(/\^(\S)/g, "<sup>$1</sup>");
  s = s.replace(/_(\S)/g, "<sub>$1</sub>");
  s = s.replace(/[{}]/g, "");

  return s.replace(/\s+/g, " ").trim();
}

export function plainToHtml(text: string): string {
  return escapeHtml(text);
}

/** Display overrides where the corpus shares or drops a symbol. */
export function displayTex(tex: string | null | undefined, plain?: string | null): string | null | undefined {
  if (tex === "\\ast" && plain === "Point") return null;
  const b = plain ? /Brieskorn\b.*?Sigma\(([\d,]+)\)/.exec(plain) : null;
  return b && tex?.includes("\\Sigma") ? `\\Sigma(${b[1]})` : tex;
}

const SUPER_TEXT: Record<string, string> = {};
const SUB_TEXT: Record<string, string> = {};
for (let d = 0; d < 10; d++) { SUPER_TEXT[d] = superscriptDigits(d); SUB_TEXT[d] = subscriptDigits(d); }

function htmlToText(html: string): string {
  const conv = (map: Record<string, string>) => (_: string, s: string) => [...s].map((c) => map[c] ?? c).join("");
  return html.replace(/<sup>(.*?)<\/sup>/g, conv(SUPER_TEXT)).replace(/<sub>(.*?)<\/sub>/g, conv(SUB_TEXT))
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
}

export const texToText = (tex: string): string => htmlToText(texToHtml(tex));


const SUPER_LETTER: Record<string, string> = { a: "ᵃ", b: "ᵇ", c: "ᶜ", d: "ᵈ", e: "ᵉ", f: "ᶠ", g: "ᵍ", h: "ʰ", i: "ⁱ", j: "ʲ", k: "ᵏ", l: "ˡ", m: "ᵐ", n: "ⁿ", o: "ᵒ", p: "ᵖ", r: "ʳ", s: "ˢ", t: "ᵗ", u: "ᵘ", v: "ᵛ", w: "ʷ", x: "ˣ", y: "ʸ", z: "ᶻ" };
const SUB_LETTER: Record<string, string> = { a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ" };

/** Typeset inline mathematics in plain prose strings as Unicode text. */
export function typesetText(text: string): string {
  let s = text;
  s = s.replace(/S\^(\d+)twistS\^1/g, (_, n: string) => `S${superscriptDigits(n)} ×̃ S¹`);
  s = s.replace(/\bSigma_(\d+)_(\d+)_(\d+)\b/g, (_, a: string, b: string, c: string) => `Σ(${a},${b},${c})`);
  s = s.replace(/\bpi_(\d+)/g, (_, n: string) => `π${subscriptDigits(n)}`);
  s = s.replace(/\bF_(\d+)\b/g, (_, n: string) => `𝔽${subscriptDigits(n)}`);
  s = s.replace(/\bF(\d+)\b/g, (_, n: string) => `𝔽${subscriptDigits(n)}`);
  s = s.replace(/_([0-9]+)/g, (_, n: string) => subscriptDigits(n));
  s = s.replace(/\b([A-Za-z])_([A-Za-z])\b/g, (_, a: string, b: string) => a + (SUB_LETTER[b] ?? b));
  s = s.replace(/\^(-?[0-9]+)/g, (_, n: string) => n.replace("-", "⁻").replace(/[0-9]/g, (d: string) => superscriptDigits(d)));
  s = s.replace(/\^([A-Za-z])/g, (_, c: string) => SUPER_LETTER[c] ?? c);
  s = s.replace(/\bZ\b/g, "ℤ").replace(/\bQ\b/g, "ℚ").replace(/\bR\b/g, "ℝ");
  s = s.replace(/Poincare/g, "Poincaré").replace(/\bchi\b/g, "χ").replace(/\bnu\b/g, "ν").replace(/\bsigma\b/g, "σ");
  return s.replace(/ x /g, " × ").replace(/->/g, "→").replace(/>=/g, "≥").replace(/<=/g, "≤");
}

/** Keep a catalogue filename intact and typeset the locator after ": ". */
export function typesetLocator(locator: string): string {
  const i = locator.indexOf(": ");
  return i < 0 ? typesetText(locator) : `${locator.slice(0, i + 2)}${typesetText(locator.slice(i + 2))}`;
}

/**
 * Typesets the plain mathematical expressions in the corpus: ring
 * presentations, generator/class labels, relations and image coordinates.
 * Only display changes; the stored strings are untouched.
 */
export function presentationToHtml(source: string): string {
  let s = escapeHtml(source);

  s = s.replace(/\bPoincare\b/g, "Poincaré").replace(/\bSigma\b/g, "Σ");
  s = s.replace(/ x /g, " × ");
  s = s.replace(/\bLambda_F_(\d+)\b/g, (_, n: string) => `Λ<sub>𝔽${subscriptDigits(n)}</sub>`);
  s = s.replace(/\bLambda_([ZQ])\b/g, (_, letter: string) => `Λ<sub>${BLACKBOARD[letter]}</sub>`);
  s = s.replace(/\bF_(\d+)\b/g, (_, n: string) => `𝔽<sub>${n}</sub>`);
  s = s.replace(/\bZ\b/g, "ℤ").replace(/\bQ\b/g, "ℚ");
  s = s.replace(/\bx(\d+)_(\d+)\b/g, (_, a: string, b: string) => `x<sub>${a},${b}</sub>`);
  s = s.replace(/\bx(\d+)\b/g, (_, a: string) => `x<sub>${a}</sub>`);
  s = s.replace(/\be(\d+)\b/g, (_, a: string) => `e<sub>${a}</sub>`);
  s = s.replace(/\b([A-Za-z])_(\d+)\b/g, "$1<sub>$2</sub>");
  s = s.replace(/(\d+)\/\/(\d+)/g, "$1/$2");
  s = s.replace(/\^(-?\d+)/g, "<sup>$1</sup>");
  s = s.replace(/\*/g, " · ");

  return s;
}

export const presentationToText = (source: string): string => htmlToText(presentationToHtml(source));
