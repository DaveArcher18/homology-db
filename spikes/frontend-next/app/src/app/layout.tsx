import type { Metadata } from "next";
import Link from "next/link";
import "../styles/globals.css";
import { snapshot } from "../lib/atlas";

export const metadata: Metadata = {
  title: "Homology Atlas · Next.js spike",
  description: "A throwaway Next.js App Router spike over real Homology DB fixture data.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const snapshotId = typeof snapshot.snapshot_id === "string" ? snapshot.snapshot_id : "unknown snapshot";
  const releaseStatus = typeof snapshot.release_status === "string" ? snapshot.release_status : "unknown release status";

  return (
    <html lang="en">
      <body>
        <header className="border-b border-[var(--color-rule)] bg-white/70 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="flex items-baseline gap-2">
              <span className="text-sm font-semibold tracking-tight">Homology Atlas</span>
              <span className="text-[11px] uppercase tracking-[0.18em] text-slate-500">Next spike</span>
            </Link>
            <nav className="flex items-center gap-4 text-sm text-slate-600">
              <Link className="hover:text-[var(--color-ink)]" href="/search">
                Search
              </Link>
              <Link className="hover:text-[var(--color-ink)]" href="/query">
                Query
              </Link>
            </nav>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>

        <footer className="mx-auto max-w-6xl px-4 pb-10 text-xs text-slate-500">
          <p>
            Fixture snapshot <code className="mono">{snapshotId}</code>. Release status
            <code className="mono"> {releaseStatus}</code>. This is a development corpus, not external-review-qualified
            evidence.
          </p>
        </footer>
      </body>
    </html>
  );
}
