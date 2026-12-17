# ChatGPT and Claude remote MCP client requirements for a public Cloudflare Worker endpoint

Date: 2026-12-17

Status: primary-source research note. Every requirement below is taken from
official OpenAI, Anthropic, Cloudflare, Model Context Protocol (MCP), Cursor,
Codex, OpenCode or VS Code documentation, or from the official client
repositories named in the source list. Secondary write-ups, community posts
and blogs were excluded. No live ChatGPT or Claude connection was captured;
where a value is not stated by the vendor it is recorded in
[Unknowns / could not verify](#unknowns--could-not-verify) rather than filled
in from memory.

Question asked (issue #77): what exact remote MCP requirements do ChatGPT
custom connectors and Claude custom connectors impose on a read-only, public,
unauthenticated remote MCP endpoint hosted on a Cloudflare Worker? Covered:
transport and protocol version, session handling, whether public
unauthenticated connectors are supported, authentication/OAuth requirements
even when no auth is used, tool schema and response size or timeout limits,
the connector setup UI and reachability requirements, and client identity
metadata usable for aggregate analytics. Other MCP harnesses (Codex, Cursor,
OpenCode, VS Code) are summarised after ChatGPT and Claude.

## Summary: the requirements that bind

1. **Serve one Streamable HTTP endpoint over public HTTPS, with JSON and SSE
   responses accepted.** ChatGPT lists "SSE and streaming HTTP" as supported
   protocols but requires Streamable HTTP for plugin endpoints; Claude
   recommends Streamable HTTP and still supports legacy HTTP+SSE. Cloudflare's
   `createMcpHandler` serves Streamable HTTP only. Both clients are dual-era:
   they speak current MCP `2026-07-28` and the older `initialize` handshake.
2. **Modern MCP revision is `2026-07-28`, not `2025-11-25`.** It removes
   protocol sessions and the GET stream; every POST carries `MCP-Protocol-Version`,
   `Mcp-Method` and (for calls/reads) `Mcp-Name` headers plus per-request
   `_meta`, and servers **MUST** implement `server/discover`. Earlier clients
   use the `initialize` handshake, optional `Mcp-Session-Id`, and optional GET
   SSE stream from `2025-11-25`. Do not build only against one era.
3. **Public unauthenticated connectors are supported by both ChatGPT and
   Claude.** ChatGPT offers `No authentication` and `OAuth or no
   authentication`; Claude's authentication type `none` is "supported by
   default" and its custom-connector UI offers `No sign-in`. No OAuth discovery
   endpoints, `401` challenge or `WWW-Authenticate` header are required for an
   endpoint that never asks for credentials.
4. **Tool descriptors need more than `inputSchema`.** ChatGPT requires unique
   names, non-empty descriptions, explicit boolean `readOnlyHint`,
   `destructiveHint` and `openWorldHint` annotations, and treats a missing
   `readOnlyHint` as a write action. Claude says all MCP tools must declare
   both `readOnlyHint` and `destructiveHint`. Both read server `instructions`
   (keep the first 512 characters self-contained). ChatGPT's workspace admin
   UI stops at 1,000 distinct tool names.
5. **Claude documents numeric result and timeout limits; ChatGPT does not.**
   Claude hosted surfaces: about 150,000 characters per tool result and a
   240-second tool-call timeout. Claude Code: 25,000 output tokens by default
   (`MAX_MCP_OUTPUT_TOKENS`), 16 MiB per HTTP/SSE response body or event,
   50,000-character persist-to-file threshold with a tool-opted ceiling of
   500,000 characters. No numeric ChatGPT response-size or tool-call timeout
   limit was found in official OpenAI docs.
6. **Client identity is self-reported and not uniform.** Claude documents
   `clientInfo.name` values `claude-ai`, `Anthropic` (sometimes with a service
   suffix) and `claude-code`. ChatGPT does not document its `clientInfo` value
   or User-Agent; it documents optional per-call `_meta` keys such as
   `openai/locale`, `openai/userAgent`, `openai/userLocation`,
   `openai/subject`, `openai/session` and `openai/organization`, and warns
   `openai/userAgent` is not a stable way to detect the host surface. Use
   these only for aggregate telemetry, never authorization.
7. **Cloudflare free-tier limits shape the design, not MCP compatibility.**
   Free Workers allow 100,000 requests/day and 10 ms CPU per request; HTTP-
   triggered Workers have no wall-clock duration limit and no enforced
   response body size limit. Each MCP conversation generates several HTTP
   requests (discover/initialize, `tools/list`, `tools/call`, refreshes), and
   D1 allows 50 queries per Worker invocation on Free. Cloudflare's stateless
   handler accepts legacy tools calls without a session ID but returns 405
   for GET and DELETE and cannot push server-initiated requests.

## 1. Protocol and transport

### 1.1 Current and previous MCP revisions

Verified on [MCP Versioning](https://modelcontextprotocol.io/specification/versioning)
(accessed 2026-12-17): the current protocol revision is **`2026-07-28`**. The
versioning page says "The protocol version will not be incremented when the
protocol is updated, as long as the changes maintain backwards
compatibility", so "current" is not a fixed version number.

| Revision | Era | What a remote HTTP server must do | Source |
| --- | --- | --- | --- |
| `2026-07-28` | Current, "modern" | Single MCP endpoint supporting POST. Every JSON-RPC message is its own POST. Client sends `Accept: application/json, text/event-stream`. Every POST carries `MCP-Protocol-Version` matching `params._meta["io.modelcontextprotocol/protocolVersion"]`, `Mcp-Method`, and `Mcp-Name` for `tools/call`, `resources/read`, `prompts/get`. No protocol sessions, no GET stream, no `Mcp-Session-Id`. Servers **MUST** implement `server/discover`. Servers **MUST** validate `Origin` (403 if present and invalid). Responses are JSON or a per-request SSE stream. `Last-Event-ID` resumption is not supported. | [Streamable HTTP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [Versioning 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning), [Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover) |
| `2025-11-25` and earlier | Legacy, "initialization-based" | `initialize` handshake first, then `notifications/initialized`. `clientInfo` travels in the `initialize` request. Server **MAY** return `Mcp-Session-Id` in the initialize response; client **MUST** echo it; server answers 404 for an expired session and client starts a new session. Client sends `MCP-Protocol-Version` on subsequent requests (omitted header may be treated as `2025-03-26`). HTTP GET may open an SSE stream or server returns 405; DELETE may terminate a session or return 405. `Last-Event-ID` resumption is optional. | [Transports 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports), [Lifecycle 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle) |
| `2024-11-05` HTTP+SSE | Deprecated | Separate GET SSE endpoint and POST endpoint. Deprecated since `2025-03-26`; new implementations SHOULD NOT adopt it. | [Streamable HTTP 2026-07-28, "HTTP+SSE Transport"](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [Transports 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) |

Protocol-level detail that matters for a stateless Worker:

- **Origin validation is mandatory in both eras.** For `2026-07-28`,
  Streamable HTTP says servers **MUST** validate the `Origin` header on all
  incoming connections and return HTTP 403 if the header is present and
  invalid; for `2025-11-25` it carries the same warning. Servers SHOULD
  implement proper authentication for all connections, and MUST NOT rely on
  `clientInfo` or `serverInfo` for security decisions.
  ([Streamable HTTP 2026-07-28](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http),
  [Transports 2025-11-25](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports),
  [Base protocol `_meta`](https://modelcontextprotocol.io/specification/2026-07-28/basic/index))
- **Legacy sessions are optional for the server, not the client.** If no
  `Mcp-Session-Id` is returned, the client has no session to echo. If the
  server does issue one, the client must echo it and restart after 404.
  ([Transports 2025-11-25, "Session Management"](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports))
- **Modern is per-request, not per-connection.** The `2026-07-28` base
  protocol says MCP is stateless and servers MUST NOT rely on prior requests
  to establish context; every request supplies protocol version, client
  capabilities and SHOULD supply `clientInfo` in `_meta`. Clients SHOULD
  cache the server's era per origin, and a dual-era server may serve both eras
  concurrently on one endpoint.
  ([Base protocol, "Statelessness"](https://modelcontextprotocol.io/specification/2026-07-28/basic/index),
  [Versioning compatibility matrix](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning))
- **Server identity** is in `_meta["io.modelcontextprotocol/serverInfo"]` on
  responses and in `server/discover`; `serverInfo` and `clientInfo` are
  self-reported and not verified by the protocol.
  ([Base protocol `_meta`](https://modelcontextprotocol.io/specification/2026-07-28/basic/index),
  [Discovery](https://modelcontextprotocol.io/specification/2026-07-28/server/discover))

### 1.2 What ChatGPT and Claude actually support

| Client | Streamable HTTP | Legacy HTTP+SSE | Protocol revision statements | Source |
| --- | --- | --- | --- | --- |
| **ChatGPT custom connector** | Yes; "Supported MCP protocols: SSE and streaming HTTP"; production endpoint "must support the MCP streamable HTTP transport" | Listed as supported for custom MCP servers, but plugin deployment guidance requires Streamable HTTP | MCP Events page: "ChatGPT supports MCP Events over Streamable HTTP using `initialize`, or over MCP 2.0 HTTP (protocol version `2026-07-28`)." Normal custom-connector docs do not publish a version list or session behaviour | [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server), [Build an MCP server](https://developers.openai.com/plugins/build/mcp-server), [MCP Events](https://developers.openai.com/plugins/build/mcp-events) |
| **Claude custom connector / Claude apps** | Recommended transport; "Use Streamable HTTP" | Supported and explicitly deprecated: URL ending in `/sse` selects older SSE transport; Claude Code tries HTTP then switches to SSE | "Target specification version `2026-07-28`, and keep serving older versions from the same endpoint. Some Claude connections use the older `initialize` handshake without asking first." Claude asks versions with `server/discover`; answer within a second or two and list `2026-07-28`, otherwise Claude uses `initialize`. Older versions get `2025-11-25` and earlier. Claude Code v1 (TS SDK 1.x) stops at `2025-11-25`; v2 (TS SDK 2.0) adds `2026-07-28` and probes the server | [Build an MCP server for Claude](https://claude.com/docs/connectors/building/index), [MCP elicitation](https://claude.com/docs/connectors/building/elicitation), [Add a connector that isn't in the directory](https://claude.com/docs/connectors/custom/remote-mcp), [Claude Code MCP](https://code.claude.com/docs/en/mcp) |

Claude's authorization requirements, when OAuth is used, reference protocol
versions `2025-03-26`, `2025-06-18` and `2025-11-25` authorization
specifications; that is separate from which MCP tool-protocol revision Claude
negotiates. ([Build an MCP server for Claude, "If you use OAuth"](https://claude.com/docs/connectors/building/index),
[Authentication for connectors](https://claude.com/docs/connectors/building/authentication))

### 1.3 Session handling and what Cloudflare's handler does

Cloudflare's current remote MCP guidance is a **stateless** `createMcpHandler`
from the Agents SDK (`agents/mcp/server`), not a `McpAgent` Durable Object:

- `createMcpHandler(factory, options)` creates a fresh MCP server per request;
  the docs say "The handler is stateless: it builds a fresh server for every
  request, so you do not need a Durable Object, protocol session, or
  WebSocket." Default route is `/mcp`, default `responseMode` is `"auto"`
  (JSON or SSE), and default `legacy` is `"stateless"`.
  ([MCP Server handler API](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/))
- The **modern** lane uses MCP SDK v2 per-request metadata. In the default
  **`legacy: "stateless"`** lane, Cloudflare says: each POST creates a new
  server and transport; HTTP GET and DELETE return `405`; no MCP session ID
  persists; pushed elicitation, sampling and roots requests fail immediately;
  standalone streams, resumability, replay and session deletion are
  unavailable. `legacy: "reject"` disables legacy clients.
  ([MCP Server handler API, "Compatibility with legacy clients"](https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/))
- Cloudflare's transport page states `createMcpHandler` serves Streamable
  HTTP only and SSE "has been deprecated in favor of Streamable HTTP."
  ([Cloudflare MCP Transport](https://developers.cloudflare.com/agents/model-context-protocol/protocol/transport/))
- `legacy: "stateless"` is sufficient for ordinary tools/prompts/resources
  calls from legacy clients, but cannot hold a legacy `Mcp-Session-Id` or
  provide server-initiated requests. That matches a read-only, tools-only
  endpoint; it means a legacy client's `tools/call` request carries no
  `clientInfo` from its earlier `initialize` exchange unless the client
  sends its own per-request metadata.

## 2. ChatGPT custom connectors / plugins

ChatGPT's current user-facing name is **Plugins**: the Add custom MCP server
flow now lives under [ChatGPT Plugins](https://chatgpt.com/plugins) and the
Help Center says "In the current Plugins experience, add a custom MCP server
directly from Plugins. You don't need to turn on Developer Mode first."
([Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt),
updated "9 hours ago" on access date 2026-12-17; [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server))

### 2.1 Transport and protocol

- Supported MCP protocols: "SSE and streaming HTTP". Custom MCP servers can
  expose read and write tools. `search` and `fetch` are **not required** for
  custom connected servers; they remain useful only for deep research and
  company knowledge compatibility.
  ([Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server),
  [Connecting custom MCP servers FAQ](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt),
  [Building MCP servers for plugins and API integrations](https://developers.openai.com/api/docs/mcp))
- For a public plugin endpoint, OpenAI requires the server to "Support the
  MCP streamable HTTP transport", respond at a stable HTTPS URL (typically
  ending `/mcp`), preserve auth boundaries, and log failed initialization and
  tool calls. For plugin submission do not rely on Secure MCP Tunnel alone,
  a temporary tunnel or a local endpoint; the endpoint must be publicly
  reachable over HTTPS. Secure MCP Tunnel is a valid option for private
  servers in a custom connector.
  ([Build an MCP server, "Deploy the endpoint"](https://developers.openai.com/plugins/build/mcp-server),
  [Connect and test your plugin](https://developers.openai.com/plugins/deploy/connect-chatgpt),
  [Remote MCP server review requirements](https://developers.openai.com/plugins/deploy/app-review))
- ChatGPT reads the MCP `instructions` field returned during initialization
  alongside tool metadata; the docs say to keep the most important details in
  the first 512 characters. It respects `readOnlyHint`; tools without that
  hint are treated as write actions. OpenAI docs do not state a fixed
  `protocolVersion` or whether ChatGPT chooses `initialize` or
  `2026-07-28` for ordinary custom connector calls; both are documented as
  supported in different pages. See [Unknowns](#unknowns--could-not-verify).
  ([Build an MCP server](https://developers.openai.com/plugins/build/mcp-server),
  [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server),
  [MCP Events](https://developers.openai.com/plugins/build/mcp-events))

### 2.2 Authentication, including public unauthenticated connectors

- When adding a custom MCP server, ChatGPT's authentication choices are
  **OAuth**, **No authentication**, and **OAuth or no authentication**.
  Mixed authentication means "the initialize and list tools APIs use no auth,
  and tools use OAuth or no auth based on the security schemes set on their
  tool metadata."
  ([Add custom MCP server, "How to use"](https://developers.openai.com/api/docs/guides/custom-mcp-server))
- With `No authentication`, no OAuth client registration, discovery
  metadata, redirect URI or token endpoint is involved. OpenAI advises
  authentication only when a tool reads private data or takes action, and
  says many plugin MCP servers "can operate in a read-only, anonymous mode."
  ([Build an MCP server](https://developers.openai.com/plugins/build/mcp-server),
  [Authentication, opening](https://developers.openai.com/plugins/build/auth))
- If authentication is used later, OpenAI expects an OAuth 2.1 flow
  conforming to the MCP authorization spec (`2025-11-25` link on the page):
  protected resource metadata reachable at
  `/.well-known/oauth-protected-resource` or advertised through a `401`
  `WWW-Authenticate` challenge; authorization-server discovery metadata;
  `resource` echoed on authorization and token requests; PKCE `S256`;
  CIMD, DCR or a predefined client; redirect URI
  `https://chatgpt.com/connector_platform_oauth_redirect` when issuer
  requirements are met or `https://chatgpt.com/connector/oauth/{callback_id}`
  otherwise. ChatGPT presents an OpenAI-managed mTLS client certificate
  (`SAN dnsName mtls.prod.connectors.openai.com`) when connecting to MCP
  servers; it does not support machine-to-machine OAuth grants or custom API
  keys. Tool-level OAuth UI requires both per-tool `securitySchemes`
  (`noauth` / `oauth2`) and runtime `_meta["mcp/www_authenticate"]` errors.
  ([Authentication](https://developers.openai.com/plugins/build/auth),
  [Troubleshooting](https://developers.openai.com/plugins/deploy/troubleshooting))
- For a public unauthenticated endpoint, none of the OAuth artefacts above
  need exist. Do not return a `401` challenge as a normal response path.

### 2.3 Setup UI, plans and reachability

- Current add flow: go to **ChatGPT Plugins** → plus button → **Add custom
  MCP server** → enter name and optional description → under **Connection**
  enter the public HTTPS **Server URL** (or choose **Tunnel**) → configure
  authentication → acknowledge the risk warning → **Create as a plugin** →
  install the plugin and review discovered tools and metadata. Use `@` in a
  prompt to select it. Custom MCP servers are used on **ChatGPT web only**
  (not mobile); there are no geo restrictions. ([Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt),
  [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server))
- Workspace admin path: **Admin console → Plugins → Add → Create MCP
  plugin**. **Use dynamic tools** is on by default for new workspace MCP
  plugins; turning it off creates a shared tool snapshot reviewed and
  refreshed from workspace settings. Enterprise/Edu admins can use RBAC and
  per-tool controls; only admins/owners publish. Business/Edu permission
  **Create plugins with MCPs** is off by default. ([Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt),
  [Plugin controls](https://learn.chatgpt.com/docs/enterprise/apps-and-connectors))
- Reachability: public HTTPS endpoint with a stable URL; OpenAI publishes
  ChatGPT connector egress ranges as a JSON file linked from
  [IP egress ranges](https://developers.openai.com/api/docs/guides/ip-addresses)
  (`https://openai.com/chatgpt-connectors.json`, `creationTime`
  `2026-12-10T23:20:01.620165` when fetched 2026-12-17). An IP allowlist
  identifies an OpenAI-operated network, not a user or workspace; OpenAI says
  it does not replace request authentication. ([IP egress ranges](https://developers.openai.com/api/docs/guides/ip-addresses),
  [Authentication, "Client identification"](https://developers.openai.com/plugins/build/auth))
- Plan availability is not stated consistently. The Help Center article says
  "Custom MCP server connections and full MCP support are available for
  ChatGPT Business and Enterprise/Edu customers on ChatGPT web", with
  Business owners/admins or Enterprise/Edu RBAC-controlled users creating
  them. The newer Plugins Help Center article says the plugin directory is
  available across plans, and a Sites-hosted plugin app can be created "on
  any ChatGPT plan". The developer "Add custom MCP server" page lists no
  plan restriction. Treat direct personal-plan custom MCP connections as
  unconfirmed. ([Connecting custom MCP servers in ChatGPT](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt),
  [Plugins in ChatGPT](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt))

### 2.4 Tool schema, counts, response size and timeouts

| Requirement | ChatGPT-documented value | Source |
| --- | --- | --- |
| Tool definitions | Unique tool names within the server; action-oriented name/title; non-empty description explaining purpose, when to use, limitations; explicit `inputSchema`; `outputSchema` when returning `structuredContent`; accurate safety annotations | [Plugin guidelines §6](https://developers.openai.com/plugins/plugin-guidelines), [Build an MCP server](https://developers.openai.com/plugins/build/mcp-server), [Reference](https://developers.openai.com/plugins/reference) |
| Annotations | `readOnlyHint`, `destructiveHint`, `openWorldHint` must be explicit booleans in each tool's `annotations` object; `readOnlyHint: true` only for retrieval/computation with no state change. Missing `readOnlyHint` is treated as a write action | [Plugin guidelines §6.3](https://developers.openai.com/plugins/plugin-guidelines), [Add custom MCP server](https://developers.openai.com/api/docs/guides/custom-mcp-server) |
| Tool granularity | Expose each model-callable operation as a separate tool; don't hide operations behind one generic discovery/executor tool | [Plugin guidelines §6.2](https://developers.openai.com/plugins/plugin-guidelines) |
| Tool count | Workspace admin dynamic tools row shows **Tool limit reached** at **1,000 distinct tool names**, including tools that are off (workspace-level cap across members' connections) | [Plugin controls, "Choose which tools members can use"](https://learn.chatgpt.com/docs/enterprise/apps-and-connectors) |
| Server instructions | Returned in `initialize`; keep first 512 characters self-contained; used by ChatGPT and Codex alongside tool metadata | [Build an MCP server](https://developers.openai.com/plugins/build/mcp-server) |
| `_meta` fields on tool descriptor | `_meta["openai/toolInvocation/invoking"]` and `_meta["openai/toolInvocation/invoked"]` ≤ 64 chars; `_meta["openai/fileParams"]`, `_meta.ui.*`, `_meta["openai/profile"]`, etc. | [Reference, "Tool descriptor parameters"](https://developers.openai.com/plugins/reference) |
| Response size limit | No numeric limit found in official docs | [Unknowns](#unknowns--could-not-verify) |
| Tool-call timeout | No numeric timeout found in official docs; troubleshooting only says components feel sluggish when calls take longer than a few hundred milliseconds and recommends caching; plugin build guidance says to apply timeouts and rate limits to expensive tools | [Troubleshooting](https://developers.openai.com/plugins/deploy/troubleshooting), [Build an MCP server](https://developers.openai.com/plugins/build/mcp-server) |

## 3. Claude custom connectors

### 3.1 Transport and protocol

- A remote MCP server for Claude should use Streamable HTTP. Claude also
  supports the legacy HTTP+SSE transport, which is deprecated in favour of
  Streamable HTTP; in the custom connector dialog, a URL ending in `/sse`
  selects the older SSE transport. Avoid redirects between hosts. ([Build an MCP server for Claude](https://claude.com/docs/connectors/building/index),
  [Add a connector that isn't in the directory](https://claude.com/docs/connectors/custom/remote-mcp))
- Claude targets MCP `2026-07-28` and keeps serving older versions from the
  same endpoint. Claude first asks versions with `server/discover`; answer
  "within a second or two" and list `2026-07-28` in `supportedVersions`,
  otherwise Claude falls back to `initialize`. Some connections send the
  older `initialize` handshake immediately. On `2025-11-25` and earlier,
  do not rely on elicitation forms or links in Claude. ([Ask the user for input with MCP elicitation, "Specification version to target"](https://claude.com/docs/connectors/building/elicitation))
- Claude supports tools, prompts and resources; text and image tool results;
  text and binary resources. It does **not** support resource subscriptions,
  sampling, or advanced/draft capabilities apart from file transfers and
  Skills-over-MCP (both beta). Do not build a read-only server that relies on
  sampling or resource subscriptions. ([Build an MCP server for Claude, "Decide what the server exposes"](https://claude.com/docs/connectors/building/index))
- Claude Code `v1` runtime uses MCP TypeScript SDK 1.x and stops at
  `2025-11-25`; `v2` uses SDK 2.0 and adds `2026-07-28`, automatically
  probing servers and falling back where unsupported. ([Claude Code MCP, "MCP client runtimes"](https://code.claude.com/docs/en/mcp))

### 3.2 Authentication, including public unauthenticated connectors

Claude supports these authentication types for remote MCP servers; `none` is
supported by default:
([Authentication for connectors, "Supported authentication types"](https://claude.com/docs/connectors/building/authentication))

| Type | Meaning | Custom connector availability |
| --- | --- | --- |
| `none` | No authentication (authless server) | Supported by default |
| `static_headers` | Fixed credential in request header (API key or bearer token) | Free, Pro, Max, Ultra, Team, Enterprise custom connectors |
| `oauth_dcr` | OAuth 2.0 with Dynamic Client Registration (RFC 7591) | Supported by default |
| `oauth_cimd` | OAuth 2.0 with Client ID Metadata Document | Supported by default |
| `oauth_anthropic_creds` | OAuth with Anthropic-held client credentials | Via developer portal |
| `custom_connection` | Custom URL or OAuth credentials entered at connection time | Contact Anthropic |

- The **Add custom connector** dialog offers **OAuth** / **Sign in now**,
  **Sign in when needed** (Claude connects without credentials and prompts
  when the server asks), **API key**, **No sign-in**, and request headers.
  With **No sign-in**, "anyone with access to the server URL can use the
  connector." For authless endpoints, choose **No sign-in**. Request headers
  are fixed, usable on all plans, limited to four, and custom header names
  require Anthropic approval; authentication settings cannot be edited after
  adding (remove and re-add). ([Add a connector that isn't in the directory, "Choose authentication settings" and "Authenticate with request headers"](https://claude.com/docs/connectors/custom/remote-mcp))
- Plan and setup: a connector by URL works on Free, Pro, Max, Ultra, Team
  and Enterprise; on Free you can add one custom connector. On Team and
  Enterprise an Owner adds the connector for the organisation (Enterprise
  members with library-management custom roles can too). ([Add a connector that isn't in the directory](https://claude.com/docs/connectors/custom/remote-mcp))
- If OAuth is used later, Claude is stricter than generic MCP in specific
  ways: answer unauthenticated requests with `401` (Claude ignores a
  `WWW-Authenticate` header on a `200`); point `WWW-Authenticate` at RFC 9728
  protected-resource metadata; list primary authorization server first and
  serve RFC 8414 or OIDC discovery; support PKCE `S256`; register/handle the
  redirect `https://claude.ai/api/mcp/auth_callback` for hosted surfaces and
  loopback redirects for Claude Code; support CIMD or DCR; echo `resource`;
  accept form-encoded token requests; respond to discovery/registration/token
  endpoints within 10 seconds and refresh within 30 seconds; no
  `client_credentials` grant. None of this is needed for `none`. ([Authentication for connectors](https://claude.com/docs/connectors/building/authentication))

### 3.3 Setup UI and reachability

- User flow: open [Claude connectors](https://claude.ai/customize/connectors)
  → **Add** → **Add custom connector** → enter the remote HTTPS MCP server
  URL (example `https://mcp.example.com/mcp`) and name → check the detected
  name/sign-in settings, selecting **No sign-in** for an authless endpoint →
  **Add** → **Connect** if shown. On Team/Enterprise: **Organization settings
  > Connectors → Add**. ([Add a connector that isn't in the directory](https://claude.com/docs/connectors/custom/remote-mcp))
- Claude connects to hosted connectors from Anthropic's infrastructure, so
  the endpoint must be reachable from the public internet on port 443, with
  a publicly resolvable hostname. Claude Code connects from the user's
  machine (which is why something that works in Claude Code or `curl` can
  still fail on claude.ai). ([Add a connector that isn't in the directory](https://claude.com/docs/connectors/custom/remote-mcp),
  [Troubleshooting](https://claude.com/docs/connectors/building/troubleshooting))
- Hostname validation is strict: every resolved address must be globally
  routable. Claude rejects private `10.0.0.0/8`, `172.16.0.0/12`,
  `192.168.0.0/16`, CGNAT `100.64.0.0/10`, loopback/link-local, mixed
  public/non-public answers, and hostnames with no public IPv4 `A` record
  ("Connectors are IPv4-only, so a hostname that only publishes `AAAA`
  records can't be reached"). A Cloudflare Workers `workers.dev` hostname is
  a normal public hostname, but this requirement excludes IPv6-only custom
  domains. ([Troubleshooting, "Hostname resolves to a private IP"](https://claude.com/docs/connectors/building/troubleshooting))
- Do not redirect the registered MCP URL to a different host: Claude follows
  redirects but drops `Authorization` on cross-host redirects, causing an
  unauthenticated `401` and "Authorization with the MCP server failed."
  Register the URL that actually answers. ([Troubleshooting, "Your server URL redirects to a different host"](https://claude.com/docs/connectors/building/troubleshooting))
- Anthropic publishes outbound IP ranges for allowlisting
  (`160.79.104.0/21`, `153.61.208.0/20`, which includes the connector
  sub-ranges), and warns that these are shared by all Anthropic customers and
  show only that traffic came through Anthropic, not which customer, so they
  are not access control. Claude's troubleshooting also warns that overly
  strict `Origin`-header validation can reject Anthropic's requests; the
  exact Origin header is not documented. ([IP addresses](https://platform.claude.com/docs/en/api/ip-addresses),
  [Test your connector, "Debug connection failures"](https://claude.com/docs/connectors/building/testing))

### 3.4 Tool schema, response size and timeout limits

| Requirement | Claude-documented value | Source |
| --- | --- | --- |
| Tool annotations | "All MCP tools must declare both of these annotations": `readOnlyHint` and `destructiveHint` | [What is MCP, "Tool hints"](https://claude.com/docs/connectors/building/mcp) |
| Maximum tool result size — claude.ai and Desktop | ~150,000 characters | [Build an MCP server for Claude, "Design within the size and timeout limits"](https://claude.com/docs/connectors/building/index) |
| Tool-call timeout — claude.ai and Desktop | 240 seconds per tool call | [Build an MCP server for Claude, "Design within the size and timeout limits"](https://claude.com/docs/connectors/building/index) |
| Claude Code output limit | 25,000 tokens default, configurable with `MAX_MCP_OUTPUT_TOKENS`; warning at 10,000 tokens; over-limit successful text results are saved to a file and replaced by a path | [Claude Code MCP, "MCP output limits and warnings"](https://code.claude.com/docs/en/mcp) |
| Claude Code HTTP/SSE response size | 16 MiB per JSON response body or SSE event after decompression; larger responses fail | [Claude Code MCP, "MCP output limits and warnings"](https://code.claude.com/docs/en/mcp) |
| Claude Code text-result thresholds | 50,000 characters triggers persist-to-file; tool can set `_meta["anthropic/maxResultSizeChars"]` up to 500,000; error text over ~11,000 chars keeps first/last 5,000 | [Claude Code MCP, "MCP output limits and warnings"](https://code.claude.com/docs/en/mcp) |
| Claude Code timeouts | Server startup timeout default 30 s (`MCP_TIMEOUT`); default 60 s to start responding per request for HTTP/SSE/connector servers; idle call fails after 5 min on HTTP/SSE/WS/connector (30 min stdio); per-server `timeout` or `MCP_TOOL_TIMEOUT` caps whole call (about 28 h if unset) | [Claude Code MCP, "Time limits on MCP tool calls"](https://code.claude.com/docs/en/mcp), [Claude Code MCP quickstart, "Connection timed out at startup"](https://code.claude.com/docs/en/mcp-quickstart) |
| Elicitation limits (only if used) | Chat: ~90 s answer, keep 9 rounds, 4 requests per result, 10 requests total, <32 KiB `requestState`, 64 form fields, 4,000-char message, 8 KiB link | [MCP elicitation](https://claude.com/docs/connectors/building/elicitation) |

## 4. Other MCP harnesses for a standard remote endpoint

| Harness | Remote transport and protocol | Auth and headers | Timeouts / limits | Client identity documented or in official source |
| --- | --- | --- | --- | --- |
| **Codex** (OpenAI) | STDIO and Streamable HTTP only; no SSE row. Server `instructions` read during initialization; keep first 512 chars self-contained. Source has modern `2026-07-28` discovery code and defaults `initialize` params to protocol `2025-06-18` | `url`, optional `bearer_token_env_var`, `auth = "oauth"` (default) or `"chatgpt"`, `http_headers`, `env_http_headers`, `http_headers_helper`; CIMD/DCR/pre-registered OAuth; can connect with no credential if none resolves | `startup_timeout_sec` default 10 s; `tool_timeout_sec` default 60 s; per-tool `output_token_limit`; tools allow/deny lists | Official source builds `Implementation::new("codex-mcp-client", CARGO_PKG_VERSION).with_title("Codex")` |
| **Cursor** | `stdio`, `SSE`, `Streamable HTTP`; remote entries use `url` and optional `headers` in `.cursor/mcp.json` / `~/.cursor/mcp.json` | OAuth with PKCE, DCR, or static client credentials (`auth.CLIENT_ID` etc.); fixed redirect URLs `https://www.cursor.com/agents/mcp/oauth/callback` and `http://localhost:8787/callback`; static headers | Not documented on the MCP page | Not documented on the MCP page |
| **OpenCode** | Remote servers use **Streamable HTTP** only ("Remote server uses the MCP Streamable HTTP transport and requires an absolute URL"); `type: "remote"`, `url`, optional `headers` | OAuth enabled by default unless `oauth: false`; supports pre-registered client, CIMD, DCR; custom headers | `timeout.startup` 30 s; `timeout.catalog` 30 s; `timeout.execution` 12 h; `protocol`: `auto` (probes `server/discover` for `2026-07-28`, falls back to legacy `initialize` up to `2025-11-25`), `legacy`, or `2026-07-28` | Docs: sends `_meta["ai.opencode/sessionID"]` on `tools/call`. Source default: `clientInfo: { name: "opencode", version: "unknown" }` unless supplied; OAuth CIMD document has `client_name: "opencode"` |
| **VS Code** | Add server by URL choosing **HTTP (HTTP or Server-Sent Events)** or by stdio launch command | Guided sign-in/trust; publisher authentication instructions; personal or workspace `.mcp.json` | Not documented on the setup page | Not documented on the setup page |

Sources: [Codex MCP](https://developers.openai.com/codex/mcp), [Codex source `codex-rs/codex-mcp/src/rmcp_client.rs`](https://github.com/openai/codex/blob/main/codex-rs/codex-mcp/src/rmcp_client.rs),
[Codex config reference](https://developers.openai.com/codex/config-file/config-reference),
[Cursor MCP docs](https://cursor.com/docs/context/mcp),
[OpenCode MCP servers](https://opencode.ai/docs/mcp-servers/),
[OpenCode source `packages/core/src/mcp/client.ts`](https://github.com/anomalyco/opencode/blob/dev/packages/core/src/mcp/client.ts),
[OpenCode CIMD document](https://opencode.ai/oauth/opencode/client.json),
[VS Code MCP servers](https://code.visualstudio.com/docs/agent-customization/mcp-servers).
The Cursor page at the cited URL currently labels the client "Grok Build" in
its body (access date 2026-12-17); its transport and configuration content is
still the Cursor-published MCP reference linked by Cloudflare's
[Test a Remote MCP Server](https://developers.cloudflare.com/agents/model-context-protocol/guides/test-remote-mcp-server/).

**What a standard remote endpoint needs for these harnesses:** one public
HTTPS Streamable HTTP endpoint that accepts `Accept: application/json,
text/event-stream`, supports `initialize` (legacy) and optionally
`server/discover` (`2026-07-28`), returns JSON or SSE, tolerates no auth and
no custom headers, and keeps tool output small. Codex, Cursor, OpenCode and
VS Code all allow either no auth or optional user-supplied headers; none
requires a bespoke path or protocol extension for a public read-only tool
server.

## 5. Client identity metadata and distinguishing client family

**Separation of evidence.** There was no live capture from ChatGPT or Claude
in this research. The values below are (a) protocol-mandated fields from the
MCP specification, (b) vendor-documented client behaviour or vendor-hosted
metadata documents, or (c) values read from official client repository source
code. Exact ChatGPT/Claude `User-Agent` and `Origin` header values on ordinary
MCP requests were not found in official documentation; see
[Unknowns](#unknowns--could-not-verify).

### 5.1 Signals available at the Worker

| Signal | Where it appears | Documented/claimed values | Reliability and use |
| --- | --- | --- | --- |
| `clientInfo` | Legacy: `initialize` params. Modern: `params._meta["io.modelcontextprotocol/clientInfo"]` on any request (clients SHOULD include it on every request) | Shape is MCP `Implementation`: `name`, optional `title`, `version`, `description`, `icons`, `websiteUrl` | Self-reported, unauthenticated; protocol says not verified, SHOULD NOT change behaviour or drive security. Good for coarse telemetry only |
| Claude `clientInfo.name` | Same | Anthropic docs: you may see `"name": "claude-ai"`, `"name": "Anthropic"`, sometimes with a service suffix, or `"name": "claude-code"`. Example `{ "clientInfo": { "name": "Anthropic", "version": "1.0.0" } }`; both name and version vary across surfaces, paths and releases | Claude explicitly says use `clientInfo` for telemetry and coarse feature detection only, never authorization; match case-insensitively and allow suffixes rather than exact version gates |
| ChatGPT OpenAI `_meta` fields | Client-provided `_meta` on `initialize` and/or tool calls | `_meta["openai/locale"]` (BCP 47) on initialize + tool calls (older `_meta["webplus/i18n"]`); `_meta["openai/userAgent"]` (string, optional best-effort, tool calls); `_meta["openai/userLocation"]` (coarse city/region/country/timezone/longitude/latitude, tool calls); `_meta["openai/subject"]` (anonymized user id); `_meta["openai/session"]` (anonymized conversation id); `_meta["openai/organization"]` (anonymized org id when available) | OpenAI warns `openai/userAgent` is "optional, best-effort metadata rather than a stable way to detect which host surface is calling your server"; hints only, tolerate absence, never authorization. Presence of any `openai/*` key is a documented ChatGPT-signal when present, not guaranteed |
| ChatGPT `clientInfo.name` / version | Same | Not documented by OpenAI in the pages checked | Unknown; capture from real logs before relying on it |
| User-Agent header | HTTP request; Cloudflare passes all request headers through to the Worker | No exact ChatGPT or Claude MCP request User-Agent documented. Claude Desktop's **Web Fetch** tool documents `Claude/<app version>`, a different feature. OpenAI's `_meta["openai/userAgent"]` is an optional hint, not a replacement for the HTTP header | Log and bucket product token + version; treat as auxiliary. Do not gate on exact strings without observing real clients; do not assume header is absent or present |
| Codex source `clientInfo` | Legacy initialize from official repo | `name`: `codex-mcp-client`, `title`: `Codex`, `version`: Cargo package version; initialize params built with protocol version `2025-06-18` (source also contains `2026-07-28` negotiation code) | Source-derived as of 2026-12-17; useful as exact repo fact, changes by release |
| OpenCode source `clientInfo` | Initialize / modern per-request metadata | Default `{ name: "opencode", version: "unknown" }` in `packages/core/src/mcp/client.ts` unless caller supplies; docs separately send `_meta["ai.opencode/sessionID"]` on `tools/call` | Source-derived; `ai.opencode/sessionID` is an OpenCode-family marker but opaque and may be absent |
| Protocol headers | Every POST | `MCP-Protocol-Version` (`2026-07-28` or `2025-11-25`/earlier); modern adds `Mcp-Method`, `Mcp-Name`, `Mcp-Param-*`; legacy may add `Mcp-Session-Id` | Identifies protocol era and method, not client family. Mismatched modern headers must be rejected 400 `HeaderMismatch` |
| Cloudflare-added headers | Worker request headers | `CF-Connecting-IP`; `X-Forwarded-For`; `CF-IPCountry` only if the visitor-location Managed Transform is enabled; Cloudflare overwrites `Accept-Encoding` to `br, gzip` and `Connection` to `Keep-Alive` | IP-based attribution is coarse; see IP range caveat below |
| Vendor egress IP ranges | Source IP / `CF-Connecting-IP` | Anthropic: `160.79.104.0/21`, `153.61.208.0/20` (connectors from `160.79.104.0/21` or `153.61.216.0/21`); shared across customers and services, "not your only access control". OpenAI: `https://openai.com/chatgpt-connectors.json` prefixes; identifies OpenAI network, not user or workspace | Weak family hint at best; Anthropic ranges also cover webhooks, git hosts, etc.; do not treat as authentication |
| OAuth CIMD `client_id` | Only during OAuth flows, not authless requests | ChatGPT CIMD `https://chatgpt.com/oauth/client.json`, `client_name: "ChatGPT"`; Claude Code CIMD `https://claude.ai/oauth/claude-code-client-metadata`, `client_name: "Claude Code"`; OpenCode CIMD `client_name: "opencode"` | Not present for a no-auth endpoint; relevant only if OAuth is added later |

### 5.2 Practical aggregate-analytics approach

For a read-only public endpoint with aggregate-only analytics, a workable
signal stack in descending order of usefulness is:

1. **Presence of `_meta["openai/*"]` keys on parsed POST bodies.** Any
   `openai/locale`, `openai/userAgent`, `openai/subject`, `openai/session`
   or `openai/organization` key is a ChatGPT-documented signal (when
   provided). Treat absence as "not ChatGPT / unknown", never as proof of a
   non-ChatGPT family.
2. **`clientInfo.name` and `title`** parsed from legacy `initialize` or
   modern per-request `_meta`. Classify Claude family on names matching
   `claude-ai`, `anthropic` (allow a service suffix), or `claude-code`;
   classify OpenCode on `opencode`; classify Codex on `codex-mcp-client`.
   Keep a separate `unknown` bucket and record the raw self-reported name
   (length-capped) separately from the classified family. Do not reject on
   exact `version`; keep version as a sub-dimension.
3. **User-Agent bucket.** Record only a normalized product token and version
   family, not the full string, and only after verifying values from real
   logs. Do not hardcode unverified ChatGPT or Claude MCP User-Agent strings.
4. **Protocol era and method** from `MCP-Protocol-Version` or body `_meta`,
   plus `Mcp-Method` (modern) or JSON-RPC `method` (legacy). These explain
   traffic mix (for example, legacy `initialize` vs modern `server/discover`)
   and help interpret missing `clientInfo` on legacy stateless calls.
5. **Egress IP range** as a coarse, aggregated second opinion (counters like
   `anthropic_egress_seen`) if you already collect it; do not store raw IPs
   for an aggregate report unless the site's privacy notice discloses it.

Two structural traps follow directly from the protocol and the stateless
handler:

- **Legacy `clientInfo` only appears on `initialize`; modern clients SHOULD
  send it on every request.** With Cloudflare's default stateless legacy
  lane there is no persisted session linking a later `tools/call` to the
  earlier `initialize`, so you can count legacy initializations by client
  family but cannot reliably attribute every legacy tool call to that family
  from `clientInfo` alone. Per-call OpenAI `_meta` keys, User-Agent, protocol
  era or coarse IP evidence fill part of that gap. If exact legacy
  per-conversation attribution matters, a stateful design that issues a
  session ID (or another explicit correlation ID) would be needed; that is a
  design choice, not a vendor requirement.
- **Client identity is spoofable and self-reported.** The MCP spec says
  neither `clientInfo` nor `serverInfo` is verified and they SHOULD NOT gate
  behaviour or security. Use the classification only for aggregate counts,
  never to expose extra data, skip rate limits, or make authorization
  decisions.

OpenAI's plugin guidelines also say not to engage in surveillance, tracking
or behavioural profiling, including metadata such as timestamps, IP addresses
or query patterns, unless explicitly disclosed, narrowly scoped, subject to
meaningful user control and aligned with its usage policies. Claude's docs
narrow `clientInfo` use to telemetry and coarse feature detection. Keep
analytics aggregate, disclosed and minimal.
([OpenAI Plugin guidelines §4.3](https://developers.openai.com/plugins/plugin-guidelines),
[Claude Test your connector, "Detect Claude as the client"](https://claude.com/docs/connectors/building/testing))

## 6. What this implies for a public unauthenticated Cloudflare Worker endpoint

### 6.1 Conformance checklist

| Requirement | Practical implementation on the Worker |
| --- | --- |
| Public HTTPS URL, stable origin, no cross-host redirect | Workers `*.workers.dev` or custom domain; register the exact MCP path (`https://<host>/mcp`). Claude custom connectors require a public IPv4 `A` record and reject redirects; ChatGPT asks for the public HTTPS Server URL |
| Streamable HTTP, modern + legacy | Use `createMcpHandler(factory, { route: "/mcp" })` from `agents/mcp/server`. Default `legacy: "stateless"` accepts legacy tools/prompts/resources and serves `2026-07-28` statelessly. Keep `legacy: "stateless"` for maximum compatibility; `legacy: "reject"` breaks clients using `initialize` |
| No auth | Configure ChatGPT auth **No authentication** and Claude custom connector **No sign-in**. Do not mount `/.well-known/oauth-*` handlers, do not return `401` challenges, do not require headers/cookies. Read-only public data only |
| Origin validation | `createMcpHandler` rejects malformed/opaque/non-HTTP browser `Origin` values with 403; origin-less non-browser MCP clients remain valid. For a custom domain with wildcard CORS set `allowedHostnames` and `allowedOriginHostnames` explicitly. Claude warns that overly strict Origin checks reject Anthropic requests; test with real clients rather than guessing header rules. CORS headers are not authentication |
| Tool schema | Register each operation as its own tool with stable name, non-empty description, input schema, output schema for structured results, and explicit annotations: `readOnlyHint: true`, `destructiveHint: false`, and an accurate `openWorldHint` (OpenAI requires explicit booleans; Claude requires the first two hints). Return server `instructions` with the key guidance in the first 512 characters |
| Result size and latency | Keep every tool result comfortably under Claude's ~150,000-character hosted limit and Claude Code's 25,000-token default; paginate or cap list results, and return concise `structuredContent` plus a short text summary. Workers have no enforced response body limit, but the isolate has 128 MB memory and Free CPU time is 10 ms per request, so avoid building huge JSON payloads in memory. Stream SSE only where useful; do not buffer behind proxies. No numeric ChatGPT limit is published, so conservative output is the safe choice |
| Sessions and GET/DELETE | Stateless Cloudflare handler returns 405 for GET/DELETE legacy endpoints and issues no `Mcp-Session-Id`. That is acceptable for tools-only servers; do not advertise resources/notifications needing a standalone GET stream. Modern `2026-07-28` clients should use POST-only; `server/discover` is handled by the SDK v2 factory |
| Error handling | Return JSON-RPC errors with correct HTTP status (400 for malformed/header mismatch/unsupported version, 403 invalid Origin, 405 GET/DELETE). Log failed initialization and tool calls (OpenAI asks plugin endpoints to produce logs/metrics for failed initialization and tool calls) without storing secrets or unnecessary PII |

### 6.2 Cloudflare free-tier numbers that shape the endpoint

From [Workers Limits](https://developers.cloudflare.com/workers/platform/limits/)
(page `dateModified` 2026-12-15) and
[D1 Limits](https://developers.cloudflare.com/d1/platform/limits/)
(`dateModified` 2026-11-30):

| Limit | Workers Free | Why it matters for MCP |
| --- | --- | --- |
| Requests | 100,000/day (reset 00:00 UTC; Error 1027 over limit) | One MCP conversation makes several requests: discover or initialize, `tools/list`, `tools/call`, plus refreshes/reconnects. Static pages do not spend this; only Worker invocations do |
| CPU time per HTTP request | 10 ms | Waiting on D1/fetch does not count, but JSON parsing, schema/tool output serialization and analytics parsing do. Keep tool catalogue and response formatting small |
| Memory per isolate | 128 MB | Avoid buffering megabyte-scale JSON or streams |
| HTTP request duration | No limit while client connected | Long SSE/streaming responses are allowed; client disconnects cancel work unless `ctx.waitUntil()` (up to 30 s) is used |
| Response body size | No enforced limit | Claude/ChatGPT client limits, not Cloudflare, bound usable size. CDN cache limits are not relevant to POST MCP |
| Request header size | 128 KB total | Plenty for MCP headers; reject or ignore oversized junk early |
| Incoming request body size | 100 MB on Free plan domain | Tool-call arguments are tiny; still validate payloads before parsing huge bodies |
| Log data per request | 256 KB | Don't log full tool results or raw bodies |
| D1 queries per Worker invocation | 50 (Free) / 1,000 (Paid) | A `db.batch()` counts as one query; budget per `tools/call` separately from build-time reads. See also the repo's D1 limits note for row-read budgets and the 50 MB result cap |
| Subrequests per invocation | 50 (Free) | Keep outbound fetches bounded; a simple D1 query path uses zero subrequests |

Source for Workers and HTTP limits:
[Workers Limits](https://developers.cloudflare.com/workers/platform/limits/),
[D1 Limits](https://developers.cloudflare.com/d1/platform/limits/),
[Cloudflare HTTP headers](https://developers.cloudflare.com/fundamentals/reference/http-headers/)
(`dateModified` 2026-12-08). The Worker sees the client's headers (Cloudflare
passes all through), plus `CF-Connecting-IP` and `X-Forwarded-For`, with
`CF-IPCountry` only when the visitor-location Managed Transform is enabled.
Cloudflare may strip header names it considers invalid (for example names
containing a dot).

### 6.3 Analytics design consequence

Instrument a thin Worker wrapper around the MCP handler that clones and
inspects only the request body's `method` and `_meta`/`clientInfo` fields (and
the small set of headers above), then emits counters keyed by:

- protocol era (`2026-07-28` vs legacy) and JSON-RPC method;
- family classification (`claude`, `chatgpt`, `codex`, `opencode`, `other`,
  `unknown`) with source (`openai_meta`, `clientinfo`, `user_agent`, `none`);
- `clientInfo.name` / `title` bucket and version bucket when present;
- coarse `CF-IPCountry` only if visitor-location headers are enabled and
  disclosed;
- outcome (success, tool error, protocol error) and tool name for latency
  and error counts, not per-user tracking.

Do not make the MCP handler's TLS/Origin/abuse decisions depend on these
fields. Do not retain `openai/subject`, `openai/session`,
`openai/organization`, raw IPs or full User-Agent strings in aggregate
analytics; they are not needed for family counts and increase privacy
exposure. If the endpoint is later submitted to the ChatGPT directory, its
published privacy policy must describe any metadata collection; OpenAI's
plugin guidelines single out timestamps, IP addresses and query patterns as
profiling metadata requiring disclosure and user control. ([Plugin guidelines §4.3](https://developers.openai.com/plugins/plugin-guidelines))

## Unknowns / could not verify

Recorded rather than guessed. Each is something a reader might reasonably
expect the docs to answer.

1. **ChatGPT's exact `clientInfo.name`/`version` and HTTP identity headers on
   MCP requests.** OpenAI documents neither the `initialize`
   `clientInfo` value nor the request `User-Agent` or `Origin` for ChatGPT
   custom connectors. Its documented `_meta["openai/userAgent"]` is explicitly
   optional and not stable for detecting host surface. No live connector
   capture was made here, so the self-reported values must be observed in
   real traffic before being trusted.
2. **Numeric ChatGPT response-size or tool-call timeout limits.** No such
   numbers were found in official OpenAI documentation for custom MCP servers
   or plugins; only qualitative latency advice ("slower than a few hundred
   milliseconds") and advice to apply timeouts server-side. Whether a hard
   backend timeout exists and its value is unverified.
3. **Whether every ChatGPT call includes the `_meta["openai/*"]` keys, and
   on which surfaces.** The reference page says "When provided"; `locale` is
   documented on initialize + tool calls, while `userAgent`, `userLocation`,
   `subject`, `session`, `organization` are listed for tool calls.
   Availability across ChatGPT web, desktop, deep research and Codex is not
   specified.
4. **Which MCP protocol revision ChatGPT negotiates for ordinary custom
   connector tool calls.** OpenAI docs list "SSE and streaming HTTP" and
   "Streamable HTTP"; the MCP Events page mentions both `initialize` over
   Streamable HTTP and `2026-07-28` over "MCP 2.0 HTTP". No page describes
   the version negotiation order, whether ChatGPT sends `server/discover`
   first for custom connectors, or its `Mcp-Session-Id` behaviour in legacy
   mode.
5. **ChatGPT custom-connector availability on personal plans.** The Help
   Center's custom MCP article restricts custom MCP server connections and
   full MCP support to Business and Enterprise/Edu on web; the newer Plugins
   article says the directory and Sites-hosted plugins are available across
   plans and the developer "Add custom MCP server" guide states no plan
   restriction. Cannot say from these pages whether a Plus/Pro/Free user can
   add an arbitrary custom MCP URL directly.
6. **Exact `Origin` header values sent by Claude and ChatGPT.** Claude's
   troubleshooting lists overly strict `Origin` validation as a cause of
   `initialize` timeouts, implying Anthropic requests can be affected, but no
   value is published. ChatGPT does not document its Origin either. Test with
   real clients; Cloudflare's handler rejects any present Origin outside its
   allowlist while allowing origin-less clients.
7. **Claude's exact MCP User-Agent and full list of `clientInfo.name`
   values/versions.** Anthropic lists `claude-ai`, `Anthropic` (with possible
   service suffix) and `claude-code` as examples and says both name and
   version vary by surface, request path and release. The complete set and
   version format are not published. The documented `Claude/<app version>`
   User-Agent belongs to Claude Desktop's Web Fetch tool, not MCP requests.
8. **Exact Claude limit units.** The hosted tool-result limit is "~
   150,000 characters" and the tool-call timeout is 240 seconds on claude.ai
   and Desktop; whether the character count is measured on text content,
   JSON-serialized result, or both, and whether it includes `structuredContent`,
   is not stated. It is also not stated whether the 240-second timeout counts
   queueing or only execution.
9. **ChatGPT and Claude legacy session behaviour against a stateless
   Worker.** The spec allows a server to issue no `Mcp-Session-Id` and to
   answer GET/DELETE with 405, and Cloudflare's handler does so. Whether each
   current client version handles that for every operation (especially
   reconnection after 404, list refresh, or notifications) was not live
   tested here.
10. **Exact default User-Agent for Codex, Cursor, OpenCode and VS Code MCP
    requests.** Codex's official repo shows a configurable `user-agent`
    header override and a shared Codex HTTP User-Agent, but no official MCP
    page states the default header for MCP calls. OpenCode's docs do not
    state an MCP request User-Agent; its source specifies `clientInfo`, not
    the header. Cursor and VS Code docs do not state either value.
11. **Whether Cloudflare `createMcpHandler` requires extra configuration to
    accept real ChatGPT/Claude runs on a custom domain.** Its docs say
    origin-less non-browser MCP clients remain valid and give
    `allowedHostnames` / `allowedOriginHostnames` options for custom domains,
    but no live ChatGPT or Claude test was run for this note. Verify with
    both clients before relying on default CORS/Origin settings.

## Sources

All URLs verified to load on 2026-12-17. "Not shown" means the page did not
display a last-updated date in the fetched content.

### OpenAI

| Source | URL | Last updated shown |
| --- | --- | --- |
| Add custom MCP server | https://developers.openai.com/api/docs/guides/custom-mcp-server | Not shown |
| Building MCP servers for plugins and API integrations | https://developers.openai.com/api/docs/mcp | Not shown |
| Build an MCP server (plugins) | https://developers.openai.com/plugins/build/mcp-server | Not shown |
| Authentication (plugins) | https://developers.openai.com/plugins/build/auth | Not shown |
| Connect and test your plugin | https://developers.openai.com/plugins/deploy/connect-chatgpt | Not shown |
| Reference (plugins `_meta` and tool descriptor) | https://developers.openai.com/plugins/reference | Not shown |
| Plugin guidelines | https://developers.openai.com/plugins/plugin-guidelines | Not shown |
| Remote MCP server review requirements | https://developers.openai.com/plugins/deploy/app-review | Not shown |
| MCP Events | https://developers.openai.com/plugins/build/mcp-events | Not shown |
| Troubleshooting (plugins) | https://developers.openai.com/plugins/deploy/troubleshooting | Not shown |
| IP egress ranges | https://developers.openai.com/api/docs/guides/ip-addresses | Not shown |
| ChatGPT connector IP list (fetched) | https://openai.com/chatgpt-connectors.json | `creationTime` 2026-12-10T23:20:01.620165 |
| ChatGPT connector OAuth IP list (fetched) | https://openai.com/chatgpt-connectors-oauth.json | Not shown |
| Connecting custom MCP servers in ChatGPT (Help Center) | https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt | "Updated: 9 hours ago" |
| Plugins in ChatGPT (Help Center) | https://help.openai.com/en/articles/20001256-plugins-in-chatgpt | "Updated: 4 days ago" |
| Connected apps in ChatGPT (Help Center) | https://help.openai.com/en/articles/11487775-apps-in-chatgpt | "Updated: 5 days ago" |
| Troubleshooting plugins and apps in ChatGPT (Help Center) | https://help.openai.com/en/articles/20001497-troubleshooting-plugins-and-apps-in-chatgpt | "Updated: 5 days ago" |
| Plugin controls (ChatGPT Enterprise docs) | https://learn.chatgpt.com/docs/enterprise/apps-and-connectors | Not shown |
| Codex MCP | https://developers.openai.com/codex/mcp | Not shown |
| Codex config reference | https://developers.openai.com/codex/config-file/config-reference | Not shown |
| ChatGPT OAuth client metadata document | https://chatgpt.com/oauth/client.json | Not shown |

### Anthropic / Claude

| Source | URL | Last updated shown |
| --- | --- | --- |
| Build an MCP server for Claude | https://claude.com/docs/connectors/building/index | Not shown |
| Model Context Protocol (MCP) orientation | https://claude.com/docs/connectors/building/mcp | Not shown |
| Authentication for connectors | https://claude.com/docs/connectors/building/authentication | Not shown |
| Add a connector that isn't in the directory | https://claude.com/docs/connectors/custom/remote-mcp | Not shown |
| Test your connector | https://claude.com/docs/connectors/building/testing | Not shown |
| Troubleshoot your connector | https://claude.com/docs/connectors/building/troubleshooting | Not shown |
| Ask the user for input with MCP elicitation | https://claude.com/docs/connectors/building/elicitation | Not shown |
| Claude Code MCP | https://code.claude.com/docs/en/mcp | Not shown |
| Claude Code MCP quickstart | https://code.claude.com/docs/en/mcp-quickstart | Not shown |
| Anthropic outbound IP addresses | https://platform.claude.com/docs/en/api/ip-addresses | Not shown |
| Claude Code OAuth client metadata document | https://claude.ai/oauth/claude-code-client-metadata | Not shown |

### MCP specification

| Source | URL | Last updated shown |
| --- | --- | --- |
| Versioning | https://modelcontextprotocol.io/specification/versioning | Not shown |
| Base protocol 2026-07-28 | https://modelcontextprotocol.io/specification/2026-07-28/basic/index | Not shown |
| Versioning and compatibility 2026-07-28 | https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning | Not shown |
| Streamable HTTP 2026-07-28 | https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http | Not shown |
| Discovery (`server/discover`) 2026-07-28 | https://modelcontextprotocol.io/specification/2026-07-28/server/discover | Not shown |
| Transports 2025-11-25 | https://modelcontextprotocol.io/specification/2025-11-25/basic/transports | Not shown |
| Lifecycle 2025-11-25 | https://modelcontextprotocol.io/specification/2025-11-25/basic/lifecycle | Not shown |

### Cloudflare

| Source | URL | Last updated shown (`dateModified`) |
| --- | --- | --- |
| Build a Remote MCP server | https://developers.cloudflare.com/agents/model-context-protocol/guides/remote-mcp-server/ | 2026-12-01 |
| MCP Server handler API | https://developers.cloudflare.com/agents/model-context-protocol/apis/handler-api/ | 2026-10-27 |
| MCP Transport | https://developers.cloudflare.com/agents/model-context-protocol/protocol/transport/ | 2026-10-27 |
| Test a Remote MCP Server | https://developers.cloudflare.com/agents/model-context-protocol/guides/test-remote-mcp-server/ | 2026-10-22 |
| Model Context Protocol (MCP) overview | https://developers.cloudflare.com/agents/model-context-protocol/ | 2026-10-27 |
| Workers Limits | https://developers.cloudflare.com/workers/platform/limits/ | 2026-12-15 |
| D1 Limits | https://developers.cloudflare.com/d1/platform/limits/ | 2026-11-30 |
| Cloudflare HTTP headers | https://developers.cloudflare.com/fundamentals/reference/http-headers/ | 2026-12-08 |

### Other harnesses

| Source | URL | Last updated shown |
| --- | --- | --- |
| Cursor MCP docs | https://cursor.com/docs/context/mcp | Not shown |
| OpenCode MCP servers | https://opencode.ai/docs/mcp-servers/ | Not shown |
| OpenCode source `mcp/client.ts` (branch `dev`) | https://github.com/anomalyco/opencode/blob/dev/packages/core/src/mcp/client.ts | Repo source, no page date |
| OpenCode source `mcp/oauth.ts` (branch `dev`) | https://github.com/anomalyco/opencode/blob/dev/packages/core/src/mcp/oauth.ts | Repo source, no page date |
| OpenCode OAuth client metadata document | https://opencode.ai/oauth/opencode/client.json | Not shown |
| Codex source `codex-rs/codex-mcp/src/rmcp_client.rs` | https://github.com/openai/codex/blob/main/codex-rs/codex-mcp/src/rmcp_client.rs | Repo source, no page date |
| VS Code MCP servers | https://code.visualstudio.com/docs/agent-customization/mcp-servers | 12/15/2026 shown in page footer |

### Method

- Sources consulted were the official documentation sites and official
  source repositories listed above; no community posts, blogs or
  third-party write-ups were used.
- Pages were fetched on 2026-12-17. Cloudflare pages were checked for
  `dateModified`; OpenAI Help Center showed relative "Updated" values; Claude
  and MCP pages and OpenAI developer pages did not display a last-updated
  date.
- No ChatGPT, Claude, Cursor, Codex, OpenCode or Cloudflare account was
  connected, no live MCP session was created, and no traffic was captured.
  Every client identity value above is documented by the vendor, specified by
  MCP, or read from official source code, and is labelled accordingly.
