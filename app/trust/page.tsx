import Link from "next/link";
import { loadSpace, manifest, spaceSlugs } from "@/lib/corpus";
import { NO_REVIEW, originOf } from "@/lib/derivation";
import { Math } from "../components/math";
import { Thumbs } from "../components/thumbs";

export const metadata = { title: "Trust · Homology Atlas" };

export default function TrustPage() {
  const data = manifest();
  const spaces = spaceSlugs().map(loadSpace);

  const computations = spaces.reduce(
    (total, space) =>
      total +
      Object.keys(space.theories).length +
      Object.keys(space.steenrod).length,
    0,
  );
  const derived = spaces.filter((space) =>
    space.catalogue_source.startsWith("derived:"),
  );
  const catalogue = spaces.filter(
    (space) => space.catalogue_source === "derived_from_upstream",
  );
  const coverage = { complete: 0, periodic: 0, none: 0 };
  for (const space of spaces) {
    if (space.coverage?.kind === "periodic") coverage.periodic += 1;
    else if (space.coverage?.kind) coverage.complete += 1;
    else coverage.none += 1;
  }

  const example = loadSpace("real-projective-space-4");
  const exampleOrigin = originOf(example);
  const facets = example.upstream.complex?.facets_sha256 ?? "";

  return (
    <main className="wrap page">
      <p className="tag">Trust</p>
      <h1>What this is, and why you can check it <Thumbs slot="trust:page" /></h1>

      <section id="what">
        <p>
          A read-only atlas of {data.counts.spaces} spaces: homology, cohomology,
          cup-product rings, Steenrod operations and characteristic classes, each
          over seven coefficient theories, with a structured query over the same
          data.
        </p>
        <p className="small muted">
          {data.counts.spaces} spaces · {data.counts.theories} theory records ·{" "}
          {computations} computations · {derived.length} derived ·{" "}
          {catalogue.length} catalogue-derived
        </p>
      </section>

      <h2>Why can we trust the results?</h2>

      <section id="origin">
        <h3>Nothing is hand-typed</h3>
        <p>
          Every value is computed by a named engine from a named model, or derived
          by a named rule from a citation. The corpus records which, per theory and
          per prime, and the pages are rendered from that record rather than from
          prose.
        </p>
        <p className="small muted">
          <Math tex={example.name_tex} plain={example.name} /> — {exampleOrigin.label}: {exampleOrigin.detail}{" "}
          Its model is recorded by the SHA-256 of its facet list,{" "}
          <code>{facets.slice(0, 12)}</code>, and its citation is Hatcher,{" "}
          <em>Algebraic Topology</em>, Example 2.42.
        </p>
      </section>

      <section id="workflow">
        <h3>One number, end to end</h3>
        <p>
          The path is the same for every space. The upstream{" "}
          <a href={data.source.repository}>cohomology-tables</a> repository, at
          commit <code>{data.source.commit.slice(0, 12)}</code>, computes the
          invariants. The projection keeps each value with its facet hash and
          citation in <code>corpus/</code>, committed to git. The importer loads
          that corpus into D1 and records the corpus hash. The page you are reading
          was built from the same corpus.
        </p>
      </section>

      <section id="derived">
        <h3>Computed and derived are different</h3>
        <p>
          {derived.length} spaces are{" "}
          <Link href="/spaces/real-projective-space-6/">derived</Link> from the
          standard cell structure by <code>projective-rule/1</code>, with Hatcher
          as the citation. The rule is checked against the six computed projective
          records (ℝP²–ℝP⁵, ℂP²–ℂP³) in the test suite; that check is evidence for
          the rule, not a review of each derived space.
        </p>
        <p>
          {catalogue.length} more spaces are{" "}
          <Link href="/spaces/n7-xs1/">catalogue-derived</Link>: their invariants
          were computed upstream, but they were not in the curated catalogue, so
          the entry (name, family, dimension) is ours. The page says so, because
          that is a different claim from computing the mathematics.
        </p>
        <p>
          Cohomology is itself derived from homology: by universal coefficients
          over ℤ, and by duality over a field. Every cohomology row records which,
          so a derived group is never presented as a computation.
        </p>
      </section>

      <section id="coverage">
        <h3>“Complete” has a meaning</h3>
        <p>
          Coverage is the only thing that lets this site say a missing group is
          zero.
        </p>
        <table>
          <thead>
            <tr>
              <th scope="col">Claim</th>
              <th scope="col">Example</th>
              <th scope="col">What it licenses</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>complete through degree n</td>
              <td>
                <Link href="/spaces/sphere-2/">S²</Link>, through 2
              </td>
              <td>exact through 2; zero above</td>
            </tr>
            <tr>
              <td>periodic, window 0–N</td>
              <td>
                <Link href="/spaces/complex-projective-space-infinity/">
                  <Math tex="\mathbb{C}P^{\infty}" />
                </Link>
                , 0–20, period 2
              </td>
              <td>
                exact through 20; the pattern repeats after, but queries search
                stored rows only
              </td>
            </tr>
            <tr>
              <td>no claim</td>
              <td>
                <Link href="/spaces/n7-xs1/">N₇×S¹</Link>
              </td>
              <td>nothing is implied; a group not shown is unknown</td>
            </tr>
          </tbody>
        </table>
        <p className="small muted">
          {coverage.complete} spaces claim completeness, {coverage.periodic} claim
          a period, {coverage.none} have no claim. If a group has no row and no
          coverage claim says zero, the answer is “not recorded”, never 0.
        </p>
      </section>

      <section id="limits">
        <h3>What is not here</h3>
        <ul>
          <li>
            Coefficients beyond the primes 2, 3, 5, 7 and 11, and beyond ℤ and ℚ.
          </li>
          <li>
            Models and triangulations: the facet hash and the citation are stored,
            the presentation is not.
          </li>
          <li>
            Spaces that are not of finite type, and any degree above the stored
            window. Periodic queries are not implemented.
          </li>
        </ul>
      </section>

      <section id="check">
        <h3>How to check us</h3>
        <ol>
          <li>
            <strong>One URL.</strong> <a href="/api/health">/api/health</a> returns
            the hash of the corpus the deployed database was loaded from. It should
            equal the hash that <code>verify_v01.py</code> prints.
          </li>
          <li>
            <strong>One command.</strong> With a checkout of{" "}
            <a href="https://github.com/DaveArcher18/homology-db">
              the repository
            </a>
            , run <code>python3 scripts/verify_v01.py --remote</code>. It
            recomputes the hash from <code>corpus/</code> and compares it with the
            deployed database.
          </li>
          <li>
            <strong>At the source.</strong> Each space names the upstream commit
            and the facet hash it was matched by; the upstream is public. Derived
            spaces name the rule and its citation instead.
          </li>
        </ol>
        <p className="small muted">
          What this does not prove: that the mathematics is correct. It proves that
          this page, the corpus in git and the deployed database are the same
          build. Correctness evidence is separate — the rule check for the
          projective family, and human review when it exists.
        </p>
      </section>

      <section id="review">
        <h3>No human review yet</h3>
        <p>
          No record on this site has been read and signed by a person. That is a
          statement about the record, not about the mathematics: every value is
          computed or rule-derived, and its provenance is above.
        </p>
        <p className="small muted">
          Every space page therefore carries “{NO_REVIEW}”.
        </p>
      </section>

      <section id="detail">
        <h3>Where the detail lives</h3>
        <ul>
          <li>
            <a href="https://github.com/DaveArcher18/homology-db/tree/main/docs/adr">
              Architecture decisions
            </a>
            : the schema, Steenrod storage, derived spaces and this landing.
          </li>
          <li>
            <a href="https://github.com/DaveArcher18/homology-db/blob/main/schema/v0.1.sql">
              The schema
            </a>{" "}
            and{" "}
            <a href="https://github.com/DaveArcher18/homology-db/tree/main/corpus/cohomology-tables-v1">
              the corpus
            </a>
            .
          </li>
        </ul>
      </section>
    </main>
  );
}
