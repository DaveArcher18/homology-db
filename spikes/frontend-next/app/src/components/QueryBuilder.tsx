"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { QuerySlot, SpaceSummary } from "../lib/atlas";
import { Badge } from "./ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Select } from "./ui/input";

type Props = {
  spaces: SpaceSummary[];
  slots: QuerySlot[];
  coefficients: string[];
  degrees: number[];
};

type TorsionCondition = "all" | "has" | "none" | "p2" | "p3" | "p5" | "p7";

const torsionLabels: Record<TorsionCondition, string> = {
  all: "any torsion",
  has: "some torsion",
  none: "torsion-free",
  p2: "2-primary torsion",
  p3: "3-primary torsion",
  p5: "5-primary torsion",
  p7: "7-primary torsion",
};

function matchesTorsion(orders: number[], condition: TorsionCondition) {
  if (condition === "all") return true;
  if (condition === "has") return orders.length > 0;
  if (condition === "none") return orders.length === 0;
  const prime = Number(condition.slice(1));
  return orders.some((order) => order % prime === 0);
}

export function QueryBuilder({ spaces, slots, coefficients, degrees }: Props) {
  const [degree, setDegree] = useState(2);
  const [coefficient, setCoefficient] = useState(coefficients.includes("Z") ? "Z" : (coefficients[0] ?? "Z"));
  const [torsion, setTorsion] = useState<TorsionCondition>("all");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawDegree = Number(params.get("degree"));
    if (Number.isInteger(rawDegree) && degrees.includes(rawDegree)) setDegree(rawDegree);
    const rawCoefficient = params.get("coefficient");
    if (rawCoefficient && coefficients.includes(rawCoefficient)) setCoefficient(rawCoefficient);
    const rawTorsion = params.get("torsion");
    if (rawTorsion && rawTorsion in torsionLabels) setTorsion(rawTorsion as TorsionCondition);
  }, [coefficients, degrees]);

  useEffect(() => {
    const params = new URLSearchParams();
    params.set("degree", String(degree));
    params.set("coefficient", coefficient);
    if (torsion !== "all") params.set("torsion", torsion);
    window.history.replaceState(null, "", `?${params.toString()}`);
  }, [degree, coefficient, torsion]);

  const spaceById = useMemo(() => new Map(spaces.map((space) => [space.id, space])), [spaces]);

  const matches = useMemo(
    () =>
      slots
        .filter(
          (slot) =>
            slot.degree === degree &&
            slot.coefficient === coefficient &&
            matchesTorsion(slot.torsionOrders, torsion),
        )
        .sort((a, b) => a.spaceId.localeCompare(b.spaceId)),
    [slots, degree, coefficient, torsion],
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Build a homology query</CardTitle>
          <p className="text-sm text-slate-600">
            The query selects one Homology slot: degree, coefficient system, and a torsion condition. Unreduced ordinary
            homology only; the fixture also carries reduced rows, which are excluded here.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Degree
              <Select value={String(degree)} onChange={(event) => setDegree(Number(event.currentTarget.value))}>
                {degrees.map((item) => (
                  <option key={item} value={String(item)}>
                    H_{item}
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Coefficient system
              <Select value={coefficient} onChange={(event) => setCoefficient(event.currentTarget.value)}>
                {coefficients.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Torsion condition
              <Select value={torsion} onChange={(event) => setTorsion(event.currentTarget.value as TorsionCondition)}>
                {(Object.keys(torsionLabels) as TorsionCondition[]).map((item) => (
                  <option key={item} value={item}>
                    {torsionLabels[item]}
                  </option>
                ))}
              </Select>
            </label>
          </div>
          <div className="rounded-md border border-[var(--color-rule)] bg-slate-50 px-3 py-2 text-sm">
            <span className="text-slate-500">Query: </span>
            <code className="mono text-[var(--color-ink)]">
              H_{degree}(-; {coefficient}) with {torsionLabels[torsion]}
            </code>
          </div>
          <p className="text-sm text-slate-600">
            <span className="font-semibold text-[var(--color-ink)]">{matches.length}</span> matching spaces
          </p>
        </CardContent>
      </Card>

      {matches.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium">No space in the fixture has that slot.</p>
            <p className="mt-1 text-sm text-slate-600">
              That is a coverage result, not a proof that no such space exists. The full corpus may answer differently.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[var(--color-rule)] bg-white/80">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Space</th>
                <th className="px-4 py-3">Family</th>
                <th className="px-4 py-3">H_{degree}</th>
                <th className="px-4 py-3">Torsion</th>
                <th className="px-4 py-3">Knowledge state</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((slot) => {
                const space = spaceById.get(slot.spaceId);
                return (
                  <tr key={`${slot.spaceId}:${slot.coefficient}:${slot.degree}`} className="border-t border-[var(--color-rule)]">
                    <td className="px-4 py-3">
                      <Link className="font-medium underline-offset-4 hover:underline" href={`/spaces/${slot.spaceId}`}>
                        {space?.label ?? slot.spaceId}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{space?.family ?? "unknown"}</td>
                    <td className="px-4 py-3">
                      <code className="mono">{slot.plain || "—"}</code>
                    </td>
                    <td className="px-4 py-3">
                      {slot.torsionOrders.length === 0 ? (
                        <Badge tone="ok">none recorded</Badge>
                      ) : (
                        <Badge tone="torsion">{slot.torsionOrders.map((order) => `Z/${order}`).join(" + ")}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={slot.knowledgeState === "exact" ? "default" : "warn"}>{slot.knowledgeState}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
