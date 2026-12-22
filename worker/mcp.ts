/**
 * Stateless MCP /mcp route: rate limiting, request metadata, per-request
 * server construction, analytics row and safe structured logging.
 */
import { createMcpHandler } from "agents/mcp/server";
import { createD1Adapter, type D1Database } from "../lib/domain/adapters/d1.ts";
import { createAtlasReads } from "../lib/domain/reads.ts";
import { deriveClientFamily, writeMcpUsage, type ClientFamily, type FeedbackWriteDatabase } from "./analytics.ts";
import { createAtlasMcpServer, isRegisteredTool, toolWeight } from "./mcp-tools.ts";

export interface RateLimiter {
  limit(options: { key: string; delta?: number }): Promise<{ success: boolean }>;
}
export interface McpEnv {
  DB: D1Database;
  FEEDBACK_DB: FeedbackWriteDatabase;
  LIMITER_IP?: RateLimiter;
  LIMITER_ALL?: RateLimiter;
}
export interface ExecutionContextLike {
  waitUntil?(promise: Promise<unknown>): void;
  passThroughOnException?(): void;
  props?: Record<string, unknown>;
}

type BodyInfo = {
  weight: number;
  knownToolActions: string[];
  logTool: string | undefined;
  family: ClientFamily;
};
const EMPTY_INFO: BodyInfo = { weight: 1, knownToolActions: [], logTool: undefined, family: "unknown" };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
function inspectParsedBody(body: unknown): BodyInfo {
  const messages = Array.isArray(body) ? body.filter(isObject) : isObject(body) ? [body] : [];
  const toolCalls: string[] = [];
  for (const message of messages) {
    if (message.method !== "tools/call" || !isObject(message.params)) continue;
    if (typeof message.params.name === "string") toolCalls.push(message.params.name);
  }
  let weight = 1;
  for (const name of toolCalls) weight = Math.max(weight, toolWeight(name));
  const knownToolActions = toolCalls.filter((name) => isRegisteredTool(name));
  const distinctKnown = [...new Set(knownToolActions)];
  const logTool = distinctKnown.length === 1 && toolCalls.length === 1 ? distinctKnown[0] : undefined;
  return { weight, knownToolActions, logTool, family: deriveClientFamily(body) };
}
/** Reads a cloned body only for rate-limit weight, client family and analysis; never logs it. */
async function inspectRequest(request: Request): Promise<BodyInfo> {
  try {
    const text = await request.clone().text();
    if (!text) return EMPTY_INFO;
    return inspectParsedBody(JSON.parse(text) as unknown);
  } catch {
    return EMPTY_INFO;
  }
}

async function allowed(limiter: RateLimiter | undefined, key: string, delta: number): Promise<boolean> {
  if (!limiter) return true;
  try {
    const result = await limiter.limit({ key, delta });
    return result.success === true;
  } catch {
    // Availability over strict enforcement: a limiter binding error fails open.
    return true;
  }
}

function withNoStore(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store");
  headers.delete("Mcp-Session-Id");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function jsonNoStore(body: unknown, status: number, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...extraHeaders },
  });
}
function logMcpCall(tool: string | undefined, response: Response, durationMs: number, rowsRead: number): void {
  const payload: Record<string, unknown> = { event: "mcp_call" };
  if (tool) payload.tool = tool;
  payload.status = response.status;
  payload.duration_ms = durationMs;
  payload.rows_read = rowsRead;
  payload.slow = durationMs > 2000;
  console.log(JSON.stringify(payload));
}
function logRateLimited(tool: string | undefined, durationMs: number): void {
  const payload: Record<string, unknown> = { event: "mcp_rate_limited" };
  if (tool) payload.tool = tool;
  payload.status = 429;
  payload.duration_ms = durationMs;
  payload.rows_read = 0;
  console.log(JSON.stringify(payload));
}

export async function handleMcp(request: Request, env: McpEnv, ctx?: ExecutionContextLike): Promise<Response> {
  const started = Date.now();
  const isPost = request.method.toUpperCase() === "POST";
  const info = isPost ? await inspectRequest(request) : EMPTY_INFO;

  if (isPost) {
    const ipKey = `ip:${request.headers.get("CF-Connecting-IP") ?? "unknown"}`;
    const ipOk = await allowed(env.LIMITER_IP, ipKey, info.weight);
    const allOk = await allowed(env.LIMITER_ALL, "all", info.weight);
    if (!ipOk || !allOk) {
      const durationMs = Date.now() - started;
      logRateLimited(info.logTool, durationMs);
      return jsonNoStore(
        { jsonrpc: "2.0", id: null, error: { code: -32000, message: "rate limited" } },
        429,
        { "Retry-After": "60" },
      );
    }
  }

  const adapter = createD1Adapter(env.DB);
  adapter.resetRowsRead();
  const handler = createMcpHandler(() => createAtlasMcpServer(createAtlasReads(adapter)), {
    route: "/mcp",
    legacy: "stateless",
    responseMode: "auto",
    corsOptions: false,
  });

  let response: Response;
  try {
    response = await handler(request, env, ctx as never);
  } catch {
    response = jsonNoStore({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Internal server error" } }, 500);
  }

  if (isPost && info.knownToolActions.length > 0 && response.status < 400) {
    const createdAt = new Date().toISOString();
    for (const action of info.knownToolActions) {
      try {
        await writeMcpUsage(env.FEEDBACK_DB, action, info.family, createdAt);
      } catch {
        console.error("mcp analytics write failed");
      }
    }
  }

  const durationMs = Date.now() - started;
  logMcpCall(info.logTool, response, durationMs, adapter.rowsRead());
  return withNoStore(response);
}
