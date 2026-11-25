import type { Operation, SteenrodRecord, Theory } from "@/lib/corpus";
import { Math } from "../../components/math";

type PrimeBlock = {
  prime: string;
  record: SteenrodRecord;
  operations: Operation[];
  zero: number;
  computed: number;
};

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

  const blocks: PrimeBlock[] = primes.map((prime) => {
    const record = steenrod[prime];
    const zero = record.slots.filter((slot) => slot.status === "zero_by_degree").length;
    return { prime, record, operations: record.operations, zero, computed: record.slots.length - zero };
  });
  const collapsed = blocks.filter(isZeroBockstein);

  return (
    <>
      {blocks.map((block) => {
        if (!isZeroBockstein(block)) {
          return (
            <PrimeSection
              key={block.prime}
              block={block}
              theory={theories[`HF_${block.prime}`]}
              classListOpen={blocks.length === 1}
            />
          );
        }
        return block === collapsed[0] ? (
          <ZeroBocksteinSection key="zero-bockstein" blocks={collapsed} />
        ) : null;
      })}
    </>
  );
}

/** A prime whose only operation family is beta, and every beta image is zero. */
function isZeroBockstein(block: PrimeBlock): boolean {
  const operations = block.operations;
  const families = new Set(operations.map((operation) => operation[0]));
  if (families.size !== 1 || !families.has("beta")) return false;
  return operations.every(
    (operation) => operation[5].length === 0 || operation[5].every((value) => value === "0"),
  );
}

function PrimeSection({
  block,
  theory,
  classListOpen,
}: {
  block: PrimeBlock;
  theory?: Theory;
  classListOpen: boolean;
}) {
  const { prime, record, operations, zero, computed } = block;
  const classesByDegree = new Map(
    (theory?.cohomology?.degrees ?? []).map((entry) => [entry.degree, entry.classes]),
  );
  const groups = new Map<string, Operation[]>();
  for (const operation of operations) {
    const [op, k] = operation;
    const key = k === null ? op : `${op}${k}`;
    groups.set(key, [...(groups.get(key) ?? []), operation]);
  }

  return (
    <section>
      <h3>
        <span className="tag">F{prime}</span> {computed} computed slots · {zero} zero by degree
      </h3>
      <p className="small muted">Coordinates are taken in the class list below. A zero image is written <code>0</code>, not omitted.</p>
      <details open={classListOpen}>
        <summary>Class list</summary>
        <div className="details-body">
          <table>
            <thead>
              <tr><th className="num">degree</th><th>classes</th></tr>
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
      {[...groups.entries()].map(([key, group]) => (
        <details key={key} open={groups.size <= 4}>
          <summary>
            <OperationLabel keyName={key} />{" "}
            <span className="muted small">({group.length === 1 ? "1 class" : `${group.length} classes`})</span>
          </summary>
          <div className="details-body">
            <table>
              <thead>
                <tr><th>source</th><th>image</th></tr>
              </thead>
              <tbody>
                {group
                  .slice()
                  .sort((a, b) => a[2] - b[2] || a[3] - b[3])
                  .map((operation) => {
                    const [, , degree, index, imageDegree, coefficients] = operation;
                    const source = classesByDegree.get(degree)?.[index - 1] ?? `e${index}`;
                    return (
                      <tr key={`${degree}-${index}`}>
                        <td className="mono">{source} <span className="muted">(deg {degree})</span></td>
                        <td className="mono">{imageText(coefficients, classesByDegree.get(imageDegree) ?? [])}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </details>
      ))}
      <Provenance record={record} />
    </section>
  );
}

function ZeroBocksteinSection({ blocks }: { blocks: PrimeBlock[] }) {
  const counts = new Set(blocks.map((block) => block.computed));
  const computed =
    counts.size === 1
      ? `${blocks[0].computed} computed slots each`
      : `${blocks.reduce((sum, block) => sum + block.computed, 0)} computed slots in total`;
  return (
    <section>
      <details>
        <summary>
          <span className="math">
            {blocks.map((block, index) => (
              <span key={block.prime}>{index > 0 ? ", " : ""}F<sub>{block.prime}</sub></span>
            ))}
          </span>{" "}
          <span className="muted small">— Bockstein only, all images zero · {computed}</span>
        </summary>
        <div className="details-body">
          {blocks.map((block) => (
            <Provenance key={block.prime} record={block.record} prime={block.prime} />
          ))}
        </div>
      </details>
    </section>
  );
}

function Provenance({ record, prime }: { record: SteenrodRecord; prime?: string }) {
  const p = record.provenance;
  return (
    <p className="small muted">
      {prime ? <span className="tag">F{prime}</span> : null}
      fpkernel {p.fpkernel_version ?? "—"} · julia {p.julia_version ?? "—"} · commit{" "}
      <code>{(p.git_commit ?? "").slice(0, 8)}</code> · {p.date ?? "—"}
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

function imageText(coefficients: string[], target: string[]): string {
  const terms = coefficients.flatMap((coefficient, index) => {
    if (coefficient === "0") return [];
    const label = target[index] ?? `e${index + 1}`;
    return [coefficient === "1" ? label : `${coefficient}·${label}`];
  });
  return terms.length ? terms.join(" + ") : "0";
}
