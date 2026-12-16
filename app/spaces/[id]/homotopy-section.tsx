import type { Homotopy, HomotopyDegree } from "@/lib/homotopy";
import { groupOf, pi1Text, piLabel } from "@/lib/homotopy";

function groupCell(entry: HomotopyDegree): string {
  if (entry.status === "not_finitely_generated") return "not finitely generated";
  if (entry.status === "not_computed" || entry.status === "over_budget") {
    return "not computed";
  }
  return groupOf(entry) ?? "—";
}

export function HomotopySection({ homotopy }: { homotopy: Homotopy }) {
  return (
    <section id="homotopy">
      <h2>Homotopy groups</h2>

      {homotopy.pi1 ? <p className="small">{pi1Text(homotopy.pi1)}</p> : null}

      {homotopy.components.map((component) => (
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
              {Object.keys(component.degrees)
                .sort((a, b) => Number(a) - Number(b))
                .map((degree) => {
                  const entry = component.degrees[degree];
                  return (
                    <tr key={degree}>
                      <td className="mono">{piLabel(degree)}</td>
                      <td className="mono">{groupCell(entry)}</td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
