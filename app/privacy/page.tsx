import Link from "next/link";

export const metadata = { title: "Privacy · Homology Atlas" };

const CONTACT = "davidmb2018@gmail.com";
const ISSUES = "https://github.com/DaveArcher18/homology-db/issues/new";

export default function PrivacyPage() {
  return (
    <main className="wrap page">
      <p className="tag">Privacy</p>
      <h1>What the atlas records</h1>
      <p className="lede">
        The atlas is a read-only reference. It keeps two kinds of usage signal,
        both separate from the canonical corpus store, and neither is shown
        publicly.
      </p>

      <section id="analytics">
        <h2>Page views and visits</h2>
        <p>
          Page views and visits are measured with Cloudflare Web Analytics. It is
          cookieless: no cookies are set and no personal data is collected. The
          beacon may be blocked by an ad blocker. Cloudflare keeps unsampled
          dashboard data for seven days, then a roughly 10% rollup for six months.
        </p>
      </section>

      <section id="feedback">
        <h2>Feedback and thumbs</h2>
        <p>
          The structured feedback form sends the intent, message, optional name
          and email, page path and any space, section and context carried by the
          link. Thumbs send the page, slot, context, vote and timestamps. The
          feedback store also counts query runs; those events hold only the event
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
          To ask for a feedback submission or its contact field to be deleted,
          email{" "}
          <a href={`mailto:${CONTACT}`}>{CONTACT}</a> or open a{" "}
          <a href={ISSUES}>GitHub issue</a>. A thumb vote is removed by clearing
          site data in your browser; it carries nothing identifying.
        </p>
      </section>

      <section id="sharing">
        <h2>Advertising and sharing</h2>
        <p>
          There is no advertising and no sharing with third parties. The privacy
          note is linked only from the footer; the{" "}
          <Link href="/trust/">Trust</Link> page covers provenance and checks.
        </p>
      </section>
    </main>
  );
}
