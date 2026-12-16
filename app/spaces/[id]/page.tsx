import Link from "next/link";
import { notFound } from "next/navigation";
import { loadSpace, manifest, spaceSlugs } from "@/lib/corpus";
import { coverageLabel, originOf } from "@/lib/derivation";
import { Math } from "../../components/math";
import { SpaceView } from "./space-view";
import { HomotopySection } from "./homotopy-section";
import { ProvenanceDisclosure } from "./provenance-disclosure";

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

      <ProvenanceDisclosure space={space} origin={origin} theorems={theorems} />

      {space.homotopy ? <HomotopySection homotopy={space.homotopy} /> : null}

      <h2>Invariants</h2>
      <p className="small muted invariants-note">
        <Link href="/trust/#coverage">Coverage: {coverageLabel(space)}</Link>
      </p>
      <SpaceView theories={space.theories} steenrod={space.steenrod} />
    </main>
  );
}
