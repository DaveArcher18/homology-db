import Link from "next/link";
import { manifest } from "@/lib/corpus";

export const metadata = { title: "Homology Atlas" };
import { Math } from "./components/math";
import { Thumbs } from "./components/thumbs";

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
      <p className="kicker">A topology reference</p>
      <h1>Homology Atlas <Thumbs slot="home:page" /></h1>
      <p className="lede">
        A reference for the homology and cohomology of topological spaces. Compare
        coefficients, inspect cohomology rings and cup products, read Steenrod
        operations, and follow each result to its computation and provenance.
      </p>

      <p style={{ marginTop: "1.4rem" }}>
        <Link className="button" href="/spaces/">
          Browse spaces
        </Link>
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
        {data.families.filter((f) => f.id !== "point").length} families. Unavailable results remain
        explicitly labelled; absence is never presented as zero.
      </p>
    </main>
  );
}
