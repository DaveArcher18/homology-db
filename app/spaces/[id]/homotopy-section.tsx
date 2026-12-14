import Link from "next/link";
import type { Homotopy, HomotopyDegree } from "@/lib/homotopy";
import {
  claimsOf,
  groupOf,
  pi1Text,
  statusText,
  theoremOf,
} from "@/lib/homotopy";

function statusCell(entry: HomotopyDegree, theoremKey: string | null) {
  const text = statusText(entry.status);
  const linked =
    theoremKey &&
    (entry.status === "known_by_theorem" ||
      entry.status === "vanishing_by_theorem" ||
      entry.status === "not_finitely_generated");
  return linked ? <Link href={`/theorems/#${theoremKey}`}>{text}</Link> : text;
}

function claimSentence(
  label: string,
  from: number,
  to: number | null,
  key: string | null,
  name: string,
) {
  const range =
    to === null ? `for all k ≥ ${from}` : to === from ? `at k = ${from}` : `for ${from} ≤ k ≤ ${to}`;
  const by = key ? (
    <>
      by <Link href={`/theorems/#${key}`}>{name}</Link>
    </>
  ) : (
    "by the recorded theorem"
  );
  return (
    <>
      <strong>{label === "Isomorphic to" ? "Carried values" : label}</strong>{" "}
      {range} {by}.
    </>
  );
}

export function HomotopySection({ homotopy }: { homotopy: Homotopy }) {
  const theorem = theoremOf(homotopy.route);
  const claims = claimsOf(homotopy.route);

  return (
    <section id="homotopy">
      <h2>Homotopy groups</h2>

      {homotopy.pi1 ? (
        <p className="small">
          {pi1Text(homotopy.pi1)}{" "}
          <span className="muted">
            · gate outcome and abelianization only; no π₁ group is stored
          </span>
        </p>
      ) : null}

      {claims.length > 0 ? (
        <ul className="small homotopy-claims">
          {claims.map((claim) => (
            <li key={`${claim.label}-${claim.from}-${claim.to ?? "open"}`}>
              {claimSentence(
                claim.label,
                claim.from,
                claim.to,
                claim.theorem?.key ?? null,
                claim.theorem?.name ?? "the theorem",
              )}
            </li>
          ))}
        </ul>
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
                      <td className="mono">π{degree}</td>
                      <td>{statusCell(entry, theorem?.key ?? null)}</td>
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
