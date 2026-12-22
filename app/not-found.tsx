import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found · Homology Atlas",
  description: "The requested page is not part of the Homology Atlas.",
};

export default function NotFound() {
  return (
    <main className="wrap page">
      <p className="tag">404</p>
      <h1>Page not found</h1>
      <p className="lede">
        The page you followed is not part of the Homology Atlas. Start again from one of
        these entry points.
      </p>
      <div className="actions">
        <Link className="button" href="/">
          Home
        </Link>
        <Link className="button button-secondary" href="/spaces/">
          Spaces
        </Link>
        <Link className="button button-secondary" href="/query/">
          Query
        </Link>
        <Link className="button button-secondary" href="/trust/">
          Trust
        </Link>
      </div>
    </main>
  );
}
