"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Math, MathHtml } from "../components/math";
import { Thumbs } from "../components/thumbs";
import type { Family, SpaceSummary } from "@/lib/corpus";

export function SpacesIndex({
  spaces,
  families,
}: {
  spaces: SpaceSummary[];
  families: Family[];
}) {
  const [query, setQuery] = useState("");
  const [family, setFamily] = useState<string | null>(null);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return spaces.filter((space) => {
      if (family && space.family !== family) return false;
      if (!needle) return true;
      return (
        space.name.toLowerCase().includes(needle) ||
        space.id.toLowerCase().includes(needle) ||
        space.aliases.some((alias) => alias.toLowerCase().includes(needle))
      );
    });
  }, [spaces, query, family]);

  const active = query.trim().length > 0 || family !== null;

  return (
    <>
      <h3 style={{ marginTop: "1.8rem" }}>Search spaces <Thumbs slot="spaces:search" /></h3>
      <input
        type="search" value={query} onChange={(event) => setQuery(event.target.value)}
        placeholder="Name, id or alias" aria-label="Search spaces"
      />
      <p className="small muted" style={{ marginTop: "0.5rem" }}>
        Search {spaces.length} spaces by name, id or alias.
        {family ? (
          <>
            {" "}
            Filtered to <strong>{families.find((f) => f.id === family)?.label}</strong>.{" "}
            <button
              type="button"
              onClick={() => setFamily(null)}
              style={{
                background: "none", border: "none", padding: 0, cursor: "pointer",
                color: "var(--accent)", font: "inherit",
              }}
            >
              Clear filter
            </button>
          </>
        ) : null}
      </p>

      <h2>Browse groups <Thumbs slot="spaces:browse" /></h2>
      <div className="card-grid">
        {families.map((item) => (
          <button
            key={item.id}
            type="button"
            className="card"
            onClick={() => setFamily(family === item.id ? null : item.id)}
            aria-pressed={family === item.id}
            style={{
              font: "inherit",
              textAlign: "left",
              cursor: "pointer",
              borderColor: family === item.id ? "var(--accent)" : undefined,
              background: family === item.id ? "var(--accent-soft)" : undefined,
            }}
          >
            <span>{item.label}</span>
            <span className="count">{item.count}</span>
          </button>
        ))}
      </div>

      {active ? (
        <>
          <h2>{results.length === 1 ? "1 space" : `${results.length} spaces`} <Thumbs slot="spaces:results" /></h2>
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
    </>
  );
}
