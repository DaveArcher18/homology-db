import Link from "next/link";
import { notFound } from "next/navigation";
import {
  loadSpace,
  spaceSlugs,
  theoryLabel,
  type GroupRow,
  type Operation,
  type SteenrodRecord,
  type Theory,
} from "@/lib/corpus";

export function generateStaticParams() {
  return spaceSlugs().map((slug) => ({ id: slug }));
}

export default async function SpacePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const slugs = spaceSlugs();
  if (!slugs.includes(id)) notFound();
  const space = loadSpace(id);
  const dimension = space.upstream.complex.dimension ?? null;

  return (
    <main>
      <p className="tag">
        {space.kind} · {Object.keys(space.theories).length} theories
      </p>
      <h1>{space.name}</h1>
      <p className="lede">
        {space.topological_type ?? "Space"} · upstream label{" "}
        <code>{space.upstream.label}</code>
        {dimension !== null ? ` · dimension ${dimension}` : ""}
      </p>

      {space.coverage ? (
        <p className="note small">
          Complete through degree {space.coverage.computed_through_degree};
          zero above {space.coverage.upper_vanishing_starts_at}. A missing row is
          only zero because this claim says so.
        </p>
      ) : null}

      <h2>Homology and cohomology</h2>
      <div className="grid">
        {Object.entries(space.theories).map(([theoryId, theory]) => (
          <GroupsTable key={theoryId} theoryId={theoryId} theory={theory} />
        ))}
      </div>

      <h2>Cup-product ring</h2>
      {Object.entries(space.theories).map(([theoryId, theory]) =>
        theory.ring ? (
          <p key={theoryId}>
            <span className="tag">{theoryLabel(theoryId)}</span>
            <code>{theory.ring.presentation ?? "—"}</code>
          </p>
        ) : null,
      )}

      <h2>Steenrod operations</h2>
      {Object.keys(space.steenrod).length === 0 ? (
        <p className="muted">No Steenrod record for this space.</p>
      ) : (
        Object.entries(space.steenrod).map(([prime, record]) => (
          <SteenrodModule
            key={prime}
            prime={prime}
            record={record}
            theory={space.theories[`HF_${prime}`]}
          />
        ))
      )}

      {space.citations.length > 0 ? (
        <>
          <h2>Sources</h2>
          <ul className="small">
            {space.citations.map((citation) => (
              <li key={citation.id + (citation.locator ?? "")}>
                {citation.url ? (
                  <a href={citation.url}>{citation.title}</a>
                ) : (
                  citation.title
                )}
                {citation.year ? ` (${citation.year})` : ""} —{" "}
                {citation.locator ?? citation.role}
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="small muted">
        Facets{" "}
        <code>{(space.upstream.complex.facets_sha256 ?? "—").slice(0, 12)}</code> ·
        catalogue {space.catalogue_source}
      </p>

      <p className="small">
        <Link href="/">All spaces</Link>
      </p>
    </main>
  );
}

function groupText(rank: number, torsion: string[], theoryId: string): string {
  const base =
    theoryId === "HZ" ? "Z" : theoryId === "HQ" ? "Q" : `F${theoryId.slice(3)}`;
  const parts: string[] = [];
  if (rank > 0) parts.push(rank === 1 ? base : `${base}^${rank}`);
  for (const order of torsion) parts.push(`Z/${order}`);
  return parts.length ? parts.join(" ⊕ ") : "0";
}

function GroupsTable({ theoryId, theory }: { theoryId: string; theory: Theory }) {
  const rows = theory.homology?.degrees ?? [];
  if (rows.length === 0) return null;
  return (
    <div>
      <h3>{theoryLabel(theoryId)}</h3>
      <table>
        <thead>
          <tr>
            <th className="num">n</th>
            <th>H_n</th>
            <th>H^n</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.degree}>
              <td className="num">{row.degree}</td>
              <td className="mono">{groupText(row.rank, row.torsion, theoryId)}</td>
              <td className="mono">{cohomologyText(row, theory, theoryId)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function cohomologyText(row: GroupRow, theory: Theory, theoryId: string): string {
  // Universal coefficients: H^n has the free part of H_n and the torsion of H_{n-1}.
  // Over a field the previous row has no torsion, so this is just the dimension.
  const previous = theory.homology?.degrees.find((r) => r.degree === row.degree - 1);
  return groupText(row.rank, theoryId === "HZ" ? previous?.torsion ?? [] : [], theoryId);
}

function imageText(coefficients: string[], target: string[]): string {
  const terms = coefficients.flatMap((coefficient, index) => {
    if (coefficient === "0") return [];
    const label = target[index] ?? `e${index + 1}`;
    return [coefficient === "1" ? label : `${coefficient}·${label}`];
  });
  return terms.length ? terms.join(" + ") : "0";
}

function SteenrodModule({
  prime,
  record,
  theory,
}: {
  prime: string;
  record: SteenrodRecord;
  theory: Theory | undefined;
}) {
  const classesByDegree = new Map(
    (theory?.cohomology?.degrees ?? []).map((entry) => [entry.degree, entry.classes]),
  );
  const groups = new Map<string, Operation[]>();
  for (const operation of record.operations) {
    const [op, k] = operation;
    const key = k === null ? op : `${op}${k}`;
    groups.set(key, [...(groups.get(key) ?? []), operation]);
  }
  const zero = record.slots.filter((slot) => slot.status === "zero_by_degree").length;
  const computed = record.slots.length - zero;

  return (
    <section>
      <h3>
        <span className="tag">F{prime}</span>
        {computed} computed slots · {zero} zero by degree
      </h3>
      <p className="small muted">
        Basis by degree on the{" "}
        <Link href={`#classes-${prime}`}>class list</Link>. Zero images are written{" "}
        <code>0</code>, not omitted.
      </p>

      <div id={`classes-${prime}`}>
        <table>
          <thead>
            <tr>
              <th>degree</th>
              <th>classes</th>
            </tr>
          </thead>
          <tbody>
            {[...classesByDegree.entries()]
              .filter(([, classes]) => classes.length > 0)
              .map(([degree, classes]) => (
                <tr key={degree}>
                  <td className="num">{degree}</td>
                  <td className="mono">{classes.join(", ")}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {[...groups.entries()].map(([key, operations]) => (
        <table key={key}>
          <thead>
            <tr>
              <th>{key}</th>
              <th>image</th>
            </tr>
          </thead>
          <tbody>
            {operations
              .sort((a, b) => a[2] - b[2] || a[3] - b[3])
              .map((operation) => {
                const [, , degree, index, imageDegree, coefficients] = operation;
                const source = classesByDegree.get(degree)?.[index - 1] ?? `e${index}`;
                const target = classesByDegree.get(imageDegree) ?? [];
                return (
                  <tr key={`${degree}-${index}`}>
                    <td className="mono">
                      {source} <span className="muted">(deg {degree})</span>
                    </td>
                    <td className="mono">{imageText(coefficients, target)}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      ))}

      <p className="small muted">
        fpkernel {record.provenance.fpkernel_version ?? "—"} · julia{" "}
        {record.provenance.julia_version ?? "—"} · commit{" "}
        <code>{(record.provenance.git_commit ?? "").slice(0, 8)}</code> ·{" "}
        {record.provenance.date ?? "—"}
        {record.provenance.git_dirty ? " · dirty tree" : ""}
      </p>
    </section>
  );
}
