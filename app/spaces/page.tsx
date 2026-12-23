import Link from "next/link";
import { manifest, spaceIndex } from "@/lib/corpus";
import { pageMetadata } from "@/lib/metadata";
import { SpacesIndex } from "./spaces-index";

export const metadata = pageMetadata({
  title: "Spaces · Homology Atlas",
  path: "/spaces/",
  description: "Search spaces by name, id or alias, or browse by group.",
});

export default function SpacesPage() {
  const data = manifest();
  const spaces = spaceIndex();
  const families = data.families.filter((family) => family.id !== "point");

  return (
    <main className="wrap page">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <span>/</span>
        <Link href="/spaces/">Spaces</Link>
      </nav>

      <p className="kicker">
        {spaces.length} spaces · {families.length} browse groups
      </p>
      <h1>Spaces</h1>
      <p className="lede">Search by name or browse by group.</p>

      <SpacesIndex spaces={spaces} families={families} />
    </main>
  );
}
