import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import type { Env } from "../worker/index.ts";
import type { RateLimiter } from "../worker/mcp.ts";

export const DATABASE = "/tmp/homology-db-v01.sqlite3";
export const HAVE_DATABASE = existsSync(DATABASE);
export const skip = HAVE_DATABASE ? false : "no /tmp/homology-db-v01.sqlite3; run the importer";
export const HOST = "homology-db.homology-db.workers.dev";

type SqlParam = string | number | bigint | null | Uint8Array;
export type WriteRecord = { sql: string; params: unknown[] };
export type FakeFeedback = ReturnType<typeof fakeFeedback>;

export function wrapSqlite(db: DatabaseSync): Env["DB"] {
  return {
    prepare(sql: string) {
      const bound = (params: unknown[]) => ({
        async all<T>() {
          const results = db.prepare(sql).all(...(params as SqlParam[])) as T[];
          return { results, meta: { rows_read: results.length } };
        },
        async first<T>() {
          const row = db.prepare(sql).get(...(params as SqlParam[])) as T | undefined;
          return row ?? null;
        },
        async run() {
          db.prepare(sql).run(...(params as SqlParam[]));
          return { success: true };
        },
      });
      return {
        ...bound([]),
        bind(...params: unknown[]) {
          return bound(params);
        },
      };
    },
  } as unknown as Env["DB"];
}

export function fakeFeedback() {
  const writes: WriteRecord[] = [];
  let failing = false;
  const db = {
    prepare(sql: string) {
      let params: unknown[] = [];
      const stmt = {
        bind(...values: unknown[]) {
          params = values;
          return stmt;
        },
        async run() {
          if (failing) throw new Error("feedback write failed");
          writes.push({ sql, params });
          return { success: true };
        },
        async all() {
          return { results: [] };
        },
        async first() {
          return null;
        },
      };
      return stmt;
    },
  };
  return {
    db: db as unknown as Env["FEEDBACK_DB"],
    writes,
    fail(value = true) {
      failing = value;
    },
  };
}

export function trackingLimiter(name: string, allow = true) {
  const calls: Array<{ limiter: string; key: string; delta?: number }> = [];
  let permitted = allow;
  const limiter: RateLimiter = {
    async limit(options) {
      calls.push({ limiter: name, ...options });
      return { success: permitted };
    },
  };
  return {
    limiter,
    calls,
    setAllow(value: boolean) {
      permitted = value;
    },
  };
}

export function sqliteEnv(
  db: DatabaseSync, feedback: FakeFeedback = fakeFeedback(),
  limiters: { LIMITER_IP?: RateLimiter; LIMITER_ALL?: RateLimiter } = {},
): Env {
  return {
    DB: wrapSqlite(db),
    FEEDBACK_DB: feedback.db,
    ...limiters,
  } as Env;
}

const baseHeaders = (host: string, headers: Record<string, string>) => ({
  host,
  "content-type": "application/json",
  accept: "application/json, text/event-stream",
  ...headers,
});

export function legacyRequest(
  method: string, params: unknown, options: { host?: string; headers?: Record<string, string>; id?: number; rawBody?: string } = {},
): Request {
  const host = options.host ?? HOST;
  const body = options.rawBody ?? JSON.stringify({ jsonrpc: "2.0", id: options.id ?? 1, method, params });
  return new Request(`https://${host}/mcp`, { method: "POST", headers: baseHeaders(host, options.headers ?? {}), body });
}

export function rawRequest(body: string, options: { host?: string; headers?: Record<string, string>; method?: string } = {}): Request {
  const host = options.host ?? HOST;
  return new Request(`https://${host}/mcp`, {
    method: options.method ?? "POST",
    headers: baseHeaders(host, options.headers ?? {}),
    ...(options.method && options.method !== "POST" ? {} : { body }),
  });
}

export function modernMeta(clientInfo?: string, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": {},
    ...(clientInfo ? { "io.modelcontextprotocol/clientInfo": { name: clientInfo, version: "1" } } : {}),
    ...extra,
  };
}

export function modernRequest(
  method: string, params: Record<string, unknown>, options: { host?: string; clientInfo?: string; id?: number; metaExtra?: Record<string, unknown> } = {},
): Request {
  const host = options.host ?? HOST;
  const headers: Record<string, string> = {
    host, "content-type": "application/json", accept: "application/json, text/event-stream",
    "mcp-protocol-version": "2026-07-28", "mcp-method": method,
  };
  if (typeof params.name === "string") headers["mcp-name"] = params.name;
  const mergedParams = { ...params, _meta: modernMeta(options.clientInfo, options.metaExtra) };
  return new Request(`https://${host}/mcp`, {
    method: "POST",
    headers,
    body: JSON.stringify({ jsonrpc: "2.0", id: options.id ?? 1, method, params: mergedParams }),
  });
}

export async function readRpc(response: Response): Promise<{ rpc: Record<string, unknown>; text: string }> {
  const text = await response.text();
  if ((response.headers.get("content-type") ?? "").includes("text/event-stream")) {
    const lines = text.split(/\r?\n/).filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trim()).filter(Boolean);
    const last = lines[lines.length - 1];
    return { rpc: last ? JSON.parse(last) as Record<string, unknown> : {}, text };
  }
  return { rpc: text ? JSON.parse(text) as Record<string, unknown> : {}, text };
}

export function resultOf(rpc: Record<string, unknown>): Record<string, unknown> {
  return rpc.result as Record<string, unknown>;
}
