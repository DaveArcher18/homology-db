import Link from "next/link";
import { manifest } from "@/lib/corpus";
import { pageMetadata } from "@/lib/metadata";
import { CopyButton } from "./copy-button";

export const metadata = pageMetadata({
  title: "Connect an agent · Homology Atlas",
  path: "/connect/",
  description: "Connect a local or remote agent to the Homology Atlas read-only MCP server.",
});

const ENDPOINT = "https://homology-db.homology-db.workers.dev/mcp";

const INSTALL_PROMPT = `Connect the Homology Atlas remote MCP server to this local agent environment, then verify that it works.

Server name: homology-atlas
URL: ${ENDPOINT}
Transport: Streamable HTTP
Authentication: none

Use this client's documented MCP configuration or CLI. Inspect the existing configuration first and preserve every other MCP server. Make the smallest change needed, show me what changed, and only restart or reconnect if the client documents that step. If this client cannot add a remote MCP server, stop and tell me instead of editing unrelated configuration.

After connecting, call the tools and run these checks:
- resolve_subject with "torus:2"
- read_groups for theory HZ, variant homology, degree 1
- search_spaces with "torus"

Report the tool count, the resolved space name, coverage status, and whether each call succeeded. If a call fails, report the exact error and do not retry in a loop. Do not add credentials or change other servers.`;

const EXAMPLE_PROMPT =
  "Use the Homology Atlas MCP tools to read the homology of torus:2 in degree 1, then read the cohomology ring of sphere:2 over F₂ and its Sq¹ action.";

export default function ConnectPage() {
  const data = manifest();
  return (
    <main className="wrap page connect-page">
      <p className="kicker">For agents</p>
      <h1>Connect an agent to the atlas</h1>
      <p className="lede">
        Homology Atlas exposes a public, read-only MCP server over{" "}
        {data.counts.spaces} spaces. No account, API key or signup is needed.
        Every result carries status and coverage; missing data is not zero, and
        evidence is available on demand.
      </p>

      <section className="panel connect-install" aria-labelledby="install-heading">
        <div className="connect-install-head">
          <div>
            <p className="kicker">Local agents</p>
            <h2 id="install-heading">Install in one prompt</h2>
            <p className="small muted">
              Paste this into a local agent that can edit your MCP configuration
              or run its CLI. It will add the server and verify the connection.
            </p>
          </div>
          <CopyButton value={INSTALL_PROMPT} label="Copy prompt" />
        </div>
        <pre className="connect-install-prompt"><code>{INSTALL_PROMPT}</code></pre>
      </section>

      <section className="panel connect-endpoint" aria-labelledby="endpoint-heading">
        <div>
          <p className="kicker">Remote MCP endpoint</p>
          <h2 id="endpoint-heading">Or connect manually</h2>
        </div>
        <div className="connect-endpoint-row">
          <code className="connect-url">{ENDPOINT}</code>
          <CopyButton value={ENDPOINT} label="Copy endpoint" />
        </div>
        <div className="connect-tags">
          <span className="tag">Streamable HTTP</span>
          <span className="tag">No authentication</span>
          <span className="tag">Read only</span>
        </div>
      </section>

      <div className="pair connect-columns">
        <section>
          <h2>Manual setup</h2>
          <ol className="connect-steps">
            <li>Open your client&apos;s remote MCP or custom connector settings.</li>
            <li>Paste the endpoint URL above.</li>
            <li>
              Choose <strong>No authentication</strong> or <strong>No sign-in</strong>{" "}
              when asked. There is no OAuth flow.
            </li>
          </ol>

          <div className="panel connect-client-notes">
            <h3>ChatGPT</h3>
            <p>Create a custom MCP connection with this URL and no authentication.</p>
            <h3>Claude</h3>
            <p>Add a custom connector with this URL and no sign-in.</p>
            <h3>Codex, Cursor, OpenCode, VS Code</h3>
            <p>Add a remote Streamable HTTP MCP server with this URL, or use the prompt above.</p>
            <h3>omp harness</h3>
            <pre>
              <code>
                o2ctl mcp mount homdb-prod --url {ENDPOINT} --transport http --timeout 30
              </code>
            </pre>
          </div>
        </section>

        <section>
          <h2>Try a question</h2>
          <blockquote className="connect-prompt">
            <code>{EXAMPLE_PROMPT}</code>
          </blockquote>
          <p className="small muted">
            Agents see the tool schemas and can choose a narrower read. This
            prompt is only a starting point.
          </p>

          <h2>What it can read</h2>
          <p className="small muted">
            Resolve a space by id, name or alias, then read its groups, homotopy,
            ring, Steenrod operations, characteristic classes, coverage, theorems
            and trust checks. Search spaces, list browse groups, run structured
            queries and expand evidence as needed.
          </p>
          <p className="small muted">
            Missing data is not zero, and derived or periodic values say so. Read
            the <Link href="/trust/">Trust page</Link> for provenance and the{" "}
            <Link href="/privacy/">Privacy page</Link> for aggregate call counts.
          </p>
        </section>
      </div>

      <p className="small muted">
        No signup, no key and no OAuth. The server is read-only and records
        aggregate call counts only.
      </p>
    </main>
  );
}
