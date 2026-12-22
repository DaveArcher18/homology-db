import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import worker from "../worker/index.ts";
import {
  CLIENT_FAMILIES, MCP_USAGE_INSERT_SQL, deriveClientFamily, mcpUsageSql, writeMcpUsage, type ClientFamily,
} from "../worker/analytics.ts";
import {
  DATABASE, fakeFeedback, legacyRequest, modernRequest, rawRequest, readRpc, skip, sqliteEnv, trackingLimiter,
} from "./mcp-test-utils.ts";

const params = (clientInfo?: string, meta: Record<string, unknown> = {}) => ({
  params: { _meta: { ...(clientInfo ? { "io.modelcontextprotocol/clientInfo": { name: clientInfo, version: "1" } } : {}), ...meta } },
});

test("client family derivation maps self-reported metadata to the enum only", () => {
  const cases: Array<[unknown, ClientFamily]> = [
    [{ params: { clientInfo: { name: "claude-ai", version: "1" } } }, "claude"],
    [{ params: { clientInfo: { name: "Anthropic/1.0 service", version: "1" } } }, "claude"],
    [{ params: { clientInfo: { name: "claude-code", version: "1" } } }, "claude"],
    [{ params: { clientInfo: { name: "CLAUDE-desktop" } } }, "claude"],
    [{ params: { clientInfo: { name: "chatgpt", version: "1" } } }, "chatgpt"],
    [{ params: { clientInfo: { name: "OpenAI" } } }, "chatgpt"],
    [{ params: { _meta: { "openai/locale": "en-US" } } }, "chatgpt"],
    [{ params: { clientInfo: { name: "codex-mcp-client" } } }, "other"],
    [{ params: { clientInfo: { name: "opencode" } } }, "other"],
    [{ params: { clientInfo: { name: "   " } } }, "unknown"],
    [{ params: {} }, "unknown"],
    [{ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }, "unknown"],
    [params("claude-ai"), "claude"],
    [params(undefined, { "openai/subject": "secret" }), "chatgpt"],
    [[{ params: { clientInfo: { name: "claude-ai" } } }, { params: { _meta: { "openai/locale": "en" } } }], "chatgpt"],
    [[{ params: {} }, { params: { clientInfo: { name: "opencode" } } }], "other"],
    [null, "unknown"],
    ["not json", "unknown"],
  ];
  for (const [body, expected] of cases) assert.equal(deriveClientFamily(body), expected, JSON.stringify(body));
  for (const value of ["claude", "chatgpt", "other", "unknown"] as const) assert.ok(CLIENT_FAMILIES.includes(value));
});

test("usage SQL is parameterized and writes one mcp_agent row", async () => {
  const feedback = fakeFeedback();
  const createdAt = "2026-12-21T00:00:00.000Z";
  const query = mcpUsageSql("read_groups", "claude", createdAt);
  assert.equal(query.sql, "INSERT INTO usage_events (channel, action, client_family, created_at) VALUES ('mcp_agent', ?, ?, ?)");
  assert.equal(query.sql, MCP_USAGE_INSERT_SQL);
  assert.deepEqual(query.params, ["read_groups", "claude", createdAt]);
  await writeMcpUsage(feedback.db, "search_spaces", "other", createdAt);
  assert.deepEqual(feedback.writes, [{ sql: MCP_USAGE_INSERT_SQL, params: ["search_spaces", "other", createdAt] }]);
});

test("HTTP analytics writes one row per qualifying tool call, including tool errors", { skip }, async () => {
  const db = new DatabaseSync(DATABASE);
  const feedback = fakeFeedback();
  const captured: string[] = [];
  const originalLog = console.log;
  const originalError = console.error;
  console.log = (...args: unknown[]) => { captured.push(args.map(String).join(" ")); };
  console.error = (...args: unknown[]) => { captured.push(args.map(String).join(" ")); };
  try {
    const env = sqliteEnv(db, feedback);
    const beforeIso = new Date(Date.now() - 1000).toISOString();
    const modernCall = async (name: string, args: unknown, clientInfo?: string, metaExtra: Record<string, unknown> = {}) => {
      const request = modernRequest("tools/call", { name, arguments: args }, { clientInfo, metaExtra });
      return worker.fetch(request, env);
    };
    const resolved = await modernCall("resolve_subject", { query: "torus:2" }, "claude-ai");
    assert.equal(resolved.status, 200);
    const { rpc } = await readRpc(resolved);
    assert.equal((rpc.result as any).structuredContent.status, "resolved");
    const afterIso = new Date(Date.now() + 1000).toISOString();
    assert.equal(feedback.writes.length, 1);
    let row = feedback.writes[0];
    assert.equal(row.sql, MCP_USAGE_INSERT_SQL);
    assert.equal(row.params.length, 3);
    assert.equal(row.params[0], "resolve_subject");
    assert.equal(row.params[1], "claude");
    assert.equal(typeof row.params[2], "string");
    assert.ok((row.params[2] as string) >= beforeIso && (row.params[2] as string) <= afterIso);
    assert.ok(!Number.isNaN(Date.parse(row.params[2] as string)));

    const chatgpt = await modernCall("resolve_subject", { query: "torus:2" }, undefined, { "openai/locale": "en-US" });
    assert.equal(chatgpt.status, 200);
    assert.equal(feedback.writes.length, 2);
    assert.equal(feedback.writes[1].params[1], "chatgpt");

    const other = await modernCall("resolve_subject", { query: "torus:2" }, "codex-mcp-client");
    assert.equal(other.status, 200);
    assert.equal(feedback.writes.length, 3);
    assert.equal(feedback.writes[2].params[1], "other");

    const invalid = await modernCall("read_groups", { subject: "torus:2", theory_id: "HZ", variant: "cohomology" }, undefined);
    assert.equal(invalid.status, 200);
    const invalidRpc = (await readRpc(invalid)).rpc;
    assert.equal((invalidRpc.result as any).isError, true);
    assert.equal((invalidRpc.result as any).structuredContent.error.code, "invalid_arguments");
    assert.equal(feedback.writes.length, 4);
    assert.equal(feedback.writes[3].params[0], "read_groups");
    assert.equal(feedback.writes[3].params[1], "unknown");

    const query = await modernCall("query_spaces", {
      conditions: [{ kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 2 }], limit: 3,
    }, "claude-ai");
    assert.equal(query.status, 200);
    assert.equal(feedback.writes.length, 5);
    assert.equal(feedback.writes[4].params[0], "query_spaces");
    assert.equal(feedback.writes[4].params[1], "claude");
    assert.ok(feedback.writes.every((write) => write.sql === MCP_USAGE_INSERT_SQL));
    assert.ok(feedback.writes.every((write) => !write.sql.includes("query_run")));
    for (const write of feedback.writes) {
      assert.ok(CLIENT_FAMILIES.includes(write.params[1] as ClientFamily));
      assert.notEqual(write.params[1], "claude-ai");
      assert.notEqual(write.params[1], "codex-mcp-client");
    }

    const count = feedback.writes.length;
    const skipped: Request[] = [
      legacyRequest("initialize", { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "claude-ai" } }),
      legacyRequest("tools/list", {}),
      modernRequest("server/discover", {}),
      rawRequest(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized", params: {} })),
      legacyRequest("tools/call", { name: "not_a_tool", arguments: {} }),
    ];
    for (const request of skipped) await worker.fetch(request, env);
    assert.equal(feedback.writes.length, count);

    const limiter = trackingLimiter("ip", false);
    const limitedEnv = sqliteEnv(db, feedback, { LIMITER_IP: limiter.limiter });
    const limited = await worker.fetch(modernRequest("tools/call", {
      name: "resolve_subject", arguments: { query: "torus:2" },
    }, { clientInfo: "claude-ai" }), limitedEnv);
    assert.equal(limited.status, 429);
    assert.equal(feedback.writes.length, count);

    feedback.fail(true);
    const failedAnalytics = await modernRequest("tools/call", { name: "resolve_subject", arguments: { query: "torus:2" } }, { clientInfo: "claude-ai" });
    const response = await worker.fetch(failedAnalytics, env);
    assert.equal(response.status, 200);
    const rpcAfter = (await readRpc(response)).rpc;
    assert.equal((rpcAfter.result as any).structuredContent.status, "resolved");
    assert.equal(feedback.writes.length, count);
    assert.ok(captured.some((line) => line.includes("mcp analytics write failed")));
  } finally {
    console.log = originalLog;
    console.error = originalError;
    db.close();
  }
});

test("legacy tool call analytics classification never stores raw client names", { skip }, async () => {
  const db = new DatabaseSync(DATABASE);
  const feedback = fakeFeedback();
  try {
    const env = sqliteEnv(db, feedback);
    const body = JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name: "resolve_subject", arguments: { query: "torus:2" }, clientInfo: { name: "claude-code", version: "1" } },
    });
    const response = await worker.fetch(rawRequest(body), env);
    assert.equal(response.status, 200);
    const { rpc } = await readRpc(response);
    assert.equal((rpc.result as any).structuredContent.status, "resolved");
    assert.equal(feedback.writes.length, 1);
    assert.equal(feedback.writes[0].params[0], "resolve_subject");
    assert.equal(feedback.writes[0].params[1], "claude");
    assert.ok(!JSON.stringify(feedback.writes).includes("claude-code"));
  } finally {
    db.close();
  }
});
