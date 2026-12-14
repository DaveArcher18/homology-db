import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSpace, manifest, spaceSlugs } from "@/lib/corpus";
import { NO_REVIEW, coverageLabel, originOf } from "@/lib/derivation";
import { Math } from "../../components/math";
import { SpaceView } from "./space-view";
import { HomotopySection } from "./homotopy-section";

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
  const origin = originOf(space);
  const theorems = manifest().theorems ?? [];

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

      <p className="small provenance-line">
        <Link href="/trust/#review">{NO_REVIEW}</Link>
        {" · "}
        <Link href="/trust/#check">How to check</Link>
      </p>

      {space.homotopy ? (
        <HomotopySection homotopy={space.homotopy} theorems={theorems} />
      ) : null}

      <h2>Invariants</h2>
      <p className="small muted invariants-note">
        <strong>{origin.label}</strong>
        {origin.kind === "computed" ? " by " : origin.kind === "catalogue" ? ": " : " "}
        {origin.detail} {" · "}
        <Link href="/trust/#coverage">Coverage: {coverageLabel(space)}</Link>
      </p>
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
