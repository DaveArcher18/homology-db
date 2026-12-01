"use client";

import { useState } from "react";
import type { Condition } from "@/lib/conditions";

export function CharacteristicEditor({
  onAdd,
}: {
  onAdd: (condition: Condition) => void;
}) {
  const [field, setField] = useState<"w" | "v">("w");
  const [degree, setDegree] = useState("2");
  const [state, setState] = useState<"zero" | "nonzero">("nonzero");

  const value = Number(degree);
  const valid = Number.isInteger(value) && value >= 1;

  return (
    <section className="query-editor" id="characteristic">
      <h2>Characteristic class</h2>
      <p className="small muted">
        Recorded for closed manifolds over F₂. A space with no record is unknown,
        not zero.
      </p>
      <div className="query-fields">
        <label className="query-field">
          <span>Class</span>
          <select
            value={field}
            onChange={(event) => setField(event.target.value as "w" | "v")}
          >
            <option value="w">Stiefel–Whitney wₖ</option>
            <option value="v">Wu vₖ</option>
          </select>
        </label>
        <label className="query-field">
          <span>Degree</span>
          <input
            value={degree}
            onChange={(event) => setDegree(event.target.value)}
            inputMode="numeric"
            placeholder="2"
            aria-invalid={!valid}
            aria-label="Degree of the characteristic class"
          />
        </label>
        <label className="query-field">
          <span>State</span>
          <select
            value={state}
            onChange={(event) =>
              setState(event.target.value as "zero" | "nonzero")
            }
          >
            <option value="nonzero">is not zero</option>
            <option value="zero">is zero</option>
          </select>
        </label>
      </div>
      <div className="query-editor-actions">
        <button
          className="btn-small"
          type="button"
          disabled={!valid}
          onClick={() =>
            onAdd({
              kind: "characteristic",
              field,
              degree: value,
              state,
            })
          }
        >
          Add condition
        </button>
        {!valid ? (
          <span className="small muted">Degree must be at least 1.</span>
        ) : null}
      </div>
    </section>
  );
}
