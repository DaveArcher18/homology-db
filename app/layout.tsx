import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { Tabs } from "./components/tabs";
import { ThemeToggle } from "./components/theme-toggle";
import { manifest } from "@/lib/corpus";

export const metadata: Metadata = {
  title: "Homology Atlas",
  description: `Homology, cohomology, cup products and Steenrod operations of ${manifest().counts.spaces} spaces.`,
};

const themeScript = `try{var t=localStorage.getItem('theme');if(t==='light'||t==='dark')document.documentElement.setAttribute('data-theme',t)}catch(e){}`;
const CF_TOKEN = "ffacc4aa490a4384b82b56e03a20cb63";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              <span className="brand-mark">
                H<sup>∗</sup>
              </span>
              <span>
                <span className="brand-title">Homology Atlas</span>
                <span className="brand-sub">Spaces and their invariants</span>
              </span>
            </Link>
            <div className="header-tools">
              <a href="https://github.com/DaveArcher18/homology-db/issues/new">
                Request a space ↗
              </a>
              <ThemeToggle />
            </div>
          </div>
        </header>

        <Tabs />
        {children}

        <footer className="site-footer">
          <div className="wrap">
            <span>
              Unknown, missing and not-computed states are never treated as zero.
            </span>
            <span>
              <Link href="/spaces/">Browse spaces</Link> ·{" "}
              <Link href="/trust/">Trust</Link> ·{" "}
              <Link href="/privacy/">Privacy</Link>
            </span>
          </div>
        </footer>
        <script
          type="module"
          src="https://static.cloudflareinsights.com/beacon.min.js"
          data-cf-beacon={JSON.stringify({ token: CF_TOKEN })}
        />
      </body>
    </html>
  );
}
