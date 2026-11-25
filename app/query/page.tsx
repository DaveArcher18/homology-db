import Link from "next/link";

export default function QueryPage() {
  return (
    <main>
      <p className="tag">Query</p>
      <h1>Find a space by its properties</h1>
      <p className="lede">
        Structured search runs against the database. Pages are rendered from the
        corpus, so browsing costs no queries; this page is the only one that reads
        the database.
      </p>

      <p className="note">
        The form lands in the next commit, with these filters: theory, degree
        range, minimum rank, torsion divisible by <code>n</code>, vanishing above{" "}
        <code>n</code>, has a ring, has a Steenrod module, and{" "}
        <code>Sq^k</code> non-zero on a class in a given degree.
      </p>

      <p>
        Until then, the examples that matter can be checked by hand on{" "}
        <Link href="/">the index</Link>. <code>RP^4</code> over <code>F_2</code> has{" "}
        <code>Sq²x = x⁴ ≠ 0</code>; <code>S³ ∨ S⁵</code> has the same mod-2 ring as{" "}
        <code>ΣCP²</code> but different <code>Sq²</code> — which is why the
        operations are stored rather than derived.
      </p>
    </main>
  );
}
