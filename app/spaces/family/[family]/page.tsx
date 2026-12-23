import Link from "next/link";
import { notFound } from "next/navigation";
import { manifest, spaceIndex } from "@/lib/corpus";
import { sortSpaceSummaries } from "@/lib/discovery";
import { pageMetadata } from "@/lib/metadata";
import { FamilyList } from "./family-list";

export function generateStaticParams() {
  return manifest().families.map((family) => ({ family: family.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ family: string }> }) {
  const { family } = await params;
  const entry = manifest().families.find((item) => item.id === family);
  return entry ? pageMetadata({
    title: `${entry.label} · Homology Atlas`,
    path: `/spaces/family/${family}/`,
    description: `Browse ${entry.count} spaces in ${entry.label}.`,
  }) : {};
}

export default async function FamilyPage({ params }: { params: Promise<{ family: string }> }) {
  const { family } = await params;
  const entry = manifest().families.find((item) => item.id === family);
  if (!entry) notFound();
  const spaces = sortSpaceSummaries(spaceIndex().filter((space) => space.family === family));
  return (
    <main className="wrap page family-page">
      <div className="family-top">
        <Link className="back-link" href="/spaces/" aria-label="Back to all spaces">← All spaces</Link>
        <h1 className="family-label">{entry.label}</h1>
        <span className="family-count">{`${spaces.length} ${spaces.length === 1 ? "space" : "spaces"}`}</span>
      </div>
      <FamilyList label={entry.label} spaces={spaces} />
    </main>
  );
}
