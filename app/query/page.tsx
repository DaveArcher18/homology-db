import Link from "next/link";
import { manifest, spaceIndex } from "@/lib/corpus";
import { groupNameToPlain } from "@/lib/homotopy";
import { QueryForm } from "./query-form";
import { Thumbs } from "../components/thumbs";

export const metadata = { title: "Query · Homology Atlas" };

export default function QueryPage() {
  // The API returns database ids, while pages are addressed by corpus slug.
  // Build the exact map at build time rather than re-deriving slugs at runtime.
  const slugs: Record<string, string> = {};
  for (const space of spaceIndex()) {
    slugs[space.id] = space.slug;
  }
  const namedGroups = (manifest().pi1_groups ?? []).map((group) => ({
    id: group.id,
    label: groupNameToPlain(group.name),
  }));

  return (
    <main className="wrap page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/query/">Query</Link>
      </nav>

      <p className="kicker">Structured search</p>
      <h1>Find spaces <Thumbs slot="query:builder" /></h1>
      <p className="lede">
        Add conditions. Every one must hold. The query lives in the URL, so a
        search can be sent to someone else.
      </p>

      <QueryForm slugs={slugs} namedGroups={namedGroups} />
    </main>
  );
}
