import { QueryBuilder } from "../../components/QueryBuilder";
import { coefficients, querySlots, summaries } from "../../lib/atlas";

export default function QueryPage() {
  const degrees = [...new Set(querySlots.map((slot) => slot.degree))].sort((a, b) => a - b);

  return (
    <>
      <div className="mb-6 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">Query builder</h1>
        <p className="mt-2 text-slate-600">
          Choose a degree, a Coefficient system, and a torsion condition. The query state is visible and lives in the
          URL. An empty result is a coverage result, not a mathematical proof.
        </p>
      </div>

      <QueryBuilder spaces={summaries} slots={querySlots} coefficients={coefficients} degrees={degrees} />
    </>
  );
}
