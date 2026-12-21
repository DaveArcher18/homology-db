import Link from "next/link";
import { manifest } from "@/lib/corpus";
import { CopyEndpoint } from "./copy-endpoint";

export const metadata = { title: "Connect an agent · Homology Atlas" };

const ENDPOINT = "https://homology-db.homology-db.workers.dev/mcp";

const TOOL_GROUPS = [
  {
    title: "Resolve and explore",
    tools: ["resolve_subject", "search_spaces", "list_families", "expand_evidence"],
  },
  {
    title: "Read invariants",
    tools: [
      "read_groups",
      "read_homotopy",
      "read_ring",
      "read_steenrod",
      "read_characteristic_classes",
      "read_coverage",
      "read_theorems",
      "read_trust_checks",
    ],
  },
  {
    title: "Structured query",
    tools: ["query_spaces"],
  },
];

const EXAMPLE_PROMPT =
  "Use the Homology Atlas MCP tools to read the homology of torus:2 in degree 1, then read the cohomology ring of sphere:2 over F₂ and its Sq¹ action.";

export default function ConnectPage() {
  const data = manifest();
  return (
    <main className="wrap page connect-page">
      <p className="kicker">For agents</p>
      <h1>Connect an agent to the atlas</h1>
      <p className="lede">
        Homology Atlas exposes a public, read-only MCP server. No account, API
        key or signup is needed: point a compatible agent at the endpoint and
        it can resolve spaces, read invariants and follow provenance.
      </p>

      <section className="panel connect-endpoint" aria-labelledby="endpoint-heading">
        <div>
          <p className="kicker">Remote MCP endpoint</p>
          <h2 id="endpoint-heading">One URL, no sign-in</h2>
        </div>
        <CopyEndpoint value={ENDPOINT} />
        <div className="connect-tags">
          <span className="tag">Streamable HTTP</span>
          <span className="tag">No authentication</span>
          <span className="tag">Read only</span>
        </div>
      </section>

      <div className="pair connect-columns">
        <section>
          <h2>Add it to your agent</h2>
          <ol className="connect-steps">
            <li>Open your client&apos;s remote MCP or custom connector settings.</li>
            <li>Paste the endpoint URL above.</li>
            <li>
              Choose <strong>No authentication</strong> or <strong>No sign-in</strong>{" "}
              when the client asks. There is no OAuth flow.
            </li>
          </ol>

          <div className="panel connect-client-notes">
            <h3>ChatGPT</h3>
            <p>Create a custom MCP connection with this URL and no authentication.</p>
            <h3>Claude</h3>
            <p>Add a custom connector with this URL and no sign-in.</p>
            <h3>Codex, Cursor, OpenCode, VS Code</h3>
            <p>Add a remote Streamable HTTP MCP server with this URL.</p>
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
          <div className="connect-tool-groups">
            {TOOL_GROUPS.map((group) => (
              <div key={group.title}>
                <h3>{group.title}</h3>
                <ul className="connect-tools">
                  {group.tools.map((tool) => (
                    <li key={tool}>
                      <code>{tool}</code>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <p className="small muted">
            Every result carries its status and coverage. Missing data is not a
            zero, and derived or periodic values say so. Read the{" "}
            <Link href="/trust/">Trust page</Link> for provenance and{" "}
            <Link href="/privacy/">Privacy page</Link> for aggregate call
            counts.
          </p>
        </section>
      </div>

      <section aria-labelledby="good-to-know">
        <h2 id="good-to-know">Good to know</h2>
        <div className="card-grid">
          <div className="card connect-card">
            <div>
              <h3>No signup</h3>
              <p>
                The endpoint is public and unauthenticated. There is no account
                to create and no key to rotate.
              </p>
            </div>
          </div>
          <div className="card connect-card">
            <div>
              <h3>Read-only by design</h3>
              <p>
                The tools read the atlas and never write corrections, feedback
                or thumbs through MCP.
              </p>
            </div>
          </div>
          <div className="card connect-card">
            <div>
              <h3>Aggregate counts only</h3>
              <p>
                The server records tool names, coarse client family and time.
                It does not store prompts, arguments, outputs or IP addresses.
              </p>
            </div>
          </div>
          <div className="card connect-card">
            <div>
              <h3>Public data, public provenance</h3>
              <p>
                The atlas has {data.counts.spaces} spaces across seven
                coefficient theories. Every result links back to computations,
                citations and coverage.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
