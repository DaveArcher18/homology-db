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
        Ask for spaces with a given coefficient theory, degree range, rank, torsion,
        vanishing bound, ring or Steenrod operation. Theory, variant, degree, rank,
        torsion and the vanishing bound all describe one group. Rings, Steenrod
        modules and <span className="math">Sq<sup>k</sup></span> describe the space,
        and the form says which conditions are which. Every space page is rendered
        from the corpus at build time, so browsing costs no database reads; this
        page is the only one that queries the database, and only when you submit
        the form.
      </p>
      <p className="small muted">
        Results come from <code>/api/query</code>, served by the deployed Worker.
        Family and aliases are not part of that response, so rows show the id and
        kind; follow a row for the full page.
      </p>

      <QueryForm slugs={slugs} />
    </main>
  );
}
