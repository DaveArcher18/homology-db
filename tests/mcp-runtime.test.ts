import assert from "node:assert/strict";
import test from "node:test";
import worker, { type Env } from "../worker/index.ts";
import { MCP_INSTRUCTIONS, TOOL_METADATA, TOOL_NAMES } from "../worker/mcp-tools.ts";
import { DatabaseSync } from "node:sqlite";
import {
  DATABASE, fakeFeedback, HAVE_DATABASE, HOST, legacyRequest, modernRequest, rawRequest, readRpc, skip, sqliteEnv, trackingLimiter,
} from "./mcp-test-utils.ts";

function noopDb(): Env["DB"] {
  const bound = {
    async all<T>() { return { results: [] as T[], meta: { rows_read: 0 } }; },
    async first<T>() { return null as T | null; },
    async run() { return { success: true }; },
  };
  return { prepare() { return { ...bound, bind() { return bound; } }; } } as unknown as Env["DB"];
}
function fakeEnv(feedback = fakeFeedback(), limiters: Partial<Pick<Env, "LIMITER_IP" | "LIMITER_ALL">> = {}): Env {
  return { DB: noopDb(), FEEDBACK_DB: feedback.db, ...limiters } as Env;
}
function captureConsole() {
  const logs: string[] = [];
  const errors: string[] = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args: unknown[]) => { logs.push(args.map(String).join(" ")); };
  console.error = (...args: unknown[]) => { errors.push(args.map(String).join(" ")); };
  return {
    logs, errors,
    restore() { console.log = originalLog; console.error = originalError; },
    payloads(): Record<string, unknown>[] {
      return logs.map((line) => JSON.parse(line) as Record<string, unknown>);
    },
  };
}
const torusRow = {
  id: "torus:2", name: "2-torus T^2", kind: "finite", name_tex: "T^{2}", slug: "torus-2", summary: "torus",
  family: "surface", family_label: "Surfaces", topological_type: "surface", dimension: 2, tags: "[]",
};

test("legacy initialize and tools/list expose the exact 13-tool surface", async () => {
  const env = fakeEnv();
  const init = await worker.fetch(legacyRequest("initialize", {
    protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "claude-ai", version: "1" },
  }), env);
  assert.equal(init.status, 200);
  assert.equal(init.headers.get("cache-control"), "no-store");
  assert.equal(init.headers.get("mcp-session-id"), null);
  assert.equal(init.headers.get("www-authenticate"), null);
  assert.notEqual(init.headers.get("access-control-allow-origin"), "*");
  const { rpc: initRpc } = await readRpc(init);
  const initResult = initRpc.result as Record<string, any>;
  assert.deepEqual(initResult.serverInfo, { name: "homology-db", version: "0.1.0" });
  assert.equal(initResult.instructions, MCP_INSTRUCTIONS);
  assert.ok(initResult.instructions.length <= 512);
  assert.ok(initResult.instructions.startsWith("Read-only Homology Atlas: 212 homotopy types"));
  assert.ok(initResult.instructions.includes("\u03c0\u2081"));
  assert.ok(initResult.instructions.includes("missing is never zero"));
  assert.ok(initResult.instructions.includes("display_name"));
  assert.ok(initResult.instructions.includes("name_tex"));

  const list = await worker.fetch(legacyRequest("tools/list", {}), env);
  assert.equal(list.status, 200);
  assert.equal(list.headers.get("cache-control"), "no-store");
  assert.equal(list.headers.get("mcp-session-id"), null);
  const { rpc: listRpc } = await readRpc(list);
  const tools = (listRpc.result as any).tools as any[];
  assert.deepEqual(tools.map((tool) => tool.name), [...TOOL_NAMES]);
  assert.equal(new Set(tools.map((tool) => tool.name)).size, 13);
  assert.equal(new Set(tools.map((tool) => tool.description)).size, 13);
  assert.equal(new Set(tools.map((tool) => tool.title)).size, 13);
  for (const tool of tools) {
    assert.equal(typeof tool.description, "string"); assert.ok(tool.description.length > 20);
    assert.equal(typeof tool.title, "string"); assert.ok(tool.title.length > 3);
    assert.deepEqual(tool.annotations, { title: tool.title, readOnlyHint: true, destructiveHint: false, openWorldHint: false });
    assert.equal(tool.inputSchema.type, "object");
    assert.equal(typeof tool.inputSchema.properties, "object");
    assert.equal(typeof tool.outputSchema, "object");
    assert.ok(Array.isArray(tool.outputSchema.anyOf) && tool.outputSchema.anyOf.length === 2);
  }
});

test("modern server/discover and tools/list lanes work statelessly", async () => {
  const env = fakeEnv();
  const discover = await worker.fetch(modernRequest("server/discover", {}, { clientInfo: "claude-ai" }), env);
  assert.equal(discover.status, 200);
  assert.equal(discover.headers.get("cache-control"), "no-store");
  assert.equal(discover.headers.get("mcp-session-id"), null);
  const { rpc } = await readRpc(discover);
  const result = rpc.result as Record<string, any>;
  assert.deepEqual(result.supportedVersions, ["2026-07-28"]);
  assert.equal(result.instructions, MCP_INSTRUCTIONS);
  assert.deepEqual(result._meta["io.modelcontextprotocol/serverInfo"], { name: "homology-db", version: "0.1.0" });
  assert.equal(result.capabilities.tools !== undefined, true);

  const list = await worker.fetch(modernRequest("tools/list", {}), env);
  assert.equal(list.status, 200);
  const { rpc: listRpc } = await readRpc(list);
  const names = ((listRpc.result as any).tools as any[]).map((tool) => tool.name);
  assert.deepEqual(names, [...TOOL_NAMES]);

  const rowEnv = {
    DB: {
      prepare() {
        return { bind() { return { async all() { return { results: [torusRow], meta: { rows_read: 1 } }; } }; } };
      },
    } as unknown as Env["DB"],
    FEEDBACK_DB: fakeFeedback().db,
  } as Env;
  const call = await worker.fetch(modernRequest("tools/call", {
    name: "resolve_subject", arguments: { query: "torus:2" },
  }, { clientInfo: "claude-ai" }), rowEnv);
  assert.equal(call.status, 200);
  assert.equal(call.headers.get("cache-control"), "no-store");
  assert.equal(call.headers.get("mcp-session-id"), null);
  const { rpc: callRpc } = await readRpc(call);
  const callResult = (callRpc.result as any).structuredContent;
  assert.equal(callResult.status, "resolved"); assert.equal(callResult.space.id, "torus:2");
  assert.equal(callResult.space.display_name, "T²");
});

test("Origin checks, method semantics and no-auth headers", async () => {
  const feedback = fakeFeedback();
  const env = fakeEnv(feedback);
  const badOrigin = await worker.fetch(legacyRequest("tools/list", {}, { headers: { origin: "not a url" } }), env);
  assert.equal(badOrigin.status, 403);
  assert.equal(badOrigin.headers.get("cache-control"), "no-store");
  assert.equal(badOrigin.headers.get("access-control-allow-origin"), null);
  assert.equal(badOrigin.headers.get("www-authenticate"), null);
  const crossOrigin = await worker.fetch(legacyRequest("tools/list", {}, { headers: { origin: "https://evil.example" } }), env);
  assert.equal(crossOrigin.status, 403);
  const rejectedCall = await worker.fetch(legacyRequest("tools/call", {
    name: "resolve_subject", arguments: { query: "torus:2" },
  }, { headers: { origin: "https://evil.example" } }), env);
  assert.equal(rejectedCall.status, 403);
  assert.equal(feedback.writes.length, 0);
  const originless = await worker.fetch(legacyRequest("tools/list", {}), env);
  assert.equal(originless.status, 200);
  const allowedOrigin = await worker.fetch(legacyRequest("tools/list", {}, { headers: { origin: `https://${HOST}` } }), env);
  assert.equal(allowedOrigin.status, 200);
  assert.equal(allowedOrigin.headers.get("access-control-allow-origin"), null);

  for (const method of ["GET", "DELETE"]) {
    const request = new Request(`https://${HOST}/mcp`, { method, headers: { host: HOST } });
    const response = await worker.fetch(request, env);
    assert.equal(response.status, 405);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("www-authenticate"), null);
    assert.equal(response.headers.get("mcp-session-id"), null);
    assert.notEqual(response.status, 401);
  }
});

test("unknown static routes fall through to the assets binding", async () => {
  const fetched: string[] = [];
  const env = {
    ASSETS: {
      async fetch(request: Request) {
        fetched.push(new URL(request.url).pathname);
        return new Response("<!doctype html><title>Page not found</title>", {
          status: 404,
          headers: { "content-type": "text/html; charset=utf-8" },
        });
      },
    },
  } as unknown as Env;

  const response = await worker.fetch(new Request(`https://${HOST}/no-such-page/`), env);
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("content-type"), "text/html; charset=utf-8");
  assert.deepEqual(fetched, ["/no-such-page/"]);

  const api = await worker.fetch(new Request(`https://${HOST}/api/missing`), env);
  assert.equal(api.status, 404);
  assert.equal(await api.text(), "Not found");
  assert.deepEqual(fetched, ["/no-such-page/"]);
});

test("existing API routes keep their behavior", async () => {
  const feedback = fakeFeedback();
  const db = {
    prepare(sql: string) {
      const bound = {
        async all() { return { results: [{ id: "S1", name: "S1", kind: "finite" }] }; },
        async first() { return sql.includes("meta") ? { value: "sha-test" } : null; },
        async run() { return { success: true }; },
      };
      return { ...bound, bind() { return bound; } };
    },
  } as unknown as Env["DB"];
  const env = { DB: db, FEEDBACK_DB: feedback.db } as Env;
  const health = await worker.fetch(new Request(`https://${HOST}/api/health`), env);
  assert.deepEqual(await health.json(), { ok: true, corpus_sha256: "sha-test" });

  const query = await worker.fetch(new Request(`https://${HOST}/api/query?c=torsion,Z,cohomology,2,2`), env);
  assert.equal(query.status, 200);
  assert.equal(query.headers.get("cache-control"), "public, max-age=60");
  assert.deepEqual(await query.json(), { results: [{ id: "S1", name: "S1", kind: "finite" }] });

  const usage = await worker.fetch(new Request(`https://${HOST}/api/usage`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event: "query_run" }),
  }), env);
  assert.equal(usage.status, 200); assert.deepEqual(await usage.json(), { ok: true });
  assert.equal(feedback.writes.at(-1)!.sql, "INSERT INTO usage_events (channel, action, client_family, created_at) VALUES ('web_human', 'query_run', NULL, ?)");
  const thumb = {
    kind: "thumb", client_id: "123e4567-e89b-42d3-a456-426614174000", page: "/spaces/S1/", space_id: "S1",
    slot: "space:groups", context: "HZ", vote: "up",
  };
  const feedbackResponse = await worker.fetch(new Request(`https://${HOST}/api/feedback`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(thumb),
  }), env);
  assert.equal(feedbackResponse.status, 200); assert.deepEqual(await feedbackResponse.json(), { ok: true });
  assert.match(feedback.writes.at(-1)!.sql, /^INSERT INTO thumbs/);
});

test("rate-limit weights apply to all tools, non-tool calls and unknown tools", async () => {
  const captured = captureConsole();
  try {
    for (const metadata of TOOL_METADATA) {
      const ip = trackingLimiter("ip", true);
      const all = trackingLimiter("all", true);
      const feedback = fakeFeedback();
      const env = fakeEnv(feedback, { LIMITER_IP: ip.limiter, LIMITER_ALL: all.limiter });
      const response = await worker.fetch(legacyRequest("tools/call", {
        name: metadata.name, arguments: {},
      }, { headers: { "CF-Connecting-IP": "203.0.113.9" } }), env);
      assert.equal(response.status, 200, metadata.name);
      assert.deepEqual(ip.calls, [{ limiter: "ip", key: "ip:203.0.113.9", delta: metadata.weight }]);
      assert.deepEqual(all.calls, [{ limiter: "all", key: "all", delta: metadata.weight }]);
      assert.ok(feedback.writes.length <= 1);
    }
    for (const [label, request] of [
      ["initialize", legacyRequest("initialize", { protocolVersion: "2025-11-25", capabilities: {} })],
      ["unknown tool", legacyRequest("tools/call", { name: "not_a_tool", arguments: {} })],
      ["malformed json", rawRequest("{broken")],
    ] as const) {
      const ip = trackingLimiter("ip", true);
      const all = trackingLimiter("all", true);
      const env = fakeEnv(fakeFeedback(), { LIMITER_IP: ip.limiter, LIMITER_ALL: all.limiter });
      await worker.fetch(request, env);
      assert.deepEqual(ip.calls.map((call) => call.delta), [1], label);
      assert.deepEqual(ip.calls.map((call) => call.key), ["ip:unknown"], label);
      assert.deepEqual(all.calls.map((call) => ({ key: call.key, delta: call.delta })), [{ key: "all", delta: 1 }], label);
    }
  } finally {
    captured.restore();
  }
});

test("429 responses have the exact body, Retry-After, no-store and no analytics row", async () => {
  for (const which of ["ip", "all"] as const) {
    const captured = captureConsole();
    const feedback = fakeFeedback();
    const ip = trackingLimiter("ip", which !== "ip");
    const all = trackingLimiter("all", which !== "all");
    const env = fakeEnv(feedback, { LIMITER_IP: ip.limiter, LIMITER_ALL: all.limiter });
    let throwingDbPrepared = false;
    env.DB = {
      prepare() { throwingDbPrepared = true; throw new Error("DB should not be queried on 429"); },
    } as unknown as Env["DB"];
    try {
      const response = await worker.fetch(legacyRequest("tools/call", {
        name: "query_spaces", arguments: { conditions: [{ kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 2 }] },
      }, { headers: { "CF-Connecting-IP": "198.51.100.7" } }), env);
      assert.equal(response.status, 429);
      assert.equal(response.headers.get("retry-after"), "60");
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("content-type"), "application/json");
      assert.deepEqual(await response.json(), { jsonrpc: "2.0", id: null, error: { code: -32000, message: "rate limited" } });
      assert.equal(throwingDbPrepared, false);
      assert.equal(feedback.writes.length, 0);
      assert.deepEqual(ip.calls, [{ limiter: "ip", key: "ip:198.51.100.7", delta: 3 }]);
      assert.deepEqual(all.calls, [{ limiter: "all", key: "all", delta: 3 }]);
      const payloads = captured.payloads();
      assert.equal(payloads.length, 1);
      const payload = payloads[0];
      assert.equal(payload.event, "mcp_rate_limited");
      assert.equal(payload.status, 429);
      assert.equal(payload.rows_read, 0);
      assert.equal(payload.tool, "query_spaces");
      assert.equal(typeof payload.duration_ms, "number");
      assert.deepEqual(Object.keys(payload).sort(), ["duration_ms", "event", "rows_read", "status", "tool"]);
      for (const value of Object.values(payload)) assert.ok(!String(value).includes("198.51.100.7"));
      assert.ok(!captured.logs.join("\n").includes("CF-Connecting-IP"));
      assert.ok(!captured.logs.join("\n").includes("torsion"));
    } finally {
      captured.restore();
    }
  }
});

test("structured logs contain only allowed fields and never arguments, outputs, IPs or client names", async () => {
  const captured = captureConsole();
  try {
    const feedback = fakeFeedback();
    const env = {
      DB: {
        prepare() { return { bind() { return { async all() { return { results: [torusRow], meta: { rows_read: 1 } }; } }; } }; },
      } as unknown as Env["DB"],
      FEEDBACK_DB: feedback.db,
    } as Env;
    const response = await worker.fetch(modernRequest("tools/call", {
      name: "resolve_subject", arguments: { query: "torus:2" },
    }, { clientInfo: "claude-ai" }), env);
    assert.equal(response.status, 200);
    const payloads = captured.payloads();
    assert.equal(payloads.length, 1);
    const payload = payloads[0];
    assert.deepEqual(Object.keys(payload).sort(), ["duration_ms", "event", "rows_read", "slow", "status", "tool"]);
    assert.equal(payload.event, "mcp_call");
    assert.equal(payload.tool, "resolve_subject");
    assert.equal(payload.status, 200);
    assert.equal(payload.rows_read, 1);
    assert.equal(payload.slow, false);
    const joined = captured.logs.join("\n");
    for (const forbidden of ["torus:2", "claude-ai", "203.0.113", "198.51.100", "192.0.2", "arguments", "structuredContent"]) {
      assert.ok(!joined.includes(forbidden), forbidden);
    }
    assert.equal(feedback.writes.length, 1);
    assert.equal(feedback.writes[0].params[1], "claude");
  } finally {
    captured.restore();
  }
});

test("real D1 local database supports legacy tools/call without sessions", { skip: HAVE_DATABASE ? false : skip }, async () => {
  const db = new DatabaseSync(DATABASE);
  const feedback = fakeFeedback();
  try {
    const env = sqliteEnv(db, feedback);
    const legacy = await worker.fetch(legacyRequest("tools/call", {
      name: "read_groups", arguments: { subject: "torus:2", theory_id: "HZ", variant: "cohomology", degree: 1 },
    }), env);
    assert.equal(legacy.status, 200);
    assert.equal(legacy.headers.get("cache-control"), "no-store");
    assert.equal(legacy.headers.get("mcp-session-id"), null);
    const { rpc } = await readRpc(legacy);
    const result = (rpc.result as any).structuredContent;
    assert.equal(result.degrees[0].group.rank, 2);
    assert.equal(result.degrees[0].status, "recorded");
    assert.equal(feedback.writes.length, 1);
    assert.equal(feedback.writes[0].params[0], "read_groups");
    assert.equal(feedback.writes[0].params[1], "unknown");
  } finally {
    db.close();
  }
});
