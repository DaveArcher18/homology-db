import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSpace, spaceSlugs } from "@/lib/corpus";
import { Math } from "../../components/math";
import { SpaceView } from "./space-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!spaceSlugs().includes(id)) return {};
  return { title: `${loadSpace(id).name} · Homology Atlas` };
}

export function generateStaticParams() {
  return spaceSlugs().map((slug) => ({ id: slug }));
}

export default async function SpacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!spaceSlugs().includes(id)) notFound();
  const space = loadSpace(id);

  return (
    <main className="wrap page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/spaces/">{space.family_label ?? "Spaces"}</Link>
        <span>/</span>
        <Math tex={space.name_tex} plain={space.name} />
      </nav>

      <h1>
        <Math tex={space.name_tex} plain={space.name} />
      </h1>
      <p className="muted">
        <Math tex={space.name_tex} plain={space.name} />
        {space.dimension !== null ? ` · dimension ${space.dimension}` : ""}
        {space.family_parameter != null ? ` · n = ${space.family_parameter}` : ""}
        {space.topological_type ? ` · ${space.topological_type}` : ""}
      </p>

      {coverageText(space.coverage) ? (
        <p className="small muted">{coverageText(space.coverage)}</p>
      ) : null}

      {space.catalogue_source.startsWith("derived:") ? (
        <p className="small derived-note">
          <strong>Derived.</strong> The invariants on this page are derived from
          the standard cell structure, not computed by the kernel.
        </p>
      ) : null}

      <h2>Invariants</h2>
      <SpaceView theories={space.theories} steenrod={space.steenrod} />

      {space.citations.length > 0 ? (
        <>
          <h2>Sources, models &amp; provenance</h2>
          <ul className="small">
            {space.citations.map((citation) => (
              <li key={citation.id + (citation.locator ?? "")}>
                {citation.url ? (
                  <a href={citation.url}>{citation.title}</a>
                ) : (
                  citation.title
                )}
                {citation.year ? ` (${citation.year})` : ""} —{" "}
                {citation.locator ?? citation.role}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="small muted">
        Facets{" "}
        <code>
          {(space.upstream.complex?.facets_sha256 ?? "—").slice(0, 12)}
        </code>{" "}
        · catalogue {space.catalogue_source} · upstream label{" "}
        <code>{space.upstream.label}</code>
      </p>
    </main>
  );
}

function coverageText(
  coverage: {
    computed_through_degree?: number;
    upper_vanishing_starts_at?: number;
    kind?: string;
    period?: number;
    detail?: string;
  } | null,
): string | null {
  if (!coverage) return null;
  if (coverage.kind === "periodic") {
    return `Known through degree ${coverage.computed_through_degree}; repeats with period ${coverage.period ?? 2}.`;
  }
  if (
    coverage.computed_through_degree != null &&
    coverage.upper_vanishing_starts_at != null
  ) {
    return `Complete through degree ${coverage.computed_through_degree}; zero above ${coverage.upper_vanishing_starts_at}. A missing row is only zero because this claim says so.`;
  }
  return coverage.detail ?? null;
}
