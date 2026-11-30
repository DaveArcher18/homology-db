"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  addCondition,
  conditionKey,
  conditionText,
  conditionsFromParams,
  paramsFromConditions,
  removeCondition,
  type Condition,
  type Variant,
} from "@/lib/conditions";
import { presentationToHtml } from "@/lib/tex";

type Result = { id: string; name: string; kind: string };

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; results: Result[] };

const EXAMPLES: Condition[] = [
  { kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 2 },
  { kind: "torsion", coefficient: "Z", variant: "cohomology", degree: 2, n: 2 },
  { kind: "torsion", coefficient: "Z", variant: "homology", degree: null, n: 3 },
];

const EXAMPLE_LABELS = ["2-torsion in H₁", "2-torsion in H²", "3-torsion anywhere"];

function slugFor(id: string, slugs: Record<string, string>): string {
  return slugs[id] ?? id.replace(/[_:.]/g, "-").toLowerCase();
}

export function QueryForm({ slugs }: { slugs: Record<string, string> }) {
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [state, setState] = useState<State>({ status: "idle" });

  const [variant, setVariant] = useState<Variant>("cohomology");
  const [degree, setDegree] = useState("");
  const [order, setOrder] = useState("2");

  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { conditions: fromUrl } = conditionsFromParams(
      new URLSearchParams(window.location.search),
    );
    if (fromUrl.length === 0) return;
    setConditions(fromUrl);
    void run(fromUrl);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(list: Condition[]) {
    if (list.length === 0) return;
    const query = paramsFromConditions(list).toString().replace(/%2C/g, ",");
    window.history.replaceState(null, "", `${window.location.pathname}?${query}`);
    setState({ status: "loading" });
    try {
      const response = await fetch(`/api/query?${query}`, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`.trim());
      }
      const body = (await response.json()) as { results?: Result[] };
      if (!Array.isArray(body.results)) {
        throw new Error("The endpoint returned an unexpected payload.");
      }
      setState({ status: "done", results: body.results });
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const parsedOrder = Number(order);
  const orderValid = Number.isInteger(parsedOrder) && parsedOrder >= 2;
  const parsedDegree = degree.trim() === "" ? null : Number(degree);
  const degreeValid =
    parsedDegree === null ||
    (Number.isInteger(parsedDegree) && parsedDegree >= 0);

  function add() {
    if (!orderValid || !degreeValid) return;
    setConditions((current) =>
      addCondition(current, {
        kind: "torsion",
        coefficient: "Z",
        variant,
        degree: parsedDegree,
        n: parsedOrder,
      }),
    );
  }

  function clearAll() {
    setConditions([]);
    setState({ status: "idle" });
    window.history.replaceState(null, "", window.location.pathname);
  }

  const canRun = conditions.length > 0 && state.status !== "loading";

  return (
    <>
      <section className="query-editor" aria-label="Add a condition">
        <h2>Torsion</h2>
        <p className="small muted">
          Torsion is a phenomenon over <span className="math">Z</span>; the
          coefficient is fixed.
        </p>
        <div className="query-fields">
          <label className="query-field">
            <span>Variant</span>
            <select
              value={variant}
              onChange={(event) => setVariant(event.target.value as Variant)}
            >
              <option value="cohomology">cohomology</option>
              <option value="homology">homology</option>
            </select>
          </label>
          <label className="query-field">
            <span>Degree</span>
            <input
              value={degree}
              onChange={(event) => setDegree(event.target.value)}
              inputMode="numeric"
              placeholder="any"
              aria-label="Degree, or blank for any degree"
            />
          </label>
          <label className="query-field">
            <span>Of order divisible by</span>
            <input
              value={order}
              onChange={(event) => setOrder(event.target.value)}
              inputMode="numeric"
              placeholder="2"
              aria-invalid={!orderValid}
              aria-label="n, the order of the element"
            />
          </label>
        </div>
        <div className="query-editor-actions">
          <button
            className="btn-small"
            type="button"
            onClick={add}
            disabled={!orderValid || !degreeValid}
          >
            Add condition
          </button>
          {!orderValid ? (
            <span className="small muted">n must be a whole number, at least 2.</span>
          ) : null}
          {!degreeValid ? (
            <span className="small muted">Degree must be a whole number, or blank.</span>
          ) : null}
        </div>
      </section>

      <div className="query-examples">
        <span>Try</span>
        {EXAMPLES.map((example, index) => (
          <button
            key={EXAMPLE_LABELS[index]}
            type="button"
            onClick={() => setConditions((current) => addCondition(current, example))}
          >
            {EXAMPLE_LABELS[index]}
          </button>
        ))}
      </div>

      <section className="query-conditions" aria-label="Conditions">
        {conditions.length === 0 ? (
          <p className="empty">
            No conditions yet. Add one above, or start from an example.
          </p>
        ) : (
          <>
            <p className="small muted">Every condition must hold.</p>
            <ul>
              {conditions.map((condition) => {
                const key = conditionKey(condition);
                return (
                  <li key={key}>
                    <span>{conditionText(condition)}</span>
                    <button
                      type="button"
                      aria-label={`Remove ${conditionText(condition)}`}
                      onClick={() =>
                        setConditions((current) => removeCondition(current, key))
                      }
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
        <div className="query-run">
          <button
            className="button"
            type="button"
            onClick={() => void run(conditions)}
            disabled={!canRun}
          >
            {state.status === "loading" ? "Searching…" : "Run query"}
          </button>
          {conditions.length > 0 ? (
            <button className="query-reset" type="button" onClick={clearAll}>
              Clear all
            </button>
          ) : null}
        </div>
      </section>

      <section className="query-results" aria-live="polite">
        {state.status === "error" ? (
          <div className="query-error" role="alert">
            <p>
              <strong>The query could not be answered.</strong> This form needs the
              query Worker: <code>/api/query</code> is served by the deployed Worker,
              not by <code>next dev</code>.
            </p>
            <p className="small">Detail: {state.message}</p>
          </div>
        ) : null}

        {state.status === "done" ? (
          state.results.length === 0 ? (
            <p className="empty">No space satisfies every condition.</p>
          ) : (
            <>
              <h2>
                {state.results.length === 1 ? "1 space" : `${state.results.length} spaces`}
              </h2>
              <ul className="query-result-list">
                {state.results.map((result) => (
                  <li key={result.id}>
                    <Link href={`/spaces/${slugFor(result.id, slugs)}/`}>
                      <span
                        className="math"
                        dangerouslySetInnerHTML={{
                          __html: presentationToHtml(result.name),
                        }}
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )
        ) : null}
      </section>
    </>
  );
}
