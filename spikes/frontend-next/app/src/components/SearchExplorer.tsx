"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { SpaceSummary } from "../lib/atlas";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Select } from "./ui/input";
import { SearchField } from "./SearchField";

type Props = {
  spaces: SpaceSummary[];
  families: string[];
  coefficients: string[];
  dimensions: number[];
};

type TorsionFilter = "all" | "has" | "free";

export function SearchExplorer({ spaces, families, coefficients, dimensions }: Props) {
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState("all");
  const [dimension, setDimension] = useState("all");
  const [coefficient, setCoefficient] = useState("all");
  const [torsion, setTorsion] = useState<TorsionFilter>("all");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setQuery(params.get("q") ?? "");
    setFamily(params.get("family") ?? "all");
    setDimension(params.get("dimension") ?? "all");
    setCoefficient(params.get("coefficient") ?? "all");
    const rawTorsion = params.get("torsion");
    setTorsion(rawTorsion === "has" || rawTorsion === "free" ? rawTorsion : "all");
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (family !== "all") params.set("family", family);
    if (dimension !== "all") params.set("dimension", dimension);
    if (coefficient !== "all") params.set("coefficient", coefficient);
    if (torsion !== "all") params.set("torsion", torsion);
    const next = params.toString();
    window.history.replaceState(null, "", next ? `?${next}` : window.location.pathname);
  }, [query, family, dimension, coefficient, torsion]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return spaces.filter((space) => {
      if (family !== "all" && space.family !== family) return false;
      if (dimension !== "all" && String(space.dimension) !== dimension) return false;
      if (coefficient !== "all" && !space.coefficients.includes(coefficient)) return false;
      if (torsion === "has" && !space.hasTorsion) return false;
      if (torsion === "free" && space.hasTorsion) return false;
      if (!needle) return true;
      return [space.label, space.summary, space.family, space.tags.join(" ")]
        .join(" ")
        .toLowerCase()
        .includes(needle);
    });
  }, [spaces, query, family, dimension, coefficient, torsion]);

  function reset() {
    setQuery("");
    setFamily("all");
    setDimension("all");
    setCoefficient("all");
    setTorsion("all");
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Search the fixture</CardTitle>
          <p className="text-sm text-slate-600">
            Filters read the projected Space summaries, not rendered labels. Torsion comes from actual group records.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <SearchField value={query} onChange={setQuery} placeholder="Name, summary, or tag" />
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Family
              <Select value={family} onChange={(event) => setFamily(event.currentTarget.value)}>
                <option value="all">All families</option>
                {families.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Dimension
              <Select value={dimension} onChange={(event) => setDimension(event.currentTarget.value)}>
                <option value="all">Any dimension</option>
                {dimensions.map((item) => (
                  <option key={item} value={String(item)}>
                    {item}
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Coefficient system
              <Select value={coefficient} onChange={(event) => setCoefficient(event.currentTarget.value)}>
                <option value="all">Any coefficient</option>
                {coefficients.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1 text-xs font-medium text-slate-600">
              Torsion
              <Select value={torsion} onChange={(event) => setTorsion(event.currentTarget.value as TorsionFilter)}>
                <option value="all">Any</option>
                <option value="has">Has torsion</option>
                <option value="free">Torsion-free only</option>
              </Select>
            </label>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-[var(--color-ink)]">{results.length}</span> of {spaces.length} spaces
            </p>
            <Button variant="outline" size="sm" onClick={reset}>
              Clear filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {results.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-sm font-medium">No spaces match these filters.</p>
            <p className="mt-1 text-sm text-slate-600">
              Try removing the torsion condition or choosing a different coefficient system.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {results.map((space) => (
            <Link key={space.id} href={`/spaces/${space.id}`} className="block focus:outline-none">
              <Card className="h-full transition-colors hover:border-[var(--color-accent)]/50">
                <CardHeader>
                  <div className="flex items-start justify-between gap-3">
                    <CardTitle className="text-base">{space.label}</CardTitle>
                    <Badge tone="muted">{space.family}</Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="line-clamp-2 text-sm text-slate-600">{space.summary}</p>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge>{space.dimension === null ? "dimension ?" : `dim ${space.dimension}`}</Badge>
                    {space.hasTorsion ? (
                      <Badge tone="torsion">{space.torsionOrders.map((order) => `Z/${order}`).join(", ")} torsion</Badge>
                    ) : (
                      <Badge tone="ok">torsion-free</Badge>
                    )}
                    <Badge tone={space.crossCheckState === "multiple_systems" ? "ok" : "warn"}>
                      {space.crossCheckState.replaceAll("_", " ")}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500">
                    Coefficients: {space.coefficients.join(", ")} · max degree {space.maxDegree}
                  </p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
