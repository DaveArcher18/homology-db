import Link from "next/link";
import { Badge } from "../components/ui/badge";
import { spaces, summaries, snapshot } from "../lib/atlas";

export default function HomePage() {
  const spaceCount = typeof snapshot.conceptual_space_count === "number" ? snapshot.conceptual_space_count : spaces.length;
  const homologyCount = typeof snapshot.homology_row_count === "number" ? snapshot.homology_row_count : 0;
  const citationCount = typeof snapshot.citation_count === "number" ? snapshot.citation_count : 0;
  const examples = summaries.filter((space) =>
    ["torus:2", "klein_bottle", "four_manifold:k3", "moore:9:2"].includes(space.id),
  );

  return (
    <>
      <section className="mb-10 max-w-3xl">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--color-accent)]">Frontend spike</p>
        <h1 className="text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
          A small atlas over real homology data.
        </h1>
        <p className="mt-4 text-lg leading-7 text-slate-600">
          Twenty Conceptual spaces, their Models, Homology assertions, cohomology rings, and provenance. No synthetic
          records. The point is to compare an Astro + React islands surface against a Next.js App Router surface using
          the same fixture.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            className="inline-flex h-10 items-center rounded-md bg-[var(--color-ink)] px-4 text-sm font-medium text-white"
            href="/search"
          >
            Browse the fixture
          </Link>
          <Link
            className="inline-flex h-10 items-center rounded-md border border-[var(--color-rule)] bg-white/70 px-4 text-sm font-medium"
            href="/query"
          >
            Build a query
          </Link>
        </div>
      </section>

      <section className="mb-10 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Full snapshot spaces</p>
          <p className="mt-2 text-3xl font-semibold">{spaceCount}</p>
          <p className="mt-1 text-sm text-slate-600">20 in this spike fixture</p>
        </div>
        <div className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Homology rows</p>
          <p className="mt-2 text-3xl font-semibold">{homologyCount.toLocaleString()}</p>
          <p className="mt-1 text-sm text-slate-600">1,078 in this fixture, reduced and unreduced</p>
        </div>
        <div className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Citations</p>
          <p className="mt-2 text-3xl font-semibold">{citationCount.toLocaleString()}</p>
          <p className="mt-1 text-sm text-slate-600">Full snapshot; fixture keeps the selected records</p>
        </div>
      </section>

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="text-lg font-semibold tracking-tight">Start with an example</h2>
          <Link className="text-sm text-slate-600 underline-offset-4 hover:underline" href="/search">
            See all 20
          </Link>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {examples.map((space) => (
            <Link key={space.id} href={`/spaces/${space.id}`} className="block">
              <article className="h-full rounded-xl border border-[var(--color-rule)] bg-white/80 p-5 transition-colors hover:border-[var(--color-accent)]/50">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{space.label}</h3>
                  <Badge tone="muted">{space.family}</Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-slate-600">{space.summary}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <Badge>dim {space.dimension ?? "?"}</Badge>
                  {space.hasTorsion ? <Badge tone="torsion">torsion</Badge> : <Badge tone="ok">torsion-free</Badge>}
                  <Badge tone={space.crossCheckState === "multiple_systems" ? "ok" : "warn"}>
                    {space.crossCheckState.replaceAll("_", " ")}
                  </Badge>
                </div>
              </article>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}
