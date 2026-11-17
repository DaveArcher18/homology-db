import { SearchExplorer } from "../../components/SearchExplorer";
import { coefficients, families, summaries } from "../../lib/atlas";

export default function SearchPage() {
  const dimensions = [
    ...new Set(summaries.map((space) => space.dimension).filter((value): value is number => value !== null)),
  ].sort((a, b) => a - b);

  return (
    <>
      <div className="mb-6 max-w-2xl">
        <h1 className="text-3xl font-semibold tracking-tight">Search and filter</h1>
        <p className="mt-2 text-slate-600">
          All filters operate on the projected Space summaries. The torsion badge comes from actual group records, not
          from tags or display text.
        </p>
      </div>

      <SearchExplorer spaces={summaries} families={families} coefficients={coefficients} dimensions={dimensions} />
    </>
  );
}
