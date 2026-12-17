import Link from "next/link";
import { notFound } from "next/navigation";
import { manifest, spaceIndex } from "@/lib/corpus";
import { Math as MathText, MathHtml } from "../../../components/math";

export function generateStaticParams() {
  return manifest().families.map((family) => ({ family: family.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ family: string }> }) {
  const { family } = await params;
  const entry = manifest().families.find((item) => item.id === family);
  return entry ? { title: `${entry.label} · Homology Atlas` } : {};
}

export default async function FamilyPage({ params }: { params: Promise<{ family: string }> }) {
  const { family } = await params;
  const entry = manifest().families.find((item) => item.id === family);
  if (!entry) notFound();
  const spaces = spaceIndex().filter((space) => space.family === family);
  return (
    <main className="wrap page family-page">
      <div className="family-top">
        <Link className="back-link" href="/spaces/" aria-label="Back to all spaces">← All spaces</Link>
        <h1 className="family-label">{entry.label}</h1>
        <span className="family-count">{`${spaces.length} ${spaces.length === 1 ? "space" : "spaces"}`}</span>
      </div>
      <ul className="family-list">
        {spaces.map((space, index) => (
          <li key={space.slug} style={{ animationDelay: `${Math.min(index * 14, 280)}ms` }}>
            <Link className="family-row" href={`/spaces/${space.slug}/`}>
              <span className="family-name"><MathText tex={space.name_tex} plain={space.name} /></span>
              <span className="family-meta">
                <MathHtml text={space.topological_type ?? space.kind} />
                {space.dimension !== null ? ` · dim ${space.dimension}` : ""}
              </span>
              <span className="family-chev" aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
