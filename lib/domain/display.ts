import { displayTex, texToText } from "../math-display.ts";

/** Ready-to-display plain-Unicode space label using the site's typesetting rules. */
export function spaceDisplayName(name: string, nameTex: string | null): string {
  const tex = displayTex(nameTex, name);
  if (!tex) return name;
  const plain = texToText(tex.replace(/_(\d{2,})/g, "_{$1}"));
  return plain.replace(/\s*×̃\s*/g, " ×̃ ").replace(/\s*×(?!\u0303)\s*/g, " × ");
}
