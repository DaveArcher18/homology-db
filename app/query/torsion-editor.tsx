"use client";

import { useState } from "react";
import type { Condition, Variant } from "@/lib/conditions";

export function TorsionEditor({ onAdd }: { onAdd: (condition: Condition) => void }) {
  const [variant, setVariant] = useState<Variant>("cohomology");
  const [degree, setDegree] = useState("");
  const [order, setOrder] = useState("2");

  const n = Number(order);
  const nValid = Number.isInteger(n) && n >= 2;
  const degreeValue = degree.trim() === "" ? null : Number(degree);
  const degreeValid =
    degreeValue === null || (Number.isInteger(degreeValue) && degreeValue >= 0);

  return (
    <section className="query-editor" id="torsion">
      <h2>Torsion</h2>
      <p className="small muted">
        Over <span className="math">Z</span> only: over a field every group is a
        vector space.
      </p>
      <div className="query-fields">
        <label className="query-field">
          <span>Variant</span>
          <select
            value={variant}
            onChange={(event) => setVariant(event.target.value as Variant)}
          >
            <option value="cohomology">cohomology</option>
            <option value="homology">homology</option>
          </select>
        </label>
        <label className="query-field">
          <span>Degree</span>
          <input
            value={degree}
            onChange={(event) => setDegree(event.target.value)}
            inputMode="numeric"
            placeholder="any"
            aria-label="Degree, or blank for any degree"
          />
        </label>
        <label className="query-field">
          <span>Has an element of order</span>
          <input
            value={order}
            onChange={(event) => setOrder(event.target.value)}
            inputMode="numeric"
            placeholder="2"
            aria-invalid={!nValid}
            aria-label="n, the order of the element"
          />
        </label>
      </div>
      <div className="query-editor-actions">
        <button
          className="btn-small"
          type="button"
          disabled={!nValid || !degreeValid}
          onClick={() =>
            onAdd({
              kind: "torsion",
              coefficient: "Z",
              variant,
              degree: degreeValue,
              n,
            })
          }
        >
          Add condition
        </button>
        {!nValid ? <span className="small muted">Order must be at least 2.</span> : null}
        {!degreeValid ? (
          <span className="small muted">Degree must be a whole number, or blank.</span>
        ) : null}
      </div>
    </section>
  );
}
