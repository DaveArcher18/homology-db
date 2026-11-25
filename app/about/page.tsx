import { manifest } from "@/lib/corpus";

export default function AboutPage() {
  const data = manifest();
  return (
    <main>
      <p className="tag">About</p>
      <h1>Where the numbers come from</h1>

      <p>
        Every group, ring and Steenrod operation on this site is a computed record
        from{" "}
        <a href={data.source.repository}>cohomology-tables</a>, released under{" "}
        {data.source.license}. The commit this site was built from is{" "}
        <code>{data.source.commit}</code>.
      </p>

      <p>
        A space is a homotopy type. It is matched to the upstream catalogue by the
        SHA-256 of its canonical facet list where the presentations agree, and by a
        reviewed name mapping for the classical spaces, where our model is a CW
        complex and theirs is a triangulation.
      </p>

      <h2>What is stored, and what is not</h2>
      <ul>
        <li>
          Homology and cohomology are stored unreduced, as rank plus torsion
          orders. Over <code>Z</code>, cohomology is derived from homology by
          universal coefficients; over a field it is the dimension.
        </li>
        <li>
          The cup-product ring is stored as a presentation plus structure constants
          on a named set of classes.
        </li>
        <li>
          Steenrod operations are stored as matrices on those classes at each prime
          computed. A zero image is a stored zero, not an omission.
        </li>
        <li>
          A <em>coverage</em> claim says how far each record is complete. A missing
          value is only zero when that claim says so.
        </li>
      </ul>

      <p className="small muted">
        {data.counts.spaces} spaces · {data.counts.theories} theory records ·{" "}
        {data.counts.matched_by_hash} matched by hash ·{" "}
        {data.counts.matched_by_name} by name.
      </p>
    </main>
  );
}
