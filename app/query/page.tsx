import Link from "next/link";
import { spaceIndex } from "@/lib/corpus";
import { QueryForm } from "./query-form";

export const metadata = { title: "Query · Homology Atlas" };

export default function QueryPage() {
  // The API returns database ids, while pages are addressed by corpus slug.
  // Build the exact map at build time rather than re-deriving slugs at runtime.
  const slugs: Record<string, string> = {};
  for (const space of spaceIndex()) {
    slugs[space.id] = space.slug;
  }

  return (
    <main className="wrap page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/query/">Query</Link>
      </nav>

      <p className="kicker">Structured search</p>
      <h1>Find a space by its properties</h1>
      <p className="lede">
        Ask for spaces with a given group, ring or Steenrod operation. This is the
        only page that queries the database; every other page is rendered from the
        corpus.
      </p>

      <QueryForm slugs={slugs} />
    </main>
  );
}
