import Link from "next/link";
import { ContactEmail } from "../components/footer";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Privacy · Homology Atlas",
  path: "/privacy/",
  description: "What the Homology Atlas records for page views, feedback, query runs and MCP calls.",
});

const ISSUES = "https://github.com/DaveArcher18/homology-db/issues/new";

export default function PrivacyPage() {
  return (
    <main className="wrap page">
      <p className="tag">Privacy</p>
      <h1>What the atlas records</h1>
      <p className="lede">
        The atlas is a read-only reference. It keeps two kinds of usage signal,
        both separate from the canonical store, and neither is shown publicly.
      </p>

      <section id="analytics">
        <h2>Page views and visits</h2>
        <p>
          Page views and visits are measured with Cloudflare Web Analytics. It is
          cookieless: no cookies are set and no personal data is collected. The
          beacon may be blocked by an ad blocker. Cloudflare keeps unsampled
          dashboard data for seven days, then a roughly 10% rollup for six months.
        </p>
        <p>
          Human page views and visits remain with Cloudflare Web Analytics and are
          not copied into the feedback store.
        </p>
      </section>

      <section id="feedback">
        <h2>Feedback and thumbs</h2>
        <p>
          The structured feedback form sends the intent, message, optional name
          and email, page path and any space, section and context carried by the
          link. Thumbs send the page, slot, context, vote and timestamps. The
          feedback store also counts query runs. Those events hold only the event
          name and timestamp, never query text or identifiers.
        </p>
        <p>
          Feedback rows and thumb votes are readable only through authenticated
          Wrangler or CLI access. They are never shown publicly and are not a
          review or a badge. A thumb vote also keeps a random browser token in
          localStorage, used only to deduplicate that browser’s votes. No session
          id, IP address or user-agent is stored.
        </p>
        <p>
          To ask for a feedback submission or its contact field to be deleted, email{" "}
          <ContactEmail /> or open a <a href={ISSUES}>GitHub issue ↗</a>. A thumb vote is
          removed by clearing site data in your browser; it carries nothing identifying.
        </p>
      </section>

      <section id="mcp">
        <h2>MCP server</h2>
        <p>
          The MCP endpoint at <code>/mcp</code> records aggregate call counts only:
          the channel, the tool name, a coarse self-reported client family (Claude,
          ChatGPT, other or unknown) and a timestamp. It stores no query arguments,
          prompts, outputs, IP addresses or persistent identifiers. Human page views
          remain with Cloudflare Web Analytics and are not copied into the feedback
          store.
        </p>
      </section>

      <section id="sharing">
        <h2>Advertising and sharing</h2>
        <p>
          There is no advertising and no sharing with third parties. The privacy
          note is linked from the footer and the Connect page; the{" "}
          <Link href="/trust/">Trust</Link> page covers provenance and checks.
        </p>
      </section>
    </main>
  );
}
