import Link from "next/link";
import { manifest, spaceIndex } from "@/lib/corpus";
import { SpacesIndex } from "./spaces-index";

export const metadata = { title: "Spaces · Homology Atlas" };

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
