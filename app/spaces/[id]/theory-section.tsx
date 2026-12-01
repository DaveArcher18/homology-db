"use client";

import { groupText, imageText } from "@/lib/format";
import { presentationToHtml } from "@/lib/tex";
import type { Theory } from "@/lib/corpus";
import { basisClasses, hasMatrix, MATRIX_LIMIT } from "@/lib/cup-products";
import { CupProductMatrix } from "./cup-product-matrix";

export function TheorySection({
  theoryId,
  theory,
}: {
  theoryId: string;
  theory: Theory;
}) {
  const classesByDegree = new Map(
    (theory.cohomology?.degrees ?? []).map((entry) => [
      entry.degree,
      entry.classes,
    ]),
  );

  return (
    <>
      <h3>Groups</h3>
      <div className="pair">
        <section>
          <h4>Homology</h4>
          <GroupsTable rows={theory.homology?.degrees ?? []} theoryId={theoryId} />
        </section>
        <section>
          <h4>Cohomology</h4>
          <GroupsTable
            rows={(theory.cohomology?.degrees ?? []).map((entry) => ({
              degree: entry.degree,
              rank: entry.rank,
              torsion: entry.torsion,
            }))}
            theoryId={theoryId}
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
        <>
          <h3>Cup products</h3>
          {hasMatrix(theory) ? (
            <CupProductMatrix theory={theory} />
          ) : (
            <ProductList theory={theory} classesByDegree={classesByDegree} />
          )}
          <RingGenerators theory={theory} />
        </>
      ) : null}
    </>
  );
}

function RingGenerators({ theory }: { theory: Theory }) {
  const ring = theory.ring;
  if (!ring || ring.algebra_generators.length === 0) return null;
  return (
    <p className="small muted">
      Ring generators:{" "}
      {ring.algebra_generators
        .map((generator) => `${generator.label} (deg ${generator.degree})`)
        .join(", ")}
      {ring.relations.length > 0
        ? ` · relations: ${ring.relations.join(", ")}`
        : ""}
      . The table above is indexed by the whole homogeneous basis, which can
      include classes that are not generators.
    </p>
  );
}

function ProductList({
  theory,
  classesByDegree,
}: {
  theory: Theory;
  classesByDegree: Map<number, string[]>;
}) {
  const products = theory.ring?.products ?? [];
  const count = basisClasses(theory).length;
  return (
    <>
      <p className="small muted">
        This ring has {count} basis classes; the square is capped at {MATRIX_LIMIT}.
        The stored products are listed instead.
      </p>
      {products.length === 0 ? (
        <p className="empty">All products of positive-degree classes are zero.</p>
      ) : (
        <details open>
          <summary>
            Cup-product table{" "}
            <span className="muted small">({products.length} products)</span>
          </summary>
          <div className="details-body">
            <table>
              <thead>
                <tr>
                  <th>product</th>
                  <th>result</th>
                </tr>
              </thead>
              <tbody>
                {products.slice(0, 400).map((product, index) => {
                  const [aDegree, aIndex, bDegree, bIndex, coefficients] = product;
                  const left = classesByDegree.get(aDegree)?.[aIndex - 1] ?? `e${aIndex}`;
                  const right = classesByDegree.get(bDegree)?.[bIndex - 1] ?? `e${bIndex}`;
                  const target = classesByDegree.get(aDegree + bDegree) ?? [];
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
            {products.length > 400 ? (
              <p className="small muted">
                Showing the first 400 of {products.length}.
              </p>
            ) : null}
          </div>
        </details>
      )}
    </>
  );
}

function GroupsTable({
  rows,
  theoryId,
}: {
  rows: { degree: number; rank: number; torsion: string[] }[];
  theoryId: string;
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
        {rows.map((row) => (
          <tr key={row.degree}>
            <td className="num">{row.degree}</td>
            <td className="mono">{groupText(row.rank, row.torsion, theoryId)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
