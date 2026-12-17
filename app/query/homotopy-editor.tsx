"use client";

import { useState } from "react";
import type { Condition, HomotopyState } from "@/lib/conditions";
import { homotopyGroupDisplay } from "@/lib/conditions";
import { piLabel } from "@/lib/homotopy";

export function HomotopyEditor({
  namedGroups,
  onAdd,
}: {
  namedGroups: { id: string; label: string }[];
  onAdd: (condition: Condition) => void;
}) {
  const [degree, setDegree] = useState("2");
  const [state, setState] = useState<HomotopyState>("group");
  const [rank, setRank] = useState("0");
  const [orders, setOrders] = useState("");
  const [named, setNamed] = useState(namedGroups[0]?.id ?? "");

  const value = Number(degree);
  const isPi1 = value === 1;
  const rankValue = Number(rank);
  const ordersList = orders
    .split(/[+,]/)
    .map((piece) => piece.trim())
    .filter(Boolean)
    .map(Number);
  const ordersValid = ordersList.every(
    (order) => Number.isInteger(order) && order >= 2,
  );
  const abelianId = `abelian:${rankValue}:${ordersList.join("+")}`;
  const groupId = isPi1 ? named : abelianId;

  const valid =
    Number.isInteger(value) &&
    value >= 1 &&
    (state !== "group" ||
      (isPi1
        ? named !== ""
        : Number.isInteger(rankValue) && rankValue >= 0 && ordersValid));

  return (
    <section className="query-editor" id="homotopy">
      <h2>Homotopy group</h2>
      <p className="small muted">
        Stored rows only. “Not computed” is not a search, and theorem claims are
        never query predicates.
      </p>
      <div className="query-fields">
        <label className="query-field">
          <span>Degree</span>
          <input
            value={degree}
            onChange={(event) => setDegree(event.target.value)}
            inputMode="numeric"
            placeholder="2"
            aria-invalid={!Number.isInteger(value) || value < 1}
            aria-label="Degree of the homotopy group"
          />
        </label>
        <label className="query-field">
          <span>State</span>
          <select
            value={state}
            onChange={(event) => setState(event.target.value as HomotopyState)}
          >
            <option value="group">is isomorphic to</option>
            <option value="zero">is zero</option>
            <option value="nfg">not finitely generated</option>
          </select>
        </label>
        {state === "group" && isPi1 ? (
          <label className="query-field">
            <span>Group</span>
            <select
              value={named}
              onChange={(event) => setNamed(event.target.value)}
              disabled={namedGroups.length === 0}
            >
              {namedGroups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {state === "group" && !isPi1 ? (
          <>
            <label className="query-field">
              <span>Rank</span>
              <input
                value={rank}
                onChange={(event) => setRank(event.target.value)}
                inputMode="numeric"
                placeholder="0"
                aria-invalid={!Number.isInteger(rankValue) || rankValue < 0}
              />
            </label>
            <label className="query-field">
              <span>Torsion orders</span>
              <input
                value={orders}
                onChange={(event) => setOrders(event.target.value)}
                placeholder="2, 4"
                aria-invalid={!ordersValid}
                aria-label="Torsion orders, separated by commas or plus signs"
              />
            </label>
          </>
        ) : null}
      </div>

      {state === "group" ? (
        <p className="small muted">
          {isPi1
            ? namedGroups.length === 0
              ? "No π₁ groups have been transcribed yet."
              : "Named groups come from the transcribed π₁ layer."
            : `Preview: ${piLabel(value || "?")} ≅ ${homotopyGroupDisplay(abelianId)}`}
        </p>
      ) : null}

      <div className="query-editor-actions">
        <button
          className="btn-small"
          type="button"
          disabled={!valid}
          onClick={() =>
            onAdd({
              kind: "homotopy",
              degree: value,
              state,
              groupId: state === "group" ? groupId : null,
            })
          }
        >
          Add condition
        </button>
        {!valid ? (
          <span className="small muted">
            Give a degree of at least 1, and a group where the state needs one.
          </span>
        ) : null}
      </div>
    </section>
  );
}
