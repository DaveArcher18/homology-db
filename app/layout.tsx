import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Homology DB",
  description: "Homology, cohomology and Steenrod operations of 198 spaces.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site">
          <Link href="/">Homology DB</Link>
          <nav>
            <Link href="/query/">Query</Link>
            <Link href="/about/">About</Link>
          </nav>
        </header>
        {children}
        <footer className="site">
          Data from{" "}
          <a href="https://github.com/wgabrielong/cohomology-tables">cohomology-tables</a>{" "}
          (CC0-1.0). Pages are rendered from the corpus; the database is used only
          for queries.
        </footer>
      </body>
    </html>
  );
}
