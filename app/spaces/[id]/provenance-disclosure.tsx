import Link from "next/link";
import { Math } from "../../components/math";
import type { Space } from "@/lib/corpus";
import { manifest } from "@/lib/corpus";
import type { Origin } from "@/lib/derivation";
import { NO_REVIEW, coverageLabel } from "@/lib/derivation";
import type { HomotopyRoute, TheoremRef } from "@/lib/homotopy";
import { claimsOf, piLabel, statusText, theoremOf } from "@/lib/homotopy";

const SUBSCRIPT = ["₀", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

function primeLabel(prime: string): string {
  return `F${prime.replace(/\d/g, (digit) => SUBSCRIPT[Number(digit)] ?? digit)}`;
}

function statusSummary(homotopy: NonNullable<Space["homotopy"]>): string[] {
  return homotopy.components.map((component) => {
    const degrees = Object.keys(component.degrees)
      .map(Number)
      .sort((a, b) => a - b);
    const parts: string[] = [];
    let start: number | null = null;
    let last: number | null = null;
    let status: string | null = null;
    const flush = () => {
      if (start === null || last === null || status === null) return;
      const range =
        start === last ? piLabel(start) : `${piLabel(start)}–${piLabel(last)}`;
      parts.push(`${range} ${statusText(status)}`);
    };
    for (const degree of degrees) {
      const current = component.degrees[String(degree)]?.status ?? "";
      if (status === null || current !== status || (last !== null && degree !== last + 1)) {
        flush();
        start = degree;
        status = current;
      }
      last = degree;
    }
    flush();
    const prefix =
      homotopy.components.length > 1 ? `Component ${component.index}: ` : "";
    return `${prefix}${parts.join("; ")}.`;
  });
}

function claimRange(from: number, to: number | null): string {
  if (to === null) return `all k ≥ ${from}`;
  if (to === from) return `k = ${from}`;
  return `${from} ≤ k ≤ ${to}`;
}

type Source = { name: string; name_tex?: string | null };

function sourceNames(homotopy: NonNullable<Space["homotopy"]>): Source[] {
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

function Claims({
  route,
  theorems,
  sources,
}: {
  route: HomotopyRoute;
  theorems: TheoremRef[];
  sources: Source[];
}) {
  const theorem = theoremOf(route, theorems);
  const claims = claimsOf(route, theorem);
  const supporting = (route.supporting_theorem_ids ?? [])
    .map((id) => theorems.find((entry) => entry.id === id))
    .filter((entry): entry is TheoremRef => Boolean(entry));

  if (claims.length === 0 && !theorem && supporting.length === 0) return null;

  return (
    <>
      <h3>Homotopy claims</h3>
      {claims.length > 0 ? (
        <ul className="small">
          {claims.map((claim) => (
            <li key={`${claim.label}-${claim.from}-${claim.to ?? "open"}`}>
              {claim.label === "Isomorphic to" ? (
                <>
                  Carried values for {claimRange(claim.from, claim.to)} from{" "}
                  {sources.length > 0
                    ? sources.map((source, index) => (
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
                    : "the universal cover"}
                </>
              ) : (
                <>{claim.label} for {claimRange(claim.from, claim.to)}</>
              )}
              {claim.theorem ? (
                <>
                  {" "}by{" "}
                  <Link href={`/theorems/#${claim.theorem.id}`}>
                    {claim.theorem.name}
                  </Link>
                </>
              ) : null}
              .
            </li>
          ))}
        </ul>
      ) : null}
      {theorem ? (
        <div className="small">
          <p>
            <strong>
              <Link href={`/theorems/#${theorem.id}`}>{theorem.name}</Link>.
            </strong>{" "}
            {theorem.statement}
          </p>
          {theorem.corollary ? (
            <p className="muted">{theorem.corollary}</p>
          ) : null}
          <p className="muted">
            {theorem.citation}
            {theorem.locator ? `, ${theorem.locator}` : ""} ·{" "}
            {theorem.checked_by_us
              ? "checked by this atlas"
              : "cited from the producer, not independently checked"}
          </p>
        </div>
      ) : null}
      {supporting.length > 0 ? (
        <p className="small muted">
          Also uses{" "}
          {supporting.map((entry, index) => (
            <span key={entry.id}>
              {index > 0 ? " and " : null}
              <Link href={`/theorems/#${entry.id}`}>{entry.name}</Link>
            </span>
          ))}
          .
        </p>
      ) : null}
    </>
  );
}

function SteenrodProvenance({ space }: { space: Space }) {
  const records = Object.entries(space.steenrod).sort(
    (a, b) => Number(a[0]) - Number(b[0]),
  );
  if (records.length === 0) return null;
  return (
    <>
      <h3>Computation provenance</h3>
      <ul className="small">
        {records.map(([prime, record]) => {
          const p = record.provenance;
          const parts: string[] = [];
          if (p.generator) parts.push(`generated by ${p.generator}`);
          else parts.push(`FpKernel ${p.fpkernel_version ?? "—"}`);
          if (p.julia_version) parts.push(`Julia ${p.julia_version}`);
          if (p.git_commit) parts.push(`commit ${p.git_commit.slice(0, 8)}`);
          if (p.date) parts.push(p.date);
          if (p.git_dirty) parts.push("dirty tree");
          if (record.checks.fail > 0) parts.push(`${record.checks.fail} checks failed`);
          return (
            <li key={prime}>
              <span className="math">{primeLabel(prime)}</span> Steenrod:{" "}
              {parts.join(" · ")}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function ProvenanceDisclosure({
  space,
  origin,
  theorems,
}: {
  space: Space;
  origin: Origin;
  theorems: TheoremRef[];
}) {
  const homotopy = space.homotopy;
  const pi1 = homotopy?.pi1;
  const commit = manifest().source.commit.slice(0, 12);
  const facets = space.upstream.complex?.facets_sha256;

  return (
    <details className="provenance-disclosure">
      <summary>Provenance &amp; checks</summary>
      <div className="details-body provenance-body">
        <h3>Review</h3>
        <p className="small">
          {NO_REVIEW}. <Link href="/trust/#review">What review means</Link> ·{" "}
          <Link href="/trust/#check">How to check the data</Link> ·{" "}
          <Link href="/trust/">Trust</Link>
        </p>

        <h3>Origin and coverage</h3>
        <p className="small">
          <strong>{origin.label}</strong>
          {origin.kind === "computed"
            ? " by "
            : origin.kind === "catalogue"
              ? ": "
              : " "}
          {origin.detail} Coverage: {coverageLabel(space)} · upstream commit{" "}
          <code>{commit}</code>
        </p>

        {homotopy ? (
          <>
            <h3>Homotopy</h3>
            {pi1?.group ? (
              <p className="small">
                π₁ is transcribed from {pi1.group.citation}
                {pi1.group.locator ? `, ${pi1.group.locator}` : ""}.
              </p>
            ) : pi1?.outcome === "trivial" ? (
              <p className="small">π₁ = 1 is recorded by the gate certificate.</p>
            ) : pi1?.outcome === "nontrivial" ? (
              <p className="small">
                π₁ is nontrivial by the gate certificate; only its abelianization
                is recorded, not the exact group.
              </p>
            ) : null}
            <p className="small">
              Status by degree: {statusSummary(homotopy).join(" ")}
            </p>
            <Claims
              route={homotopy.route}
              theorems={theorems}
              sources={sourceNames(homotopy)}
            />
          </>
        ) : null}

        <SteenrodProvenance space={space} />

        {space.citations.length > 0 ? (
          <>
            <h3>Sources</h3>
            <ul className="small">
              {space.citations.map((citation) => (
                <li key={citation.id + (citation.locator ?? "")}>
                  {citation.url ? (
                    <a href={citation.url}>{citation.title}</a>
                  ) : (
                    citation.title
                  )}
                  {citation.year ? ` (${citation.year})` : ""} —{" "}
                  {citation.locator ?? citation.role}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <h3>Raw record and checks</h3>
        <ul className="small">
          <li>
            Facets <code>{facets ?? "—"}</code>
          </li>
          <li>
            Catalogue source <code>{space.catalogue_source}</code> · upstream
            label <code>{space.upstream.label}</code> · match{" "}
            <code>{space.upstream.match}</code>
          </li>
          <li>
            Corpus identity: <Link href="/api/health">/api/health</Link> · verify
            with <code>python3 scripts/verify_v01.py --remote</code>
          </li>
          <li>
            <a href="https://github.com/DaveArcher18/homology-db">Repository</a>{" "}
            ·{" "}
            <a href="https://github.com/DaveArcher18/homology-db/blob/main/schema/v0.2.sql">
              Schema
            </a>{" "}
            ·{" "}
            <a href="https://github.com/DaveArcher18/homology-db/tree/main/corpus/cohomology-tables-v1">
              Corpus
            </a>
          </li>
        </ul>
      </div>
    </details>
  );
}
