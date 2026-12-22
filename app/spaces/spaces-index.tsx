"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Math, MathHtml } from "../components/math";
import { Thumbs } from "../components/thumbs";
import { filterSpaceSummaries, sortFamilies, sortSpaceSummaries } from "@/lib/discovery";
import type { Family, SpaceSummary } from "@/lib/corpus";

export function SpacesIndex({
  spaces,
  families,
}: {
  spaces: SpaceSummary[];
  families: Family[];
}) {
  const [query, setQuery] = useState("");
  const results = useMemo(
    () => sortSpaceSummaries(filterSpaceSummaries(spaces, query)),
    [spaces, query],
  );
  const sortedFamilies = useMemo(() => sortFamilies(families), [families]);
  const active = query.trim().length > 0;

  return (
    <>
      <h3 style={{ marginTop: "1.8rem" }}>Search spaces <Thumbs slot="spaces:search" label="Spaces search" /></h3>
      <input
        type="search" value={query} onChange={(event) => setQuery(event.target.value)}
        placeholder="Name, id or alias" aria-label="Search spaces"
      />
      <p className="small muted" style={{ marginTop: "0.5rem" }}>
        Search {spaces.length} spaces by name, id or alias.
      </p>

      {active ? (
        <>
          <h2>{results.length === 1 ? "1 space" : `${results.length} spaces`} <Thumbs slot="spaces:results" label="Search results" /></h2>
          {results.length === 0 ? (
            <p className="empty">Nothing matches that search.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Space</th>
                  <th>Browse group</th>
                  <th>Topological type</th>
                  <th className="num">Dimension</th>
                </tr>
              </thead>
              <tbody>
                {results.map((space) => (
                  <tr key={space.slug}>
                    <td>
                      <Link href={`/spaces/${space.slug}/`}>
                        <Math tex={space.name_tex} plain={space.name} />
                      </Link>
                    </td>
                    <td className="muted">{space.family_label ?? "—"}</td>
                    <td className="muted"><MathHtml text={space.topological_type ?? space.kind} /></td>
                    <td className="num">{space.dimension ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      ) : null}

      <h2>Browse groups <Thumbs slot="spaces:browse" label="Browse groups" /></h2>
      <div className="card-grid">
        {sortedFamilies.map((item) => (
          <Link key={item.id} className="card" href={`/spaces/family/${item.id}/`}>
            <span>{item.label}</span>
            <span className="count">{item.count}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
