/**
 * The only runtime database access in the project.
 *
 * The URL spelling lives in `lib/conditions.ts`, shared with the form; the
 * condition-to-SQL translation lives in `lib/query.ts`, shared with MCP.
 */

import { conditionsFromParams } from "../lib/conditions.ts";
import { buildQuery, parseLimit } from "../lib/query.ts";
import { handleFeedback } from "./feedback.ts";
import { handleMcp, type ExecutionContextLike, type RateLimiter } from "./mcp.ts";

/** Minimal D1 surface, so the worker typechecks without the Workers types package. */
interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<unknown>;
}
interface D1Database {
  prepare(sql: string): D1Statement;
}

interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  DB: D1Database;
  FEEDBACK_DB: D1Database;
  LIMITER_IP?: RateLimiter;
  LIMITER_ALL?: RateLimiter;
  ASSETS?: AssetFetcher;
}

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContextLike): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/mcp") return handleMcp(request, env, ctx);

    if (url.pathname === "/api/health") {
      try {
        const row = await env.DB.prepare(
          "SELECT value FROM meta WHERE key = 'corpus_sha256'",
        ).first<{ value: string }>();
        return Response.json({ ok: true, corpus_sha256: row?.value ?? null });
      } catch {
        return Response.json({ ok: true, corpus_sha256: null });
      }
    }

    if (url.pathname === "/api/query") {
      const { conditions, invalid } = conditionsFromParams(url.searchParams);
      if (invalid.length > 0) {
        return Response.json(
          { error: "unrecognised condition", invalid },
          { status: 400 },
        );
      }
      if (conditions.length === 0) {
        return Response.json(
          { error: "give at least one condition" },
          { status: 400 },
        );
      }
      const limit = parseLimit(url.searchParams.get("limit"));

      const { sql, params } = buildQuery(conditions, limit, 0);
      const { results } = await env.DB.prepare(sql).bind(...params).all();
      return Response.json(
        {
          results: results.map(({ id, name, kind }) => ({ id, name, kind })),
        },
        { headers: { "Cache-Control": "public, max-age=60" } },
      );
    }

    if (url.pathname === "/api/feedback" || url.pathname === "/api/usage") {
      return handleFeedback(request, url.pathname, env);
    }

    if (url.pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }

    if (env.ASSETS) return env.ASSETS.fetch(request);
    return new Response("Not found", { status: 404 });
  },
};
