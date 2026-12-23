"use client";

import { Math, MathHtml } from "../../components/math";
import { Thumbs } from "../../components/thumbs";
import { groupText, groupToTeX, imageText } from "@/lib/format";
import type { Theory } from "@/lib/corpus";
import { basisClasses, hasMatrix, MATRIX_LIMIT } from "@/lib/cup-products";
import { CupProductMatrix } from "./cup-product-matrix";
import type { SpaceEvidence } from "./invariant-provenance";
import { CohomologyProvenance, HomologyProvenance } from "./invariant-provenance";

export function TheorySection({
  theoryId,
  theory,
  evidence,
}: {
  theoryId: string;
  theory: Theory;
  evidence: SpaceEvidence;
}) {
  const classesByDegree = new Map(
    (theory.cohomology?.degrees ?? []).map((entry) => [entry.degree, entry.classes]),
  );

  return (
    <>
      <h3>Homology <Thumbs slot="space:groups" context={theoryId} spaceId={evidence.slug} label={`Homology (${theoryId})`} /></h3>
      <p className="small coverage-line">
        <strong>Coverage:</strong> {evidence.coverage}
      </p>
      <GroupsTable rows={theory.homology?.degrees ?? []} theoryId={theoryId} />
      <HomologyProvenance
        evidence={evidence}
        theoryId={theoryId}
        theory={theory}
      />

      <h3>Cohomology</h3>
      <p className="small coverage-line">
        <strong>Coverage:</strong> {evidence.coverage}
      </p>
      <GroupsTable
        rows={(theory.cohomology?.degrees ?? []).map((entry) => ({
          degree: entry.degree,
          rank: entry.rank,
          torsion: entry.torsion,
        }))}
        theoryId={theoryId}
      />

      <h4>Cohomology ring <Thumbs slot="space:ring" context={theoryId} spaceId={evidence.slug} label={`Cohomology ring (${theoryId})`} /></h4>
      <p>{theory.ring?.presentation ? <MathHtml text={theory.ring.presentation} /> : "Not recorded."}</p>

      {theory.ring ? (
        <>
          <h4>Cup products <Thumbs slot="space:products" context={theoryId} spaceId={evidence.slug} label={`Cup products (${theoryId})`} /></h4>
          {hasMatrix(theory) ? (
            <CupProductMatrix theory={theory} />
          ) : (
            <ProductList theory={theory} classesByDegree={classesByDegree} />
          )}
          <RingGenerators theory={theory} />
        </>
      ) : null}

      <CohomologyProvenance
        evidence={evidence}
        theoryId={theoryId}
        theory={theory}
      />
    </>
  );
}

function RingGenerators({ theory }: { theory: Theory }) {
  const ring = theory.ring;
  if (!ring || ring.algebra_generators.length === 0) return null;
  return (
    <p className="small muted">
      Ring generators:{" "}
      {ring.algebra_generators.map((generator, index) => (
        <span key={generator.label}>
          {index > 0 ? ", " : null}
          <MathHtml text={generator.label} /> (degree {generator.degree})
        </span>
      ))}
      {ring.relations.length > 0 ? (
        <>
          {" "}· Relations:{" "}
          {ring.relations.map((relation, index) => (
            <span key={relation}>
              {index > 0 ? ", " : null}
              <MathHtml text={relation} />
            </span>
          ))}
        </>
      ) : null}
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
                  <th>Product</th>
                  <th>Result</th>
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
                      <td>
                        <MathHtml text={left} /> · <MathHtml text={right} />
                      </td>
                      <td>
                        <MathHtml text={imageText(coefficients, target)} />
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
          <th className="num">Degree</th>
          <th>{theoryId === "HZ" ? "Group" : "Dimension"}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.degree}>
            <td className="num">{row.degree}</td>
            <td>
              <Math
                tex={groupToTeX(row.rank, row.torsion, theoryId)}
                plain={groupText(row.rank, row.torsion, theoryId)}
              />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
