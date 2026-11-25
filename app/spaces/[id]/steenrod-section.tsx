import type { Operation, SteenrodRecord, Theory } from "@/lib/corpus";
import { Math } from "../../components/math";

export function SteenrodSection({
  steenrod,
  theories,
}: {
  steenrod: Record<string, SteenrodRecord>;
  theories: Record<string, Theory>;
}) {
  const primes = Object.keys(steenrod).sort((a, b) => Number(a) - Number(b));
  if (primes.length === 0) {
    return <p className="empty">No Steenrod record for this space.</p>;
  }

  return (
    <>
      {primes.map((prime) => {
        const record = steenrod[prime];
        const theory = theories[`HF_${prime}`];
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
          <section key={prime}>
            <h3>
              <span className="tag">F{prime}</span> {computed} computed slots ·{" "}
              {zero} zero by degree
            </h3>
            <p className="small muted">
              Coordinates are taken in the class list below. A zero image is
              written <code>0</code>, not omitted.
            </p>

            <details open={primes.length === 1}>
              <summary>Class list</summary>
              <div className="details-body">
                <table>
                  <thead>
                    <tr>
                      <th className="num">degree</th>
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
            </details>

            {[...groups.entries()].map(([key, operations]) => (
              <details key={key} open={groups.size <= 4}>
                <summary>
                  <OperationLabel keyName={key} />{" "}
                  <span className="muted small">({operations.length} classes)</span>
                </summary>
                <div className="details-body">
                  <table>
                    <thead>
                      <tr>
                        <th>source</th>
                        <th>image</th>
                      </tr>
                    </thead>
                    <tbody>
                      {operations
                        .slice()
                        .sort((a, b) => a[2] - b[2] || a[3] - b[3])
                        .map((operation) => {
                          const [, , degree, index, imageDegree, coefficients] = operation;
                          const source =
                            classesByDegree.get(degree)?.[index - 1] ?? `e${index}`;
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
                </div>
              </details>
            ))}

            <p className="small muted">
              fpkernel {record.provenance.fpkernel_version ?? "—"} · julia{" "}
              {record.provenance.julia_version ?? "—"} · commit{" "}
              <code>{(record.provenance.git_commit ?? "").slice(0, 8)}</code> ·{" "}
              {record.provenance.date ?? "—"}
              {record.provenance.git_dirty ? " · dirty tree" : ""}
              {record.checks.fail > 0 ? ` · ${record.checks.fail} checks failed` : ""}
            </p>
          </section>
        );
      })}
    </>
  );
}

function OperationLabel({ keyName }: { keyName: string }) {
  const match = keyName.match(/^(Sq|P)(\d+)$/);
  if (match) {
    return <Math tex={`${match[1]}^{${match[2]}}`} />;
  }
  if (keyName === "beta") return <Math tex="\\beta" />;
  return <span className="mono">{keyName}</span>;
}

function imageText(coefficients: string[], target: string[]): string {
  const terms = coefficients.flatMap((coefficient, index) => {
    if (coefficient === "0") return [];
    const label = target[index] ?? `e${index + 1}`;
    return [coefficient === "1" ? label : `${coefficient}·${label}`];
  });
  return terms.length ? terms.join(" + ") : "0";
}
