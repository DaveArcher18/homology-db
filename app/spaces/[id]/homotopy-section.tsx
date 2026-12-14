import Link from "next/link";
import { Math } from "../../components/math";
import type { Homotopy, HomotopyDegree, TheoremRef } from "@/lib/homotopy";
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

function statusCell(entry: HomotopyDegree, theorem: TheoremRef | null) {
  const text = statusText(entry.status);
  if (!theorem || !THEOREM_STATUSES.has(entry.status)) return text;
  return (
    <Link href={`/theorems/#${theorem.id}`} title={`${text}: ${theorem.name}`}>
      {text}
    </Link>
  );
}

type Source = { name: string; name_tex?: string | null };

function sourceNames(homotopy: Homotopy): Source[] {
  const sources: Source[] = [];
  const seen = new Set<string>();
  for (const component of homotopy.components) {
    for (const entry of Object.values(component.degrees)) {
      for (const row of entry.source_rows ?? []) {
        const source = { name: row.name ?? row.space_id, name_tex: row.name_tex };
        if (seen.has(source.name)) continue;
        seen.add(source.name);
        sources.push(source);
      }
    }
  }
  return sources;
}

function degrees(from: number, to: number | null): string {
  if (to === null) return `All degrees k ≥ ${from}`;
  if (to === from) return `Degree ${from}`;
  return `Degrees ${from}–${to}`;
}

function inRange(from: number, to: number | null): string {
  if (to === null) return `for all k ≥ ${from}`;
  if (to === from) return `at k = ${from}`;
  return `for ${from} ≤ k ≤ ${to}`;
}

export function HomotopySection({
  homotopy,
  theorems,
}: {
  homotopy: Homotopy;
  theorems: TheoremRef[];
}) {
  const theorem = theoremOf(homotopy.route, theorems);
  const claims = claimsOf(homotopy.route, theorem);
  const sources = sourceNames(homotopy);
  const alsoUsed = (homotopy.route.supporting_theorem_ids ?? [])
    .map((id) => theorems.find((entry) => entry.id === id))
    .filter((entry): entry is TheoremRef => Boolean(entry));

  return (
    <section id="homotopy">
      <h2>Homotopy groups</h2>
      <p className="small muted">
        Gabriel Ong&rsquo;s homotopy record for this space, one row per degree.
        A theorem may cover a range below; rows appear only where the record
        stores a value, and a gap is never read as a zero.
      </p>

      {homotopy.pi1 ? (
        <p className="small">
          {pi1Text(homotopy.pi1)}{" "}
          <span
            className="muted"
            title={homotopy.pi1.group?.citation ?? undefined}
          >
            {homotopy.pi1.group
              ? "· π₁ transcribed from a cited source"
              : homotopy.pi1.outcome === "trivial"
                ? "· from the gate certificate"
                : "· gate abelianization only; no exact group stored"}
          </span>
        </p>
      ) : null}

      {claims.length > 0 ? (
        <ul className="small homotopy-claims">
          {claims.map((claim) => (
            <li key={`${claim.label}-${claim.from}-${claim.to ?? "open"}`}>
              {claim.label === "Zero" ? (
                <>
                  <strong>Zero</strong> {inRange(claim.from, claim.to)}{" "}
                  {claim.theorem ? (
                    <>
                      by the{" "}
                      <Link href={`/theorems/#${claim.theorem.id}`}>
                        {claim.theorem.name}
                      </Link>{" "}
                      theorem.
                    </>
                  ) : (
                    "by theorem."
                  )}
                </>
              ) : claim.label === "Not finitely generated" ? (
                <>
                  <strong>Not finitely generated</strong>{" "}
                  {inRange(claim.from, claim.to)}
                  {claim.theorem ? (
                    <>
                      {" "}by the{" "}
                      <Link href={`/theorems/#${claim.theorem.id}`}>
                        {claim.theorem.name}
                      </Link>{" "}
                      theorem.
                    </>
                  ) : (
                    " by theorem."
                  )}
                </>
              ) : (
                claim.theorem ? (
                  <>
                    <strong>{degrees(claim.from, claim.to)}</strong> are covered by
                    the{" "}
                    <Link href={`/theorems/#${claim.theorem.id}`}>
                      {claim.theorem.name}
                    </Link>{" "}
                    theorem, carrying values from{" "}
                    {sources.length > 0 ? (
                      sources.map((source, index) => (
                        <span key={source.name}>
                          {index > 0 ? " and " : null}
                          {source.name.startsWith("Sphere ")
                            ? "Sphere "
                            : source.name.startsWith("Product ")
                              ? "Product "
                              : null}
                          <Math
                            tex={source.name_tex}
                            plain={source.name.replace(/^(?:Sphere|Product)\s+/, "")}
                          />
                        </span>
                      ))
                    ) : (
                      "the universal cover"
                    )}
                    .
                  </>
                ) : (
                  <>
                    <strong>{degrees(claim.from, claim.to)}</strong> are covered by
                    a cited theorem.
                  </>
                )
              )}
            </li>
          ))}
        </ul>
      ) : null}

      {theorem ? (
        <details className="small theorem-note">
          <summary>
            The theorem:{" "}
            <Link href={`/theorems/#${theorem.id}`}>{theorem.name}</Link>
          </summary>
          <p>{theorem.statement}</p>
          {theorem.corollary ? (
            <p className="muted">{theorem.corollary}</p>
          ) : null}
          <p className="muted">
            {theorem.citation}
            {theorem.locator ? `, ${theorem.locator}` : ""}
            {theorem.checked_by_us
              ? " · checked by this atlas"
              : " · cited from the producer, not independently checked"}
          </p>
          {alsoUsed.length > 0 ? (
            <p className="muted">
              Also uses{" "}
              {alsoUsed.map((entry, index) => (
                <span key={entry.id}>
                  {index > 0 ? " and " : null}
                  <Link href={`/theorems/#${entry.id}`}>{entry.name}</Link>
                </span>
              ))}
              .
            </p>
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
                      <td>{statusCell(entry, theorem)}</td>
                      <td className="mono">{groupOf(entry) ?? "—"}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      ))}

      <p className="small muted">
        &ldquo;Not computed&rdquo;, &ldquo;over budget&rdquo; and &ldquo;not
        finitely generated&rdquo; are distinct states, not zero. A zero is shown
        only where a row records one.{" "}
        <Link href="/trust/#coverage">What coverage means</Link>.
      </p>
    </section>
  );
}
