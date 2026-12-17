import Link from "next/link";
import { Math } from "../../components/math";
import type { Space, SteenrodRecord, Theory } from "@/lib/corpus";
import { derivationSentence } from "@/lib/derivation";
import type { Homotopy, HomotopyRoute, TheoremRef } from "@/lib/homotopy";
import { claimsOf, piLabel, statusText, theoremOf } from "@/lib/homotopy";

export type SpaceEvidence = {
  slug: string;
  commit: string;
  facets: string | null;
  catalogueSource: string;
  upstreamLabel: string;
  upstreamMatch: string;
  citations: Space["citations"];
  coverage: string;
};

const REPO = "https://github.com/DaveArcher18/homology-db";

export function recordHref(evidence: SpaceEvidence): string {
  return `${REPO}/blob/main/corpus/cohomology-tables-v1/spaces/${evidence.slug}.json`;
}

export function Provenance({ children }: { children: React.ReactNode }) {
  return (
    <details className="provenance-disclosure invariant-provenance">
      <summary>Provenance</summary>
      <div className="details-body provenance-body">{children}</div>
    </details>
  );
}

function Citations({ citations }: { citations: Space["citations"] }) {
  if (citations.length === 0) return null;
  return (
    <>
      <h3>Citations</h3>
      <ul className="small">
        {citations.map((citation) => (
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
  );
}

function EvidenceFooter({ evidence }: { evidence: SpaceEvidence }) {
  return (
    <>
      <h3>Record and build</h3>
      <ul className="small">
        <li>
          Record: <a href={recordHref(evidence)}>spaces/{evidence.slug}.json</a> ·
          facets <code>{evidence.facets ?? "—"}</code>
        </li>
        <li>
          Catalogue source <code>{evidence.catalogueSource}</code> · upstream
          label <code>{evidence.upstreamLabel}</code> · match{" "}
          <code>{evidence.upstreamMatch}</code>
        </li>
        <li>
          Corpus identity: <Link href="/api/health">/api/health</Link> · verify
          with <code>python3 scripts/verify_v01.py --remote</code>
        </li>
        <li>
          <a href={REPO}>Repository</a> ·{" "}
          <a href={`${REPO}/blob/main/schema/v0.2.sql`}>Schema</a> ·{" "}
          <a href={`${REPO}/tree/main/corpus/cohomology-tables-v1`}>Corpus</a>
        </li>
      </ul>
    </>
  );
}

function computationSummary(
  computation: Theory["computation"] | undefined,
  provenance?: string,
): string {
  const parts: string[] = [];
  if (computation?.engine) parts.push(computation.engine);
  if (computation?.algorithm_id) parts.push(computation.algorithm_id);
  const model = computation?.model_source ?? provenance;
  if (model) parts.push(model);
  if (computation?.version) parts.push(`v${computation.version}`);
  if (computation?.date) parts.push(computation.date);
  return parts.length ? parts.join(" · ") : "computation provenance not recorded";
}

export function HomologyProvenance({
  evidence,
  theoryId,
  theory,
}: {
  evidence: SpaceEvidence;
  theoryId: string;
  theory: Theory;
}) {
  return (
    <Provenance>
      <h3>Trace</h3>
      <ol className="small">
        <li>
          Values: <code>theories.{theoryId}.homology.degrees</code> in{" "}
          <a href={recordHref(evidence)}>the space record</a>.
        </li>
        <li>
          Computation: {computationSummary(theory.computation, theory.provenance)}.
        </li>
        <li>
          Model and hashes: <code>upstream.complex.facets_sha256</code> and
          citations below; record and build links at the end.
        </li>
      </ol>
      <Citations citations={evidence.citations} />
      <EvidenceFooter evidence={evidence} />
    </Provenance>
  );
}

export function CohomologyProvenance({
  evidence,
  theoryId,
  theory,
}: {
  evidence: SpaceEvidence;
  theoryId: string;
  theory: Theory;
}) {
  const derivations = [
    ...new Set(
      (theory.cohomology?.degrees ?? []).map((entry) =>
        derivationSentence(entry.derivation),
      ),
    ),
  ];
  return (
    <Provenance>
      <h3>Trace</h3>
      <ol className="small">
        <li>
          Values: <code>theories.{theoryId}.cohomology.degrees</code>
          {theory.ring ? (
            <>
              {" "}and <code>theories.{theoryId}.ring</code>
            </>
          ) : null}{" "}
          in <a href={recordHref(evidence)}>the space record</a>.
        </li>
        <li>
          Derivation:{" "}
          {derivations.length > 0
            ? derivations.join("; ")
            : "derivation not recorded"}
          .
        </li>
        <li>
          Computation: {computationSummary(theory.computation, theory.provenance)}.
        </li>
        <li>
          Model and hashes: <code>upstream.complex.facets_sha256</code> and
          citations below; record and build links at the end.
        </li>
      </ol>
      <Citations citations={evidence.citations} />
      <EvidenceFooter evidence={evidence} />
    </Provenance>
  );
}

export function SteenrodProvenance({
  evidence,
  prime,
  record,
}: {
  evidence: SpaceEvidence;
  prime: string;
  record: SteenrodRecord;
}) {
  const computation = record.computation;
  const prov = record.provenance;
  const bits: string[] = [];
  if (computation?.engine) bits.push(computation.engine);
  if (computation?.version) bits.push(`v${computation.version}`);
  if (computation?.algorithm_id) bits.push(computation.algorithm_id);
  if (prov.generator) bits.push(`generated by ${prov.generator}`);
  if (prov.julia_version) bits.push(`Julia ${prov.julia_version}`);
  if (prov.git_commit) bits.push(`commit ${prov.git_commit.slice(0, 8)}`);
  if (prov.date) bits.push(prov.date);
  if (prov.git_dirty) bits.push("dirty tree");
  return (
    <Provenance>
      <h3>Trace</h3>
      <ol className="small">
        <li>
          Values: <code>steenrod.{prime}</code> (operations and characteristic
          classes) in <a href={recordHref(evidence)}>the space record</a>.
        </li>
        <li>
          Status: {record.status}
          {record.closed_manifold === null
            ? ""
            : ` · closed manifold: ${record.closed_manifold ? "yes" : "no"}`}
          .
        </li>
        <li>
          Computation: {bits.length > 0 ? bits.join(" · ") : "not recorded"}.
        </li>
        <li>
          Checks: {record.checks.pass} pass · {record.checks.fail} fail ·{" "}
          {record.checks.not_applicable} not applicable.
        </li>
        {record.method_sha256 || record.criterion_sha256 ? (
          <li>
            Hashes:{" "}
            {record.method_sha256 ? (
              <>
                method <code>{record.method_sha256}</code>{" "}
              </>
            ) : null}
            {record.criterion_sha256 ? (
              <>
                criterion <code>{record.criterion_sha256}</code>
              </>
            ) : null}
            .
          </li>
        ) : null}
      </ol>
      <Citations citations={evidence.citations} />
      <EvidenceFooter evidence={evidence} />
    </Provenance>
  );
}

function statusSummary(homotopy: Homotopy): string[] {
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
      if (
        status === null ||
        current !== status ||
        (last !== null && degree !== last + 1)
      ) {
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

function HomotopyClaims({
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
      <h3>Claims and theorem</h3>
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
                <>
                  {claim.label} for {claimRange(claim.from, claim.to)}
                </>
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
          {theorem.corollary ? <p className="muted">{theorem.corollary}</p> : null}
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

function checkSummary(homotopy: Homotopy): string {
  const counts = new Map<string, { pass: number; other: number }>();
  for (const component of homotopy.components) {
    for (const entry of Object.values(component.degrees)) {
      const checks = entry.checks as Record<string, { result?: string }> | undefined;
      if (!checks) continue;
      for (const [name, check] of Object.entries(checks)) {
        const count = counts.get(name) ?? { pass: 0, other: 0 };
        if (check.result === "pass") count.pass += 1;
        else count.other += 1;
        counts.set(name, count);
      }
    }
  }
  if (counts.size === 0) return "no machine checks recorded";
  return [...counts.entries()]
    .map(([name, count]) =>
      count.other === 0
        ? `${name} (${count.pass} pass)`
        : `${name} (${count.pass} pass, ${count.other} other)`,
    )
    .join(" · ");
}

export function HomotopyProvenance({
  evidence,
  homotopy,
  theorems,
}: {
  evidence: SpaceEvidence;
  homotopy: Homotopy;
  theorems: TheoremRef[];
}) {
  const pi1 = homotopy.pi1;
  const prov = homotopy.provenance;
  const teocalli = prov?.teocalli;
  const methods = new Set<string>();
  for (const component of homotopy.components) {
    for (const entry of Object.values(component.degrees)) {
      if (entry.method) methods.add(String(entry.method));
    }
  }
  const method = [...methods][0];
  const computationBits: string[] = [];
  if (teocalli) {
    const parts: string[] = ["Teocalli.jl Whitehead tower"];
    if (teocalli.commit) parts.push(`commit ${teocalli.commit.slice(0, 8)}`);
    if (teocalli.julia) parts.push(`Julia ${teocalli.julia}`);
    computationBits.push(parts.join(" · "));
  }
  if (prov?.generator) computationBits.push(`generated by ${prov.generator}`);
  if (prov?.runs?.[0]?.started) computationBits.push(`run ${prov.runs[0].started}`);
  const algorithmHref = `https://github.com/wgabrielong/cohomology-tables/blob/${evidence.commit}/docs/HOMOTOPY.md#teocallijl`;
  return (
    <Provenance>
      <h3>Trace</h3>
      <ol className="small">
        <li>
          Record: <a href={recordHref(evidence)}>spaces/{evidence.slug}.json</a>{" "}
          → <code>homotopy</code>.
        </li>
        <li>Status by degree: {statusSummary(homotopy).join(" ")}</li>
        <li>
          Computation:{" "}
          {computationBits.length > 0
            ? computationBits.join(" · ")
            : "not recorded"}
          {method ? ` · method: ${method}` : ""} ·{" "}
          <a href={algorithmHref}>Whitehead tower algorithm notes ↗</a>
        </li>
        <li>Machine checks: {checkSummary(homotopy)}.</li>
      </ol>
      {pi1 ? (
        <p className="small">
          {pi1.group?.citation ? (
            <>
              π₁: transcribed from {pi1.group.citation}
              {pi1.group.locator ? `, ${pi1.group.locator}` : ""}.
            </>
          ) : pi1.outcome === "trivial" ? (
            "π₁ = 1 is recorded by the gate certificate."
          ) : pi1.outcome === "nontrivial" ? (
            "π₁ is nontrivial by the gate certificate; only its abelianization is recorded, not the exact group."
          ) : null}
        </p>
      ) : null}
      <HomotopyClaims
        route={homotopy.route}
        theorems={theorems}
        sources={sourceNames(homotopy)}
      />
      <Citations citations={evidence.citations} />
      <EvidenceFooter evidence={evidence} />
    </Provenance>
  );
}
