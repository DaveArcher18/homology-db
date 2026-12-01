import type { Operation, SteenrodRecord, Theory } from "@/lib/corpus";
import { Math } from "../../components/math";
import { imageText } from "@/lib/format";

export function SteenrodSection({
  prime,
  record,
  theory,
}: {
  prime: string;
  record: SteenrodRecord;
  theory?: Theory;
}) {
  const zero = record.slots.filter(
    (slot) => slot.status === "zero_by_degree",
  ).length;
  const computed = record.slots.length - zero;
  const classesByDegree = new Map(
    (theory?.cohomology?.degrees ?? []).map((entry) => [
      entry.degree,
      entry.classes,
    ]),
  );
  const groups = new Map<string, Operation[]>();
  for (const operation of record.operations) {
    const [op, k] = operation;
    const key = k === null ? op : `${op}${k}`;
    groups.set(key, [...(groups.get(key) ?? []), operation]);
  }

  return (
    <>
      <h3>
        <span className="tag">F{prime}</span> Steenrod operations
      </h3>
      <p className="small muted">
        {computed} computed slots · {zero} zero by degree. Coordinates are taken
        in the basis above; a zero image is written <code>0</code>, not omitted.
      </p>

      {groups.size === 0 ? (
        <p className="empty">No operation has a stored image.</p>
      ) : (
        [...groups.entries()].map(([key, group]) => (
          <details key={key} open={groups.size <= 4}>
            <summary>
              <OperationLabel keyName={key} />{" "}
              <span className="muted small">
                ({group.length === 1 ? "1 class" : `${group.length} classes`})
              </span>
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
                  {group
                    .slice()
                    .sort((a, b) => a[2] - b[2] || a[3] - b[3])
                    .map((operation) => {
                      const [, , degree, index, imageDegree, coefficients] =
                        operation;
                      const source =
                        classesByDegree.get(degree)?.[index - 1] ?? `e${index}`;
                      return (
                        <tr key={`${degree}-${index}`}>
                          <td className="mono">
                            {source}{" "}
                            <span className="muted">(deg {degree})</span>
                          </td>
                          <td className="mono">
                            {imageText(
                              coefficients,
                              classesByDegree.get(imageDegree) ?? [],
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </details>
        ))
      )}

      <CharacteristicClasses
        record={record}
        classesByDegree={classesByDegree}
      />
      <Provenance record={record} />
    </>
  );
}

function CharacteristicClasses({
  record,
  classesByDegree,
}: {
  record: SteenrodRecord;
  classesByDegree: Map<number, string[]>;
}) {
  const wu = Array.isArray(record.wu) ? record.wu : [];
  const sw = Array.isArray(record.stiefel_whitney) ? record.stiefel_whitney : [];

  if (wu.length === 0 && sw.length === 0) {
    if (record.closed_manifold === true) {
      return (
        <>
          <h4>Characteristic classes</h4>
          <p className="empty">Not recorded.</p>
        </>
      );
    }
    return null;
  }

  const degrees = [...new Set([...wu, ...sw].map((entry) => entry.degree))].sort(
    (a, b) => a - b,
  );
  const at = (rows: typeof wu, degree: number) =>
    rows.find((entry) => entry.degree === degree);

  return (
    <>
      <h4>Characteristic classes</h4>
      <p className="small muted">
        Wu classes <span className="math">v</span> and Stiefel–Whitney classes{" "}
        <span className="math">w</span>, related by{" "}
        <span className="math">w = Sq(v)</span>. Zero is written <code>0</code>.
      </p>
      <table>
        <thead>
          <tr>
            <th className="num">degree</th>
            <th>v (Wu)</th>
            <th>w (Stiefel–Whitney)</th>
          </tr>
        </thead>
        <tbody>
          {degrees.map((degree) => {
            const target = classesByDegree.get(degree) ?? [];
            const v = at(wu, degree);
            const w = at(sw, degree);
            return (
              <tr key={degree}>
                <td className="num">{degree}</td>
                <td className="mono">
                  {v ? imageText(v.coefficients, target) : "—"}
                </td>
                <td className="mono">
                  {w ? imageText(w.coefficients, target) : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function Provenance({ record }: { record: SteenrodRecord }) {
  const p = record.provenance;
  return (
    <p className="small muted">
      {p.generator ? `derived by ${p.generator}` : `fpkernel ${p.fpkernel_version ?? "—"}`}
      {p.julia_version ? ` · julia ${p.julia_version}` : ""}
      {p.git_commit ? (
        <>
          {" "}
          · commit <code>{p.git_commit.slice(0, 8)}</code>
        </>
      ) : null}
      {p.date ? ` · ${p.date}` : ""}
      {p.git_dirty ? " · dirty tree" : ""}
      {record.checks.fail > 0 ? ` · ${record.checks.fail} checks failed` : ""}
    </p>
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
