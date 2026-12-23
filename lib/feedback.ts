/** Client-safe feedback helpers. */
export const INTENTS = [["correction", "Correct a value or provenance"], ["request", "Request a space or feature"], ["review", "Offer to review or contribute"], ["question", "General question"]] as const;
export type Intent = (typeof INTENTS)[number][0];
export const pagePath = (p: string) => (!p || p === "/" ? "/" : p.endsWith("/") ? p : `${p}/`);
export const sectionOf = (p: string) => p.split("/").filter(Boolean)[0] ?? "home";
export const spaceFromPath = (p: string) => { const s = p.split("/").filter(Boolean); return s[0] === "spaces" && s.length >= 2 ? decodeURIComponent(s[1]) : undefined; };
export const thumbKey = (page: string, slot: string, context: string) => `thumb:${page}|${slot}|${context}`;
export function thumbAriaLabel(label: string, direction: "up" | "down"): string {
  const action = direction === "up" ? "Helpful" : "Not helpful";
  return label ? `${action} for ${label}` : action;
}
export const validIntent = (value: string | null): Intent | undefined => (INTENTS.some(([id]) => id === value) ? (value as Intent) : undefined);
export function feedbackHref(c: { page: string; space?: string; section?: string; slot?: string; context?: string; intent?: string; corpusSha256?: string }): string {
  const q = new URLSearchParams({ page: c.page });
  for (const [key, value] of [["space", c.space], ["section", c.section], ["slot", c.slot], ["context", c.context], ["intent", c.intent], ["corpus_sha256", c.corpusSha256]] as const) if (value) q.set(key, value);
  return `/feedback/?${q.toString()}`;
}
