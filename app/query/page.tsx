import Link from "next/link";
import { manifest, spaceIndex } from "@/lib/corpus";
import { groupNameToPlain } from "@/lib/homotopy";
import { pageMetadata } from "@/lib/metadata";
import { QueryForm } from "./query-form";
import { Thumbs } from "../components/thumbs";

export const metadata = pageMetadata({
  title: "Query · Homology Atlas",
  path: "/query/",
  description: "Find spaces by torsion, group, Steenrod image or characteristic class; every condition must hold.",
});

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

      <p className="kicker">Structured query</p>
      <h1>Find spaces <Thumbs slot="query:builder" label="Query builder" /></h1>
      <p className="lede">
        Add conditions; every one must hold. The query is in the URL, so it can
        be shared.
      </p>

      <QueryForm slugs={slugs} namedGroups={namedGroups} />
    </main>
  );
}
