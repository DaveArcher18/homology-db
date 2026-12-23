import Link from "next/link";
import { manifest } from "@/lib/corpus";
import { pageMetadata } from "@/lib/metadata";
import { Math } from "./components/math";
import { Thumbs } from "./components/thumbs";

export const metadata = pageMetadata({ title: "Homology Atlas", path: "/" });

const EXAMPLES = [
  { slug: "torus-2", tex: "T^{2}" },
  { slug: "sphere-0", tex: "S^{0}" },
  { slug: "real-projective-space-4", tex: "\\mathbb{R}P^{4}" },
  { slug: "four-manifold-k3", tex: "K3" },
];

export default function Home() {
  const data = manifest();
  return (
    <main className="wrap page">
      <p className="kicker">A reference atlas</p>
      <h1>Homology Atlas <Thumbs slot="home:page" label="Homology Atlas home page" /></h1>
      <p className="lede">
        A reference for the homology and cohomology of spaces. Compare coefficient
        theories, inspect cohomology rings and cup products, read Steenrod
        operations, and follow each value to its computation and provenance.
      </p>

      <div className="actions">
        <Link className="button" href="/spaces/">
          Browse spaces
        </Link>
        <Link className="button button-secondary" href="/query/">
          Query by invariants
        </Link>
      </div>
      <p className="small muted">
        Browse by name and group, or query by torsion, groups, Steenrod images
        and characteristic classes.
      </p>

      <h2>Examples</h2>
      <div className="chips">
        {EXAMPLES.map((example) => (
          <Link key={example.slug} className="chip" href={`/spaces/${example.slug}/`}>
            <Math tex={example.tex} />
          </Link>
        ))}
      </div>

      <p className="small muted">
        {data.counts.spaces} spaces · {data.counts.theories} theory records ·{" "}
        {data.families.filter((f) => f.id !== "point").length} browse groups.
      </p>
    </main>
  );
}
