import Link from "next/link";
import { loadSpace, spaceSlugs } from "@/lib/corpus";
import { theoremOf, type TheoremRef } from "@/lib/homotopy";

export const metadata = { title: "Theorems · Homology Atlas" };

type Entry = { theorem: TheoremRef; spaces: { slug: string; name: string }[] };

export default function TheoremsPage() {
  const registry = new Map<string, Entry>();
  for (const slug of spaceSlugs()) {
    const space = loadSpace(slug);
    if (!space.homotopy) continue;
    const theorem = theoremOf(space.homotopy.route);
    if (!theorem) continue;
    const entry = registry.get(theorem.key) ?? { theorem, spaces: [] };
    entry.spaces.push({ slug, name: space.name });
    registry.set(theorem.key, entry);
  }

  const theorems = [...registry.values()].sort(
    (a, b) =>
      b.spaces.length - a.spaces.length ||
      a.theorem.name.localeCompare(b.theorem.name),
  );

  return (
    <main className="wrap page">
      <p className="tag">Theorems</p>
      <h1>Theorems the atlas cites</h1>
      <p>
        A homotopy status may be backed by a theorem rather than a computation.
        This page lists each theorem the records use, its statement and
        citation, and the spaces it governs. Every status on a space page links
        here.
      </p>

      {theorems.map(({ theorem, spaces }) => (
        <section key={theorem.key} id={theorem.key}>
          <h2>{theorem.name}</h2>
          <p>{theorem.statement}</p>
          {theorem.citation ? (
            <p className="small muted">{theorem.citation}</p>
          ) : null}
          <p className="small">
            {spaces.length} {spaces.length === 1 ? "space" : "spaces"}:{" "}
            {spaces
              .slice(0, 8)
              .map((space) => (
                <span key={space.slug}>
                  <Link href={`/spaces/${space.slug}/`}>{space.name}</Link>
                  {" · "}
                </span>
              ))}
            {spaces.length > 8 ? `and ${spaces.length - 8} more` : null}
          </p>
        </section>
      ))}
    </main>
  );
}
