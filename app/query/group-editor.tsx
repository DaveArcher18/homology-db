"use client";

import { useState } from "react";
import {
  coefficientLabel,
  groupDisplay,
  isCoefficient,
  type Coefficient,
  type Condition,
  type Variant,
} from "@/lib/conditions";

const COEFFICIENTS: Coefficient[] = ["Z", "Q", "F2", "F3", "F5", "F7", "F11"];

function parseOrders(text: string): number[] | null {
  const pieces = text.split(/[,\s+]+/).filter(Boolean);
  const orders: number[] = [];
  for (const piece of pieces) {
    if (!/^\d+$/.test(piece)) return null;
    const value = Number(piece);
    if (!Number.isInteger(value) || value < 2) return null;
    orders.push(value);
  }
  return orders.sort((a, b) => a - b);
}

export function GroupEditor({ onAdd }: { onAdd: (condition: Condition) => void }) {
  const [coefficient, setCoefficient] = useState<Coefficient>("Z");
  const [variant, setVariant] = useState<Variant>("cohomology");
  const [degree, setDegree] = useState("");
  const [rank, setRank] = useState("0");
  const [orders, setOrders] = useState("");

  const isIntegral = coefficient === "Z";
  const orderList = parseOrders(orders);
  const rankValue = Number(rank);
  const degreeValue = degree.trim() === "" ? null : Number(degree);
  const valid =
    orderList !== null &&
    Number.isInteger(rankValue) &&
    rankValue >= 0 &&
    (degreeValue === null || (Number.isInteger(degreeValue) && degreeValue >= 0)) &&
    (isIntegral || (orderList?.length ?? 0) === 0);

  const preview =
    orderList !== null && Number.isInteger(rankValue) && rankValue >= 0
      ? groupDisplay({
          kind: "group",
          coefficient,
          variant,
          degree: degreeValue,
          rank: rankValue,
          orders: isIntegral ? orderList : [],
        })
      : null;

  return (
    <section className="query-editor" id="group">
      <h2>Group</h2>
      <p className="small muted">
        A group is its rank plus its torsion orders. Over a field the rank is the
        dimension.
      </p>
      <div className="query-fields">
        <label className="query-field">
          <span>Coefficient theory</span>
          <select
            value={coefficient}
            onChange={(event) => {
              if (isCoefficient(event.target.value)) setCoefficient(event.target.value);
            }}
          >
            {COEFFICIENTS.map((value) => (
              <option key={value} value={value}>{coefficientLabel(value)}</option>
            ))}
          </select>
        </label>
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
          <span>Rank</span>
          <input
            value={rank}
            onChange={(event) => setRank(event.target.value)}
            inputMode="numeric"
            placeholder="0"
          />
        </label>
        <label className="query-field">
          <span>Torsion orders</span>
          <input
            value={orders}
            onChange={(event) => setOrders(event.target.value)}
            placeholder="2,4"
            disabled={!isIntegral}
            aria-label="Torsion orders, separated by commas"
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
              kind: "group",
              coefficient,
              variant,
              degree: degreeValue,
              rank: rankValue,
              orders: isIntegral ? (orderList ?? []) : [],
            })
          }
        >
          Add condition
        </button>
        {preview ? (
          <span className="small muted">
            This asks for <span className="math">{preview}</span>.
          </span>
        ) : null}
        {!valid ? (
          <span className="small muted">
            Rank and orders must be whole numbers; orders are at least 2 and exist
            only over ℤ.
          </span>
        ) : null}
      </div>
    </section>
  );
}
