import Link from "next/link";
import type { Homotopy, HomotopyDegree } from "@/lib/homotopy";
import {
  claimsOf,
  groupOf,
  pi1Text,
  piLabel,
  statusText,
  theoremOf,
} from "@/lib/homotopy";

const THEOREM_STATUSES = new Set([
  "known_by_theorem",
  "vanishing_by_theorem",
  "not_finitely_generated",
]);

function statusCell(entry: HomotopyDegree, statement: string | null) {
  const text = statusText(entry.status);
  if (!statement || !THEOREM_STATUSES.has(entry.status)) return text;
  return <span title={statement}>{text}</span>;
}

type Source = { name: string; min: number; max: number };

function sourceSummary(homotopy: Homotopy): Source | null {
  const found = new Map<string, Source>();
  for (const component of homotopy.components) {
    for (const entry of Object.values(component.degrees)) {
      for (const row of entry.source_rows ?? []) {
        const name = row.name ?? row.space_id;
        const current = found.get(name);
        if (current) {
          current.min = Math.min(current.min, row.degree);
          current.max = Math.max(current.max, row.degree);
        } else {
          found.set(name, { name, min: row.degree, max: row.degree });
        }
      }
    }
  }
  const sources = [...found.values()].sort(
    (a, b) => b.max - b.min - (a.max - a.min),
  );
  return sources[0] ?? null;
}

function range(from: number, to: number | null): string {
  if (to === null) return `for all k ≥ ${from}`;
  if (to === from) return `at k = ${from}`;
  return `for ${from} ≤ k ≤ ${to}`;
}

export function HomotopySection({ homotopy }: { homotopy: Homotopy }) {
  const theorem = theoremOf(homotopy.route);
  const claims = claimsOf(homotopy.route);
  const source = sourceSummary(homotopy);

  return (
    <section id="homotopy">
      <h2>Homotopy groups</h2>

      {homotopy.pi1 ? (
        <p className="small">
          {pi1Text(homotopy.pi1)}{" "}
          <span
            className="muted"
            title={homotopy.pi1.group?.citation ?? undefined}
          >
            {homotopy.pi1.group
              ? "· transcribed from a cited source"
              : "· gate outcome and abelianization only; no π₁ group is stored"}
          </span>
        </p>
      ) : null}

      {claims.length > 0 ? (
        <ul className="small homotopy-claims">
          {claims.map((claim) => (
            <li key={`${claim.label}-${claim.from}-${claim.to ?? "open"}`}>
              {claim.label === "Isomorphic to" ? (
                <>
                  <strong>Carried values</strong> {range(claim.from, claim.to)}{" "}
                  from {source ? source.name : "another record"} by the theorem
                  below.
                </>
              ) : (
                <>
                  <strong>{claim.label}</strong> {range(claim.from, claim.to)} by
                  the theorem below.
                </>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {theorem ? (
        <details className="small theorem-note">
          <summary>
            The theorem:{" "}
            {theorem.citation
              ? theorem.citation.split(",").slice(-1)[0].trim()
              : "statement and source"}
          </summary>
          <p>{theorem.statement}</p>
          {theorem.citation ? (
            <p className="muted">{theorem.citation}</p>
          ) : null}
        </details>
      ) : null}

      {homotopy.components.map((component) => (
        <div key={component.index}>
          {homotopy.components.length > 1 ? (
            <h3>Component {component.index}</h3>
          ) : null}
          <table>
            <thead>
              <tr>
                <th scope="col">Degree</th>
                <th scope="col">Status</th>
                <th scope="col">Group</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(component.degrees)
                .sort((a, b) => Number(a) - Number(b))
                .map((degree) => {
                  const entry = component.degrees[degree];
                  return (
                    <tr key={degree}>
                      <td className="mono">{piLabel(degree)}</td>
                      <td>
                        {statusCell(
                          entry,
                          theorem?.statement ?? null,
                        )}
                      </td>
                      <td className="mono">{groupOf(entry) ?? "—"}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      ))}

      <p className="small muted">
        “Not computed”, “over budget” and “not finitely generated” are never
        zero. A zero is shown only when a row says so.{" "}
        <Link href="/trust/#coverage">What coverage means</Link>.
      </p>
    </section>
  );
}
