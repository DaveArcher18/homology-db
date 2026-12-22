/** Aggregate MCP analytics: client-family derivation and usage_events writes. */
export const CLIENT_FAMILIES = ["claude", "chatgpt", "other", "unknown"] as const;
export type ClientFamily = (typeof CLIENT_FAMILIES)[number];

type JsonObject = Record<string, unknown>;
const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function messagesOf(body: unknown): JsonObject[] {
  if (Array.isArray(body)) return body.filter(isObject);
  return isObject(body) ? [body] : [];
}
function clientNameOf(params: JsonObject): string | null {
  const meta = isObject(params._meta) ? params._meta : null;
  const metaClient = meta?.["io.modelcontextprotocol/clientInfo"];
  if (isObject(metaClient) && typeof metaClient.name === "string") return metaClient.name;
  const clientInfo = params.clientInfo;
  if (isObject(clientInfo) && typeof clientInfo.name === "string") return clientInfo.name;
  return null;
}

/**
 * Best-effort client family from protocol self-reported metadata (openai/* meta
 * keys, modern _meta clientInfo, or legacy initialize params.clientInfo). Raw
 * names are never stored or returned.
 */
export function deriveClientFamily(body: unknown): ClientFamily {
  let hasOpenAiMeta = false;
  let name: string | null = null;
  for (const message of messagesOf(body)) {
    const params = isObject(message.params) ? message.params : null;
    if (!params) continue;
    const meta = isObject(params._meta) ? params._meta : null;
    if (meta && Object.keys(meta).some((key) => key.startsWith("openai/"))) hasOpenAiMeta = true;
    if (name === null) {
      const candidate = clientNameOf(params);
      if (candidate !== null && candidate.trim().length > 0) name = candidate;
    }
  }
  if (hasOpenAiMeta) return "chatgpt";
  if (name === null) return "unknown";
  const normalized = name.trim().toLowerCase();
  if (normalized.startsWith("anthropic") || normalized.startsWith("claude")) return "claude";
  if (normalized.startsWith("chatgpt") || normalized.startsWith("openai")) return "chatgpt";
  return "other";
}

export const MCP_USAGE_INSERT_SQL =
  "INSERT INTO usage_events (channel, action, client_family, created_at) VALUES ('mcp_agent', ?, ?, ?)";

export type SqlQuery = { sql: string; params: unknown[] };
export function mcpUsageSql(action: string, family: ClientFamily, createdAt: string): SqlQuery {
  return { sql: MCP_USAGE_INSERT_SQL, params: [action, family, createdAt] };
}

export interface FeedbackWriteDatabase {
  prepare(sql: string): { bind(...params: unknown[]): { run(): Promise<unknown> } };
}
/** Writes one aggregate row; callers catch failures so tool responses never change. */
export async function writeMcpUsage(
  db: FeedbackWriteDatabase, action: string, family: ClientFamily, createdAt: string,
): Promise<void> {
  const query = mcpUsageSql(action, family, createdAt);
  await db.prepare(query.sql).bind(...query.params).run();
}
