"use client";

import { useState } from "react";
import { theoryLabel } from "@/lib/labels";
import type { SteenrodRecord, Theory } from "@/lib/corpus";
import { TheorySection } from "./theory-section";
import { SteenrodSection } from "./steenrod-section";

const ORDER = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"];

export function SpaceView({
  theories,
  steenrod,
}: {
  theories: Record<string, Theory>;
  steenrod: Record<string, SteenrodRecord>;
}) {
  const available = ORDER.filter((id) => theories[id]);
  const [selected, setSelected] = useState<string>(
    available.includes("HZ") ? "HZ" : (available[0] ?? "HZ"),
  );
  const theory = theories[selected];
  const prime = selected.startsWith("HF_") ? selected.slice(3) : null;
  const record = prime ? steenrod[prime] : undefined;

  return (
    <>
      <div className="theory-picker">
        <label htmlFor="theory" className="small muted">
          Coefficients
        </label>
        <select
          id="theory"
          value={selected}
          onChange={(event) => setSelected(event.target.value)}
        >
          {available.map((id) => (
            <option key={id} value={id}>
              {theoryLabel(id)}
            </option>
          ))}
        </select>
      </div>

      {theory ? (
        <TheorySection theoryId={selected} theory={theory} />
      ) : (
        <p className="empty">No ordinary cohomology record.</p>
      )}

      {prime && record ? (
        <SteenrodSection prime={prime} record={record} theory={theory} />
      ) : null}
    </>
  );
}
