"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Math as MathText, MathHtml } from "../../../components/math";
import { FAMILY_FILTER_THRESHOLD, filterSpaceSummaries } from "@/lib/discovery";
import type { SpaceSummary } from "@/lib/corpus";

export function FamilyList({ label, spaces }: { label: string; spaces: SpaceSummary[] }) {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => filterSpaceSummaries(spaces, query), [spaces, query]);
  const active = query.trim().length > 0;
  const showFilter = spaces.length >= FAMILY_FILTER_THRESHOLD;

  return (
    <>
      {showFilter ? (
        <div className="family-filter">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter by name, id or alias"
            aria-label={`Filter ${label} spaces`}
          />
          {active ? (
            <p className="small muted" aria-live="polite">
              Showing {filtered.length} of {spaces.length} {spaces.length === 1 ? "space" : "spaces"}.
            </p>
          ) : null}
        </div>
      ) : null}
      {filtered.length === 0 ? (
        <p className="empty">No spaces match that filter.</p>
      ) : (
        <ul className="family-list">
          {filtered.map((space, index) => (
            <li key={space.slug} style={{ animationDelay: `${Math.min(index * 14, 280)}ms` }}>
              <Link className="family-row" href={`/spaces/${space.slug}/`}>
                <span className="family-name"><MathText tex={space.name_tex} plain={space.name} /></span>
                <span className="family-meta">
                  <MathHtml text={space.topological_type ?? space.kind} />
                  {space.dimension !== null ? ` · dim ${space.dimension}` : ""}
                </span>
                <span className="family-chev" aria-hidden="true">→</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
