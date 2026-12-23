import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSpace, manifest, spaceSlugs } from "@/lib/corpus";
import { NO_REVIEW, coverageClaim } from "@/lib/derivation";
import { pageMetadata } from "@/lib/metadata";
import { displayTex, texToText, typesetLocator, typesetText } from "@/lib/tex";
import { Math, MathHtml } from "../../components/math";
import { HomotopySection } from "./homotopy-section";
import type { SpaceEvidence } from "./invariant-provenance";
import { SpaceView } from "./space-view";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!spaceSlugs().includes(id)) return {};
  const space = loadSpace(id);
  const tex = displayTex(space.name_tex, space.name);
  const name = tex ? texToText(tex) : space.name;
  return pageMetadata({
    title: `${name} · Homology Atlas`,
    path: `/spaces/${id}/`,
    description: `Read homology, cohomology, cup products, Steenrod operations and provenance for ${name}.`,
  });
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
  const theorems = manifest().theorems ?? [];
  const evidence: SpaceEvidence = {
    slug: space.slug,
    commit: manifest().source.commit,
    facets: space.upstream.complex?.facets_sha256 ?? null,
    catalogueSource: space.catalogue_source,
    upstreamLabel: space.upstream.label,
    upstreamMatch: space.upstream.match,
    citations: space.citations,
    coverage: coverageClaim(space),
  };
  const models = space.citations.filter((c) => ["model", "model_and_homology", "attaching_maps"].includes(c.role ?? "")), source = space.upstream.source as { url?: string; catalog?: string; label?: string } | null;

  return (
    <main className="wrap page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/spaces/">All spaces</Link>
        {space.family && space.family_label && space.family !== "point" ? (
          <>
            <span>/</span>
            <Link href={`/spaces/family/${space.family}/`}>{space.family_label}</Link>
          </>
        ) : null}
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
        {space.topological_type ? <> · <MathHtml text={space.topological_type} /></> : null}
      </p>
      <p className="small muted no-review-line">
        <Link href="/trust/#review">{NO_REVIEW}</Link>
      </p>
      {space.summary ? <p className="space-summary">{typesetText(space.summary)}</p> : null}
      {models.length > 0 || source?.url ? (
        <p className="small muted space-construction">
          <strong>Construction and model:</strong>{" "}
          {models.length > 0 ? models.map((citation, index) => (
            <span key={citation.id + (citation.locator ?? "")}>
              {index > 0 ? "; " : null}
              {citation.authors?.length ? `${citation.authors.join(", ")}, ` : ""}
              {citation.url ? <a href={citation.url}>{citation.title} ↗</a> : citation.title}
              {citation.year ? ` (${citation.year})` : ""}
              {citation.locator ? ` — ${typesetLocator(citation.locator)}` : ""}
            </span>
          )) : source?.url ? (
            <a href={source.url}>Model catalogue — {source.catalog}.txt: {source.label} ↗</a>
          ) : null}
        </p>
      ) : null}

      {space.homotopy ? (
        <HomotopySection
          homotopy={space.homotopy}
          theorems={theorems}
          evidence={evidence}
        />
      ) : (
        <section id="homotopy">
          <h2>Homotopy groups</h2>
          <p className="small coverage-line">
            <strong>Coverage:</strong> homotopy groups not recorded for this space.
          </p>
          <p className="small muted">
            No homotopy record is stored in this corpus; this is not a zero value.
            See <Link href="/trust/#coverage">what coverage means</Link>.
          </p>
        </section>
      )}

      <h2>Invariants</h2>
      <SpaceView
        theories={space.theories}
        steenrod={space.steenrod}
        evidence={evidence}
      />
    </main>
  );
}
