"use client";

import { useState } from "react";
import type { Condition, HomotopyState } from "@/lib/conditions";

export function HomotopyEditor({
  groups,
  onAdd,
}: {
  groups: { id: string; label: string }[];
  onAdd: (condition: Condition) => void;
}) {
  const [degree, setDegree] = useState("2");
  const [state, setState] = useState<HomotopyState>("group");
  const [groupId, setGroupId] = useState(groups[0]?.id ?? "");

  const value = Number(degree);
  const valid =
    Number.isInteger(value) &&
    value >= 1 &&
    (state !== "group" || groupId !== "");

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
        {state === "group" ? (
          <label className="query-field">
            <span>Group</span>
            <select
              value={groupId}
              onChange={(event) => setGroupId(event.target.value)}
            >
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
      </div>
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
            Give a degree of at least 1 and a group.
          </span>
        ) : null}
      </div>
    </section>
  );
}
