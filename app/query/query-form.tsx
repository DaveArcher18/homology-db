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
} from "@/lib/conditions";
import { EXAMPLE_QUERIES } from "@/lib/examples";
import { Thumbs } from "../components/thumbs";
import { presentationToHtml } from "@/lib/tex";
import { CharacteristicEditor } from "./characteristic-editor";
import { GroupEditor } from "./group-editor";
import { HomotopyEditor } from "./homotopy-editor";
import { SteenrodEditor } from "./steenrod-editor";
import { TorsionEditor } from "./torsion-editor";

type Result = { id: string; name: string; kind: string };

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; results: Result[] };


function slugFor(id: string, slugs: Record<string, string>): string {
  return slugs[id] ?? id.replace(/[_:.]/g, "-").toLowerCase();
}

export function QueryForm({
  slugs,
  namedGroups,
}: {
  slugs: Record<string, string>;
  namedGroups: { id: string; label: string }[];
}) {
  const [conditions, setConditions] = useState<Condition[]>([]);
  const [state, setState] = useState<State>({ status: "idle" });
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
    void fetch("/api/usage", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "query_run" }),
    }).catch(() => {});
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

  function add(condition: Condition) {
    setConditions((current) => addCondition(current, condition));
    scrollToList();
  }

  function addAll(conditions: Condition[]) {
    setConditions((current) => conditions.reduce(addCondition, current));
    scrollToList();
  }

  function scrollToList() {
    document.getElementById("query-list")?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  }

  function clearAll() {
    setConditions([]);
    setState({ status: "idle" });
    window.history.replaceState(null, "", window.location.pathname);
  }

  const canRun = conditions.length > 0 && state.status !== "loading";

  return (
    <>
      <TorsionEditor onAdd={add} />
      <GroupEditor onAdd={add} />
      <HomotopyEditor namedGroups={namedGroups} onAdd={add} />
      <SteenrodEditor onAdd={add} />
      <CharacteristicEditor onAdd={add} />

      <div className="query-examples">
        <span>Try</span>
        {EXAMPLE_QUERIES.map((example) => (
          <button
            key={example.label}
            type="button"
            onClick={() => addAll(example.conditions)}
          >
            {example.label}
          </button>
        ))}
      </div>

      <section className="query-conditions" id="query-list" aria-label="Conditions">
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
            <button className="button" type="button" onClick={clearAll}>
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
            <p className="empty">Nothing recorded satisfies every condition. <Thumbs slot="query:results" /></p>
          ) : (
            <>
              <h2>
                {state.results.length === 1 ? "1 space" : `${state.results.length} spaces`} <Thumbs slot="query:results" />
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
