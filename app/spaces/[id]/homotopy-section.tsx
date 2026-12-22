import { Math } from "../../components/math";
import { Thumbs } from "../../components/thumbs";
import { groupText, groupToTeX } from "@/lib/format";
import type { Homotopy, HomotopyDegree, TheoremRef } from "@/lib/homotopy";
import {
  homotopyCoverage,
  pi1Text,
  pi1ToTeX,
  piLabel,
} from "@/lib/homotopy";
import type { SpaceEvidence } from "./invariant-provenance";
import { HomotopyProvenance } from "./invariant-provenance";

const KNOWN = new Set([
  "computed",
  "known_by_theorem",
  "vanishing_by_theorem",
  "not_finitely_generated",
]);

function groupCell(entry: HomotopyDegree) {
  if (entry.status === "not_finitely_generated") return "not finitely generated";
  if (!entry.group) return "—";
  const torsion = entry.group.torsion.map(String);
  return (
    <Math
      tex={groupToTeX(entry.group.free_rank, torsion, "HZ")}
      plain={groupText(entry.group.free_rank, torsion, "HZ")}
    />
  );
}

export function HomotopySection({
  homotopy,
  theorems,
  evidence,
}: {
  homotopy: Homotopy;
  theorems: TheoremRef[];
  evidence: SpaceEvidence;
}) {
  const components = homotopy.components.map((component) => ({
    index: component.index,
    degrees: Object.keys(component.degrees)
      .sort((a, b) => Number(a) - Number(b))
      .map((degree) => [degree, component.degrees[degree]] as const)
      .filter(([, entry]) => KNOWN.has(entry.status)),
  }));

  return (
    <section id="homotopy">
      <h2>Homotopy groups <Thumbs slot="space:homotopy" spaceId={evidence.slug} label="Homotopy groups" /></h2>
      <p className="small coverage-line">
        <strong>Coverage:</strong> {homotopyCoverage(homotopy)}
      </p>

      {homotopy.pi1 ? (
        <p className="small">
          <Math tex={pi1ToTeX(homotopy.pi1)} plain={pi1Text(homotopy.pi1)} />
        </p>
      ) : null}

      {components.map((component) =>
        component.degrees.length > 0 ? (
          <div key={component.index}>
            {homotopy.components.length > 1 ? (
              <h3>Component {component.index}</h3>
            ) : null}
            <table>
              <thead>
                <tr>
                  <th scope="col">Degree</th>
                  <th scope="col">Group</th>
                </tr>
              </thead>
              <tbody>
                {component.degrees.map(([degree, entry]) => (
                  <tr key={degree}>
                    <td>{piLabel(degree)}</td>
                    <td>{groupCell(entry)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null,
      )}

      <HomotopyProvenance
        evidence={evidence}
        homotopy={homotopy}
        theorems={theorems}
      />
    </section>
  );
}
