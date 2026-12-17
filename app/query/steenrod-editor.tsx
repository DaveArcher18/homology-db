"use client";

import { useState } from "react";
import type { Condition, Prime } from "@/lib/conditions";

const PRIMES: Prime[] = [2, 3, 5, 7, 11];

export function SteenrodEditor({ onAdd }: { onAdd: (condition: Condition) => void }) {
  const [prime, setPrime] = useState<Prime>(2);
  const [op, setOp] = useState<"Sq" | "P" | "beta">("Sq");
  const [power, setPower] = useState("2");
  const [degree, setDegree] = useState("");

  const isBeta = op === "beta";
  const powerValue = Number(power);
  const degreeValue = degree.trim() === "" ? null : Number(degree);
  const valid =
    (isBeta || (Number.isInteger(powerValue) && powerValue >= 1)) &&
    (degreeValue === null || (Number.isInteger(degreeValue) && degreeValue >= 0));

  function changePrime(value: Prime) {
    setPrime(value);
    if (value === 2) {
      setOp("Sq");
      setPower("2");
    } else if (op === "Sq") {
      setOp("P");
      setPower("1");
    }
  }

  return (
    <section className="query-editor" id="steenrod">
      <h2>Steenrod</h2>
      <p className="small muted">
        Finds spaces with a class whose image under this operation is non-zero.
      </p>
      <div className="query-fields">
        <label className="query-field">
          <span>Prime</span>
          <select
            value={prime}
            onChange={(event) => changePrime(Number(event.target.value) as Prime)}
          >
            {PRIMES.map((value) => (
              <option key={value} value={value}>{value}</option>
            ))}
          </select>
        </label>
        <label className="query-field">
          <span>Operation</span>
          <select
            value={op}
            onChange={(event) => setOp(event.target.value as typeof op)}
          >
            {prime === 2 ? (
              <option value="Sq">Sqⁱ</option>
            ) : (
              <>
                <option value="P">Pⁱ</option>
                <option value="beta">β</option>
              </>
            )}
          </select>
        </label>
        <label className="query-field">
          <span>Exponent i</span>
          <input
            value={isBeta ? "—" : power}
            onChange={(event) => setPower(event.target.value)}
            inputMode="numeric"
            disabled={isBeta}
            aria-label="Exponent i of the operation"
          />
        </label>
        <label className="query-field">
          <span>On a class in degree</span>
          <input
            value={degree}
            onChange={(event) => setDegree(event.target.value)}
            inputMode="numeric"
            placeholder="any"
            aria-label="Degree of the source class, or blank"
          />
        </label>
      </div>
      <div className="query-editor-actions">
        <button
          className="btn-small"
          type="button"
          disabled={!valid}
          onClick={() =>
            onAdd({
              kind: "steenrod",
              prime,
              op,
              power: isBeta ? 0 : powerValue,
              degree: degreeValue,
            })
          }
        >
          Add condition
        </button>
        <span className="small muted">
          {prime === 2
            ? "At p = 2 the operations are Sqⁱ."
            : "At odd p the operations are Pⁱ and β; β raises degree by 1."}
        </span>
      </div>
    </section>
  );
}
