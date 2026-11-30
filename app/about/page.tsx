import { manifest } from "@/lib/corpus";

export const metadata = { title: "About · Homology Atlas" };

export default function AboutPage() {
  const data = manifest();
  return (
    <main>
      <p className="tag">About</p>
      <h1>Where the numbers come from</h1>

      <p>
        Every group, ring and Steenrod operation here is a computed record from{" "}
        <a href={data.source.repository}>cohomology-tables</a> ({data.source.license}
        ), at commit <code>{data.source.commit.slice(0, 12)}</code>.
      </p>

      <p>
        A space is a homotopy type. It is matched to the upstream catalogue by the
        SHA-256 of its facet list, or by a reviewed name where our model is a CW
        complex and theirs is a triangulation.
      </p>

      <p>
        What you see is stored, not derived at read time: groups as rank plus
        torsion, rings as a presentation with structure constants, Steenrod
        operations as matrices at each prime. A coverage claim says how far each
        record is complete — a missing value is only zero when that claim says so.
      </p>

      <p className="small muted">
        {data.counts.spaces} spaces · {data.counts.theories} theory records ·{" "}
        {data.counts.matched_by_hash} matched by hash ·{" "}
        {data.counts.matched_by_name} by name.
      </p>
    </main>
  );
}
