import Link from "next/link";
import { Math } from "../components/math";
import { loadSpace, manifest, spaceSlugs } from "@/lib/corpus";
import { typesetText } from "@/lib/tex";
import { Thumbs } from "../components/thumbs";
import type { TheoremRef } from "@/lib/homotopy";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Theorems · Homology Atlas",
  path: "/theorems/",
  description: "The theorems cited by the atlas, with statements, citations and the spaces each reaches.",
});

type Entry = { slug: string; name: string; name_tex: string | null };

export default function TheoremsPage() {
  const theorems = manifest().theorems ?? [];
  const usage = new Map<string, Entry[]>();
  const derived: Entry[] = [];

  for (const slug of spaceSlugs()) {
    const space = loadSpace(slug);
    const route = space.homotopy?.route;
    const ids = new Set<string>();
    if (route?.theorem_id) ids.add(route.theorem_id);
    for (const id of route?.supporting_theorem_ids ?? []) ids.add(id);
    for (const id of ids) {
      const entry = usage.get(id) ?? [];
      entry.push({ slug, name: space.name, name_tex: space.name_tex });
      usage.set(id, entry);
    }
    if (space.catalogue_source === "derived:projective") {
      derived.push({ slug, name: space.name, name_tex: space.name_tex });
    }
  }

  const applied = (theorem: TheoremRef) =>
    theorem.scope === "derived-projective"
      ? derived
      : (usage.get(theorem.id) ?? []);

  return (
    <main className="wrap page">
      <p className="tag">Theorems</p>
      <h1>Theorems the atlas cites</h1>
      <p>
        A homotopy status may rest on a theorem rather than a computation. This
        page lists the theorems used, in order from basic to specific, with one
        statement, one citation and the spaces each one reaches.
      </p>
      <p className="small muted">
        Only the projective rule is checked by this atlas, against the six
        computed projective records. Every other entry is cited from
        cohomology-tables and has not been independently checked here.
      </p>

      {theorems.map((theorem) => {
        const spaces = applied(theorem);
        return (
          <section key={theorem.id} id={theorem.id}>
            <h2>{theorem.name} <Thumbs slot={`theorem:${theorem.id}`} label={`Theorem: ${theorem.name}`} /></h2>
            <p>{typesetText(theorem.statement)}</p>
            {theorem.corollary ? (
              <p className="small muted">{theorem.corollary}</p>
            ) : null}
            <p className="small muted">
              {theorem.citation}
              {theorem.locator ? `, ${theorem.locator}` : ""}
              {" · "}
              {theorem.checked_by_us
                ? "checked by this atlas"
                : "cited from cohomology-tables, not independently checked"}
            </p>
            <p className="small">
              Applied to {spaces.length}{" "}
              {spaces.length === 1 ? "space" : "spaces"}:{" "}
              {spaces.slice(0, 6).map((space, index) => (
                <span key={space.slug}>
                  {index > 0 ? ", " : null}
                  <Link href={`/spaces/${space.slug}/`}>
                    <Math tex={space.name_tex} plain={space.name} />
                  </Link>
                </span>
              ))}
            </p>
            {spaces.length > 6 ? (
              <details className="theorem-spaces">
                <summary>{`and ${spaces.length - 6} more`}</summary>
                <ul className="small">
                  {spaces.slice(6).map((space) => (
                    <li key={space.slug}>
                      <Link href={`/spaces/${space.slug}/`}>
                        <Math tex={space.name_tex} plain={space.name} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>
        );
      })}

      <p className="small muted">
        Not listed as separate entries: Whitehead&rsquo;s theorem, because the
        contractible-cover cases follow from covering maps; and carry-over,
        which is a mechanism, not a theorem.
      </p>
    </main>
  );
}
