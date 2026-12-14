import Link from "next/link";
import { loadSpace, spaceIndex } from "@/lib/corpus";
import { homotopyGroupDisplay } from "@/lib/conditions";
import { QueryForm } from "./query-form";

export const metadata = { title: "Query · Homology Atlas" };

export default function QueryPage() {
  // The API returns database ids, while pages are addressed by corpus slug.
  // Build the exact map at build time rather than re-deriving slugs at runtime.
  const slugs: Record<string, string> = {};
  const groups = new Map<string, string>();
  for (const summary of spaceIndex()) {
    slugs[summary.id] = summary.slug;
    const space = loadSpace(summary.slug);
    for (const component of space.homotopy?.components ?? []) {
      for (const entry of Object.values(component.degrees)) {
        if (entry.group) {
          const id = `abelian:${entry.group.free_rank}:${entry.group.torsion.join("+")}`;
          groups.set(id, homotopyGroupDisplay(id));
        }
        if (entry.group_id) {
          groups.set(entry.group_id, homotopyGroupDisplay(entry.group_id));
        }
      }
    }
  }
  const groupOptions = [...groups.entries()]
    .map(([id, label]) => ({ id, label }))
    .sort((a, b) => a.label.localeCompare(b.label));

  return (
    <main className="wrap page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/query/">Query</Link>
      </nav>

      <p className="kicker">Structured search</p>
      <h1>Find spaces</h1>
      <p className="lede">
        Add conditions. Every one must hold. The query lives in the URL, so a
        search can be sent to someone else.
      </p>

      <QueryForm slugs={slugs} groups={groupOptions} />
    </main>
  );
}
