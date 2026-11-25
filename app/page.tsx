import Link from "next/link";
import { loadSpace, manifest, spaceSlugs } from "@/lib/corpus";

export default function Home() {
  const data = manifest();
  const spaces = spaceSlugs().map(loadSpace);
  const steenrod = spaces.reduce((n, s) => n + Object.keys(s.steenrod).length, 0);
  const operations = spaces.reduce(
    (n, s) => n + Object.values(s.steenrod).reduce((m, r) => m + r.operations.length, 0),
    0,
  );

  return (
    <main>
      <p className="tag">Atlas</p>
      <h1>Homology, cohomology and Steenrod operations</h1>
      <p className="lede">
        {data.counts.spaces} spaces, each with its ordinary homology and cohomology
        over seven coefficient theories, the cup-product ring, and its Steenrod
        module at the primes computed. Every value is a computed record, not a
        summary.
      </p>

      <div className="grid">
        <div>
          <h3>Spaces</h3>
          <p className="mono">{data.counts.spaces}</p>
        </div>
        <div>
          <h3>Theory records</h3>
          <p className="mono">{data.counts.theories}</p>
        </div>
        <div>
          <h3>Steenrod modules</h3>
          <p className="mono">{steenrod}</p>
        </div>
        <div>
          <h3>Operations</h3>
          <p className="mono">{operations.toLocaleString("en-GB")}</p>
        </div>
      </div>

      <p className="small muted">
        Upstream commit <code>{data.source.commit.slice(0, 12)}</code>.{" "}
        {data.counts.matched_by_hash} spaces matched by facet hash,{" "}
        {data.counts.matched_by_name} by reviewed name.
      </p>

      <h2>Spaces</h2>
      <table>
        <thead>
          <tr>
            <th>Space</th>
            <th>Type</th>
            <th>Class</th>
            <th className="num">Theories</th>
            <th className="num">Primes</th>
          </tr>
        </thead>
        <tbody>
          {spaces.map((space) => (
            <tr key={space.id}>
              <td>
                <Link href={`/spaces/${space.slug}/`}>{space.name}</Link>
              </td>
              <td className="muted">{space.topological_type ?? "—"}</td>
              <td className="muted">{space.kind}</td>
              <td className="num">{Object.keys(space.theories).length}</td>
              <td className="num">{Object.keys(space.steenrod).length}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
