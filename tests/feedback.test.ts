import assert from "node:assert/strict";
import test from "node:test";
import worker from "../worker/index.ts";
import { validateFeedback, validateUsage } from "../worker/feedback.ts";

const client = "123e4567-e89b-42d3-a456-426614174000";
const thumb = { kind: "thumb", client_id: client, page: "/spaces/S1/", space_id: "S1", slot: "space:groups", context: "HZ", vote: "up" };
const form = { kind: "structured", intent: "correction", message: "Fix it", name: "A", email: "a@b.co", page: "/feedback/", space_id: "S1", slot: "theorem:bass", context: "HZ", website: "" };
const accept = (data: unknown) => { const v = validateFeedback(data); if ("error" in v) throw new Error(v.error); return v; };

test("valid feedback and usage payloads are accepted and normalised", () => {
  assert.deepEqual(accept(thumb), thumb);
  assert.deepEqual(accept({ ...thumb, vote: null, context: undefined }), { ...thumb, vote: null, context: "" });
  assert.deepEqual(accept(form), { kind: "structured", intent: "correction", message: "Fix it", name: "A", email: "a@b.co", page: "/feedback/", space_id: "S1", slot: "theorem:bass", context: "HZ" });
  assert.deepEqual(accept({ ...form, name: undefined, email: "", website: undefined, slot: undefined }), { kind: "structured", intent: "correction", message: "Fix it", name: null, email: null, page: "/feedback/", space_id: "S1", slot: null, context: "HZ" });
  assert.equal(accept({ ...thumb, slot: "home:page" }).slot, "home:page"); assert.deepEqual(validateUsage({ event: "query_run" }), { event: "query_run" });
});

test("invalid payloads are rejected", () => {
  const bad: unknown[] = [null, [], {}, { ...thumb, kind: "other" }, { ...thumb, client_id: "nope" }, { ...thumb, page: "" }, { ...thumb, page: "x".repeat(301) },
    { ...thumb, slot: "space:sources" }, { ...thumb, slot: "bad" }, { ...thumb, context: "x".repeat(101) }, { ...thumb, vote: "maybe" }, { ...thumb, vote: undefined },
    { ...thumb, space_id: 3 }, { ...form, intent: "other" }, { ...form, message: "" }, { ...form, message: "x".repeat(4001) }, { ...form, name: "x".repeat(201) },
    { ...form, email: "nope" }, { ...form, email: "a@b" }, { ...form, email: "a@b.co".padEnd(255, "x") }, { ...form, page: "x".repeat(301) },
    { ...form, slot: "bad" }, { ...form, context: "x".repeat(101) }, { ...form, website: "spam" }, { ...form, website: " " }];
  for (const value of bad) assert.ok("error" in validateFeedback(value));
  for (const value of [null, [], {}, { event: "other" }, { event: undefined }]) assert.ok("error" in validateUsage(value));
});

test("routes write expected rows only to FEEDBACK_DB", async () => {
  const writes: { sql: string; params: unknown[] }[] = [], reads: string[] = [];
  let meta: string | null = "sha1";
  const db = { prepare: (sql: string) => ({ first: async () => { reads.push(sql); return meta === null ? null : { value: meta }; }, run: async () => { throw new Error("DB write"); } }) };
  const fdb = { prepare: (sql: string) => { let params: unknown[] = []; const stmt = { bind(...p: unknown[]) { params = p; return stmt; }, run: async () => { writes.push({ sql, params }); return { success: true }; }, first: async () => { throw new Error("FEEDBACK_DB read"); }, all: async () => { throw new Error("FEEDBACK_DB read"); } }; return stmt; } };
  const env = { DB: db, FEEDBACK_DB: fdb } as any;
  const post = (path: string, body: unknown) => worker.fetch(new Request(`https://example.test${path}`, { method: "POST", body: JSON.stringify(body) }), env);
  const ok = async (path: string, body: unknown) => { const r = await post(path, body); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true }); };
  await ok("/api/feedback", thumb);
  assert.match(writes[0].sql, /^INSERT INTO thumbs/); assert.equal(writes[0].params.length, 9);
  assert.deepEqual(writes[0].params.slice(0, 7), [client, thumb.page, "S1", "space:groups", "HZ", "up", "sha1"]);
  await ok("/api/feedback", { ...thumb, vote: null });
  assert.match(writes[1].sql, /^DELETE FROM thumbs/); assert.deepEqual(writes[1].params, [client, thumb.page, "space:groups", "HZ"]);
  meta = null; await ok("/api/feedback", form);
  assert.match(writes[2].sql, /^INSERT INTO feedback/);
  assert.deepEqual(writes[2].params.slice(0, 9), ["correction", "Fix it", "A", "a@b.co", "/feedback/", "S1", "theorem:bass", "HZ", null]);
  await ok("/api/usage", { event: "query_run" });
  assert.equal(writes[3].sql, "INSERT INTO usage_events (channel, action, client_family, created_at) VALUES ('web_human', 'query_run', NULL, ?)");
  assert.equal(writes[3].params.length, 1);
  assert.equal(typeof writes[3].params[0], "string");
  assert.deepEqual(reads, ["SELECT value FROM meta WHERE key = 'corpus_sha256'", "SELECT value FROM meta WHERE key = 'corpus_sha256'"]);
  const before = writes.length;
  for (const [path, body, status] of [["/api/feedback", { ...form, website: "spam" }, 400], ["/api/usage", { event: "other" }, 400]] as const) {
    const r = await post(path, body); assert.equal(r.status, status); assert.ok("error" in await r.json());
  }
  const get = await worker.fetch(new Request("https://example.test/api/usage"), env); assert.equal(get.status, 405); assert.ok("error" in await get.json());
  const invalid = await worker.fetch(new Request("https://example.test/api/usage", { method: "POST", body: "{" }), env); assert.equal(invalid.status, 400); assert.ok("error" in await invalid.json());
  assert.equal(writes.length, before);
});
