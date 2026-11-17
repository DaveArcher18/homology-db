import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "../../../components/ui/badge";
import { formatGroup, homologyMatrix, spaceById, spaces, unreducedHomology } from "../../../lib/atlas";

export function generateStaticParams() {
  return spaces.map((space) => ({ id: space.id }));
}

export default async function SpacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const decodedId = decodeURIComponent(id);
  const space = spaceById.get(id) ?? spaceById.get(decodedId);
  if (!space) notFound();

  const matrix = homologyMatrix(space);
  const homologyRows = unreducedHomology(space);
  const uncertainHomology = homologyRows.filter((row) => row.knowledgeState !== "exact");

  const cohomologyDegrees = [...new Set(space.cohomology.flatMap((ring) => ring.groups.map((group) => group.degree)))].sort(
    (a, b) => a - b,
  );
  const cohomologyCells = new Map(
    space.cohomology.flatMap((ring) => ring.groups.map((group) => [`${ring.coefficient}:${group.degree}`, group] as const)),
  );
  const maxCohomologyDegree = Math.max(...cohomologyDegrees, 0);

  const torsionOrders = [...new Set(homologyRows.flatMap((row) => row.torsionOrders))].sort((a, b) => a - b);
  const reviewStates = space.reliability.reviewStates;

  function cellTone(orders: number[]) {
    return orders.length > 0 ? "bg-amber-50/70" : "";
  }

  return (
    <>
      <nav className="mb-4 text-sm text-slate-500">
        <Link className="hover:text-[var(--color-ink)]" href="/search">
          Search
        </Link>
        <span className="mx-2">/</span>
        <span>{space.family}</span>
      </nav>

      <header className="mb-8 max-w-3xl">
        <div className="mb-3 flex flex-wrap gap-2">
          <Badge>{space.kind.replaceAll("_", " ")}</Badge>
          <Badge tone="muted">{space.family}</Badge>
          {space.primaryAtlasEligible ? <Badge tone="ok">primary atlas</Badge> : <Badge tone="warn">not primary atlas</Badge>}
          {space.classicalCore ? <Badge>classical core</Badge> : null}
        </div>
        <h1 className="text-4xl font-semibold tracking-tight">{space.label}</h1>
        {space.tex ? <p className="mono mt-1 text-sm text-slate-500">{space.tex}</p> : null}
        <p className="mt-4 text-slate-600">{space.summary}</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80">
            <div className="flex items-end justify-between gap-3 border-b border-[var(--color-rule)] px-5 py-4">
              <div>
                <h2 className="font-semibold tracking-tight">Ordinary homology</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Unreduced rows. Reduced rows exist in the fixture and are excluded here.
                </p>
              </div>
              <Badge tone="muted">{homologyRows.length} rows</Badge>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Coefficient</th>
                    {matrix.degrees.map((degree) => (
                      <th key={degree} className="px-4 py-3">
                        H_{degree}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.coefficients.map((coefficient) => (
                    <tr key={coefficient} className="border-t border-[var(--color-rule)]">
                      <th className="px-4 py-3 text-left font-medium">{coefficient}</th>
                      {matrix.degrees.map((degree) => {
                        const group = matrix.cells.get(`${coefficient}:${degree}`);
                        return (
                          <td key={degree} className={`px-4 py-3 ${group ? cellTone(group.torsionOrders) : ""}`}>
                            {group ? (
                              <code className="mono text-xs">{formatGroup(group)}</code>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-[var(--color-rule)] px-5 py-3 text-xs text-slate-600">
              <span>Encodings:</span>
              <Badge tone="muted">{homologyRows.filter((row) => row.encoding === "integral").length} integral</Badge>
              <Badge tone="muted">
                {homologyRows.filter((row) => row.encoding === "field_dimension").length} field dimension
              </Badge>
              {torsionOrders.length > 0 ? (
                <Badge tone="torsion">torsion: {torsionOrders.map((order) => `Z/${order}`).join(", ")}</Badge>
              ) : (
                <Badge tone="ok">no torsion recorded</Badge>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80">
            <div className="border-b border-[var(--color-rule)] px-5 py-4">
              <h2 className="font-semibold tracking-tight">Ordinary cohomology rings</h2>
              <p className="mt-1 text-sm text-slate-600">
                {space.cohomology.length} ring records. Absent products mean zero only when the ring says multiplication
                is complete.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Coefficient</th>
                    {Array.from({ length: maxCohomologyDegree + 1 }, (_, degree) => (
                      <th key={degree} className="px-4 py-3">
                        H^{degree}
                      </th>
                    ))}
                    <th className="px-4 py-3">Presentation</th>
                    <th className="px-4 py-3">Source</th>
                    <th className="px-4 py-3">Review</th>
                  </tr>
                </thead>
                <tbody>
                  {space.cohomology.map((ring) => (
                    <tr key={ring.recordId} className="border-t border-[var(--color-rule)]">
                      <th className="px-4 py-3 text-left font-medium">{ring.coefficient}</th>
                      {Array.from({ length: maxCohomologyDegree + 1 }, (_, degree) => {
                        const group = cohomologyCells.get(`${ring.coefficient}:${degree}`);
                        return (
                          <td key={degree} className={`px-4 py-3 ${group ? cellTone(group.torsionOrders) : ""}`}>
                            {group ? (
                              <code className="mono text-xs">{formatGroup(group)}</code>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-4 py-3 text-xs text-slate-600">{ring.presentationPlain || "—"}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {ring.provenanceKind.replaceAll("_", " ")}
                        {ring.engine ? (
                          <span className="block text-slate-400">
                            {ring.engine} {ring.engineVersion}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={ring.reviewState === "human_review_pending" ? "warn" : "muted"}>
                          {ring.reviewState.replaceAll("_", " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
            <h2 className="font-semibold tracking-tight">Completeness region</h2>
            {space.completeness ? (
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">Kind</dt>
                  <dd className="mt-1">{space.completeness.kind.replaceAll("_", " ")}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">Materialized through</dt>
                  <dd className="mt-1">degree {space.completeness.computedThroughDegree}</dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">Upper vanishing starts at</dt>
                  <dd className="mt-1">
                    {space.completeness.upperVanishingStartsAt === null
                      ? "not recorded"
                      : `degree ${space.completeness.upperVanishingStartsAt}`}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs uppercase tracking-wide text-slate-500">Detail</dt>
                  <dd className="mt-1 text-slate-600">{space.completeness.detail}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-sm text-rose-700">No Completeness region recorded. Do not infer a zero tail.</p>
            )}
          </section>
        </div>

        <aside className="space-y-4">
          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
            <h2 className="text-sm font-semibold tracking-tight">Reliability</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Computation systems</dt>
                <dd className="mt-1">{space.reliability.algorithmCount}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Cross-check</dt>
                <dd className="mt-1">
                  <Badge tone={space.reliability.crossCheckState === "multiple_systems" ? "ok" : "warn"}>
                    {space.reliability.crossCheckState.replaceAll("_", " ")}
                  </Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Ring review states</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {reviewStates.map((state) => (
                    <Badge key={state} tone={state === "human_review_pending" ? "warn" : "muted"}>
                      {state.replaceAll("_", " ")}
                    </Badge>
                  ))}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">Theorem check / certificate</dt>
                <dd className="mt-1 text-slate-600">
                  {space.reliability.hasTheoremCheck ? "theorem check recorded" : "no theorem check"} ·{" "}
                  {space.reliability.hasCertificate ? "certificate recorded" : "no certificate"}
                </dd>
              </div>
            </dl>
            <p className="mt-4 border-t border-[var(--color-rule)] pt-3 text-xs text-slate-500">
              A chain hash and a review label are provenance, not a proof.
            </p>
          </section>

          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
            <h2 className="text-sm font-semibold tracking-tight">Uncertainty flags</h2>
            {uncertainHomology.length === 0 && space.dataQualityState === "valid" ? (
              <p className="mt-3 text-sm text-slate-600">
                No non-exact Knowledge state and no data-quality defect in this record. Absence of a flag is not a claim
                of external review.
              </p>
            ) : (
              <div className="mt-3 space-y-2 text-sm text-rose-700">
                <p>{uncertainHomology.length} non-exact homology rows.</p>
                <p>Data quality: {space.dataQualityState}</p>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
            <h2 className="text-sm font-semibold tracking-tight">Model</h2>
            {space.models.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">No Model recorded.</p>
            ) : (
              space.models.map((model) => (
                <div key={model.id} className="mt-3 space-y-2 text-sm">
                  <p className="font-medium">{model.name}</p>
                  <p className="text-slate-600">{model.construction}</p>
                  <p className="text-xs text-slate-500">
                    kind: {model.kind} · chain: <code className="mono">{model.chainSha256.slice(0, 12)}…</code>
                  </p>
                </div>
              ))
            )}
          </section>

          <section className="rounded-xl border border-[var(--color-rule)] bg-white/80 p-5">
            <h2 className="text-sm font-semibold tracking-tight">Evidence</h2>
            {space.evidence.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">No Evidence recorded.</p>
            ) : (
              space.evidence.map((evidence) => (
                <div key={evidence.id} className="mt-3 space-y-2 text-sm">
                  <p className="mono text-xs text-slate-500">{evidence.algorithmId}</p>
                  <p className="text-slate-600">{evidence.computationSketch}</p>
                  <Badge tone={evidence.releaseStatus.includes("not_externally") ? "warn" : "muted"}>
                    {evidence.releaseStatus.replaceAll("_", " ")}
                  </Badge>
                  <p className="text-xs text-slate-500">{evidence.reliability}</p>
                </div>
              ))
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
