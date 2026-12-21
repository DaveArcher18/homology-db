/** Feedback/usage validation, SQL and route handling. Writes go only to FEEDBACK_DB. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INTENTS = ["correction", "request", "review", "question"];
const SLOTS = new Set(["space:homotopy", "space:groups", "space:ring", "space:products", "space:steenrod", "space:classes", "spaces:search", "spaces:browse", "spaces:results", "query:builder", "query:results", "home:page", "trust:page"]);
const slotOk = (v: unknown): v is string => typeof v === "string" && (SLOTS.has(v) || /^theorem:[A-Za-z0-9._-]{1,200}$/.test(v));
const opt = (v: unknown, max = Infinity): string | null | undefined => v == null || v === "" ? null : typeof v === "string" && v.length <= max ? v : undefined;
const pageOf = (v: unknown): string | null => typeof v === "string" && v.length > 0 && v.length <= 300 ? v : null;
type Obj = Record<string, unknown>;
export type Thumb = { kind: "thumb"; client_id: string; page: string; space_id: string | null; slot: string; context: string; vote: "up" | "down" | null };
export type Structured = { kind: "structured"; intent: string; message: string; name: string | null; email: string | null; page: string; space_id: string | null; slot: string | null; context: string | null };

export function validateFeedback(data: unknown): Thumb | Structured | { error: string } {
  if (!data || typeof data !== "object" || Array.isArray(data)) return { error: "invalid body" };
  const d = data as Obj, page = pageOf(d.page), space_id = opt(d.space_id), context = opt(d.context, 100);
  if (!page) return { error: "invalid page" }; if (space_id === undefined) return { error: "invalid space_id" }; if (context === undefined) return { error: "invalid context" };
  if (d.kind === "thumb") {
    if (typeof d.client_id !== "string" || !UUID.test(d.client_id)) return { error: "invalid client_id" };
    if (!slotOk(d.slot)) return { error: "invalid slot" };
    if (d.vote !== "up" && d.vote !== "down" && d.vote !== null) return { error: "invalid vote" };
    return { kind: "thumb", client_id: d.client_id, page, space_id, slot: d.slot, context: context ?? "", vote: d.vote };
  }
  if (d.kind !== "structured") return { error: "invalid kind" };
  if (!INTENTS.includes(d.intent as string)) return { error: "invalid intent" };
  if (typeof d.message !== "string" || !d.message.length || d.message.length > 4000) return { error: "invalid message" };
  const name = opt(d.name, 200), email = opt(d.email, 254);
  if (name === undefined) return { error: "invalid name" }; if (email === undefined || (email !== null && !EMAIL.test(email))) return { error: "invalid email" };
  const slot = d.slot == null || d.slot === "" ? null : d.slot;
  if (slot !== null && !slotOk(slot)) return { error: "invalid slot" }; if (d.website != null && d.website !== "") return { error: "invalid website" };
  return { kind: "structured", intent: d.intent as string, message: d.message, name, email, page, space_id, slot, context };
}

export function validateUsage(data: unknown): { event: "query_run" } | { error: string } {
  const ok = data && typeof data === "object" && !Array.isArray(data) && (data as Obj).event === "query_run";
  return ok ? { event: "query_run" } : { error: "invalid event" };
}

type Q = { sql: string; params: unknown[] };
export function thumbSql(r: Thumb, sha: string | null, now: string): Q {
  if (r.vote === null) return { sql: "DELETE FROM thumbs WHERE client_id = ? AND page = ? AND slot = ? AND context = ?", params: [r.client_id, r.page, r.slot, r.context] };
  return { sql: "INSERT INTO thumbs (client_id, page, space_id, slot, context, vote, corpus_sha256, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(client_id, page, slot, context) DO UPDATE SET vote = excluded.vote, space_id = excluded.space_id, corpus_sha256 = excluded.corpus_sha256, updated_at = excluded.updated_at", params: [r.client_id, r.page, r.space_id, r.slot, r.context, r.vote, sha, now, now] };
}
export function feedbackSql(r: Structured, sha: string | null, now: string): Q {
  return { sql: "INSERT INTO feedback (intent, message, name, email, page, space_id, slot, context, corpus_sha256, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", params: [r.intent, r.message, r.name, r.email, r.page, r.space_id, r.slot, r.context, sha, now] };
}
export const usageSql = (now: string): Q => ({ sql: "INSERT INTO usage_events (channel, action, client_family, created_at) VALUES ('web_human', 'query_run', NULL, ?)", params: [now] });

interface FeedbackEnv {
  DB: { prepare(sql: string): { first<T>(): Promise<T | null> } };
  FEEDBACK_DB: { prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } };
}
const reply = (body: unknown, status = 200) => Response.json(body, { status });

export async function handleFeedback(request: Request, pathname: string, env: FeedbackEnv): Promise<Response> {
  if (request.method !== "POST") return reply({ error: "method not allowed" }, 405);
  const body = await request.json().catch(() => null), now = new Date().toISOString();
  try {
    if (pathname === "/api/usage") {
      const u = validateUsage(body); if ("error" in u) return reply({ error: u.error }, 400);
      const q = usageSql(now); await env.FEEDBACK_DB.prepare(q.sql).bind(...q.params).run();
      return reply({ ok: true });
    }
    const v = validateFeedback(body);
    if ("error" in v) return reply({ error: v.error }, 400);
    let sha: string | null = null;
    if (v.kind !== "thumb" || v.vote !== null) try { sha = (await env.DB.prepare("SELECT value FROM meta WHERE key = 'corpus_sha256'").first<{ value: string }>())?.value ?? null; } catch {}
    const q = v.kind === "thumb" ? thumbSql(v, sha, now) : feedbackSql(v, sha, now);
    await env.FEEDBACK_DB.prepare(q.sql).bind(...q.params).run();
    return reply({ ok: true });
  } catch { return reply({ error: "write failed" }, 500); }
}
