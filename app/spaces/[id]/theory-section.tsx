"use client";

import { useMemo, useState } from "react";
import { theoryLabel } from "@/lib/labels";
import { presentationToHtml } from "@/lib/tex";
import type { GroupRow, Theory } from "@/lib/corpus";

const ORDER = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"];

export function TheorySection({ theories }: { theories: Record<string, Theory> }) {
  const available = ORDER.filter((id) => theories[id]);
  const [selected, setSelected] = useState<string>(
    available.includes("HZ") ? "HZ" : (available[0] ?? "HZ"),
  );
  const theory = theories[selected];

  const classesByDegree = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const entry of theory?.cohomology?.degrees ?? []) {
      map.set(entry.degree, entry.classes);
    }
    return map;
  }, [theory]);

  if (!theory) return <p className="empty">No ordinary cohomology record.</p>;

  return (
    <>
      <label className="small muted" htmlFor="theory" style={{ marginRight: "0.6rem" }}>
        Coefficients
      </label>
      <select
        id="theory"
        value={selected}
        onChange={(event) => setSelected(event.target.value)}
        style={{ marginBottom: "1.2rem" }}
      >
        {available.map((id) => (
          <option key={id} value={id}>
            {theoryLabel(id)}
          </option>
        ))}
      </select>

      <div className="pair">
        <section>
          <h3>Homology</h3>
          <GroupsTable
            rows={theory.homology?.degrees ?? []}
            variant="homology"
            theoryId={selected}
            theory={theory}
          />
        </section>
        <section>
          <h3>Cohomology</h3>
          <GroupsTable
            rows={theory.homology?.degrees ?? []}
            variant="cohomology"
            theoryId={selected}
            theory={theory}
          />
        </section>
      </div>

      <h3>Cohomology ring</h3>
      <p>
        {theory.ring?.presentation ? (
          <span
            className="math"
            role="math"
            aria-label={theory.ring.presentation}
            dangerouslySetInnerHTML={{
              __html: presentationToHtml(theory.ring.presentation),
            }}
          />
        ) : (
          "—"
        )}
      </p>

      {theory.ring ? (
        <details>
          <summary>
            Cup-product table{" "}
            <span className="muted small">({theory.ring.products.length} products)</span>
          </summary>
          <div className="details-body">
            {theory.ring.products.length === 0 ? (
              <p className="empty">All products of positive-degree classes are zero.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>product</th>
                    <th>result</th>
                  </tr>
                </thead>
                <tbody>
                  {theory.ring.products.slice(0, 400).map((product, index) => {
                    const [aDegree, aIndex, bDegree, bIndex, coefficients] = product;
                    const left = classesByDegree.get(aDegree)?.[aIndex - 1] ?? `e${aIndex}`;
                    const right = classesByDegree.get(bDegree)?.[bIndex - 1] ?? `e${bIndex}`;
                    const targetDegree = aDegree + bDegree;
                    const target = classesByDegree.get(targetDegree) ?? [];
                    return (
                      <tr key={index}>
                        <td className="mono">
                          {left} · {right}
                        </td>
                        <td className="mono">
                          {imageText(coefficients, target)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {theory.ring.products.length > 400 ? (
              <p className="small muted">
                Showing the first 400 of {theory.ring.products.length}.
              </p>
            ) : null}
            {theory.ring.algebra_generators.length > 0 ? (
              <p className="small muted">
                Generators:{" "}
                {theory.ring.algebra_generators
                  .map((generator) => `${generator.label} (deg ${generator.degree})`)
                  .join(", ")}
                {theory.ring.relations.length > 0
                  ? ` · relations: ${theory.ring.relations.join(", ")}`
                  : ""}
              </p>
            ) : null}
          </div>
        </details>
      ) : null}
    </>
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

function imageText(coefficients: string[], target: string[]): string {
  const terms = coefficients.flatMap((coefficient, index) => {
    if (coefficient === "0") return [];
    const label = target[index] ?? `e${index + 1}`;
    return [coefficient === "1" ? label : `${coefficient}·${label}`];
  });
  return terms.length ? terms.join(" + ") : "0";
}

function GroupsTable({
  rows,
  variant,
  theoryId,
  theory,
}: {
  rows: GroupRow[];
  variant: "homology" | "cohomology";
  theoryId: string;
  theory: Theory;
}) {
  if (rows.length === 0) return <p className="empty">No record.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th className="num">n</th>
          <th>{theoryId === "HZ" ? "group" : "dimension"}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const previous = rows.find((item) => item.degree === row.degree - 1);
          const torsion =
            variant === "cohomology" && theoryId === "HZ"
              ? previous?.torsion ?? []
              : [];
          return (
            <tr key={row.degree}>
              <td className="num">{row.degree}</td>
              <td className="mono">{groupText(row.rank, torsion, theoryId)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
