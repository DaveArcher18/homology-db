"use client";

import { MathHtml } from "../../components/math";
import { presentationToText } from "@/lib/tex";
import type { Theory } from "@/lib/corpus";
import { productSquare } from "@/lib/cup-products";

export function CupProductMatrix({ theory }: { theory: Theory }) {
  const { classes, cells, zeros } = productSquare(theory);

  if (classes.length === 0) {
    return <p className="empty">The ring record has no chosen classes.</p>;
  }

  return (
    <>
      <div className="matrix-wrap">
        <table className="cup-matrix">
          <thead>
            <tr>
              <th className="corner" scope="col" aria-label="row times column">
                ×
              </th>
              {classes.map((entry) => (
                <th
                  key={`${entry.degree}:${entry.index}`}
                  scope="col"
                  className={entry.degree === 0 ? "unit" : undefined}
                >
                  <MathHtml text={entry.label} />
                  <span className="deg">deg {entry.degree}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {classes.map((row, i) => (
              <tr key={`${row.degree}:${row.index}`}>
                <th
                  scope="row"
                  className={row.degree === 0 ? "unit" : undefined}
                >
                  <MathHtml text={row.label} />
                  <span className="deg">deg {row.degree}</span>
                </th>
                {classes.map((column, j) => (
                  <td
                    key={`${column.degree}:${column.index}`}
                    className={row.degree === 0 || column.degree === 0 ? "unit" : undefined}
                    title={`${presentationToText(row.label)} · ${presentationToText(column.label)} = ${presentationToText(cells[i][j])}`}
                  >
                    <MathHtml text={cells[i][j]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="small muted">
        Basis classes, not only the ring generators. {zeros} of{" "}
        {classes.length * classes.length} cells are zero; the record is complete,
        so an omitted product is zero. Graded commutativity relates{" "}
        <span className="math">a·b</span> and <span className="math">b·a</span> by{" "}
        <span className="math">(−1)<sup>|a||b|</sup></span>.
      </p>
    </>
  );
}
