"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { presentationToHtml } from "@/lib/tex";

type Result = { id: string; name: string; kind: string };

type State =
  | { status: "idle" }
  | { status: "loading"; request: string }
  | { status: "error"; request: string; message: string }
  | { status: "done"; request: string; results: Result[]; limit: number };

const THEORIES = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"];

/** Must match `parseFilters` in worker/index.ts — no other names are read. */
const FIELDS = [
  "theory", "variant", "degree_min", "degree_max", "min_rank",
  "torsion_multiple_of", "vanishes_above", "has",
  "sq_power", "sq_degree", "limit",
] as const;

function buildParams(form: FormData): URLSearchParams {
  const params = new URLSearchParams();
  for (const field of FIELDS) {
    const value = form.get(field);
    if (typeof value === "string" && value.trim() !== "") {
      params.set(field, value.trim());
    }
  }
  // A source degree with no exponent is not a Steenrod condition; sending it
  // alone would be silently ignored by the API, so drop it at the form.
  if (!params.get("sq_power")) params.delete("sq_degree");
  return params;
}

/**
 * The corpus is the source of truth for slugs; the fallback lowercases the id
 * and replaces `_`, `:` and `.` with `-`. A few ids abbreviate their slug, so
 * the build-time map is preferred wherever it has an entry.
 */
function slugFor(id: string, slugs: Record<string, string>): string {
  return slugs[id] ?? id.replace(/[_:.]/g, "-").toLowerCase();
}

function NumberField({ name, label, min = 0, placeholder }: {
  name: string; label: string; min?: number; placeholder?: string;
}) {
  return (
    <label className="query-field">
      <span>{label}</span>
      <input
        name={name} type="number" inputMode="numeric"
        min={min} step={1} placeholder={placeholder}
      />
    </label>
  );
}

export function QueryForm({ slugs }: { slugs: Record<string, string> }) {
  const [state, setState] = useState<State>({ status: "idle" });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = buildParams(new FormData(event.currentTarget));
    const request = `/api/query?${params.toString()}`;
    const limit = Math.min(Number(params.get("limit")) || 50, 200);

    setState({ status: "loading", request });
    try {
      const response = await fetch(request, { headers: { Accept: "application/json" } });
      const body = await response.text();
      if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`.trim());
      }
      let payload: { results?: Result[] };
      try {
        payload = JSON.parse(body) as { results?: Result[] };
      } catch {
        throw new Error("The endpoint returned a non-JSON response.");
      }
      if (!Array.isArray(payload.results)) {
        throw new Error("The endpoint returned an unexpected payload.");
      }
      setState({ status: "done", request, results: payload.results, limit });
    } catch (error) {
      setState({
        status: "error",
        request,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return (
    <>
      <form
        className="query-form"
        onSubmit={onSubmit}
        onReset={() => setState({ status: "idle" })}
      >
        <fieldset className="query-group">
          <legend>Groups</legend>
          <div className="query-fields">
            <label className="query-field">
              <span>Theory</span>
              <select name="theory" defaultValue="">
                <option value="">Any theory</option>
                {THEORIES.map((theory) => (
                  <option key={theory} value={theory}>{theory}</option>
                ))}
              </select>
            </label>
            <label className="query-field">
              <span>Variant</span>
              <select name="variant" defaultValue="">
                <option value="">Homology or cohomology</option>
                <option value="homology">Homology</option>
                <option value="cohomology">Cohomology</option>
              </select>
            </label>
            <NumberField name="degree_min" label="Degree from" />
            <NumberField name="degree_max" label="Degree to" />
            <NumberField name="min_rank" label="Minimum rank" />
            <NumberField
              name="torsion_multiple_of" label="Torsion divisible by"
              min={2} placeholder="e.g. 2"
            />
            <NumberField name="vanishes_above" label="Vanishes above degree" />
          </div>
          <p className="small muted query-note">
            Every condition in this section describes one group: one theory, one
            variant, one degree. Torsion and the vanishing bound are checked for that
            same group, not merely somewhere in the space.
          </p>
        </fieldset>

        <fieldset className="query-group">
          <legend>Ring and module</legend>
          <div className="query-fields">
            <label className="query-field">
              <span>Structure present</span>
              <select name="has" defaultValue="">
                <option value="">Any structure</option>
                <option value="ring">Has a ring</option>
                <option value="steenrod">Has a Steenrod module</option>
              </select>
            </label>
          </div>
          <p className="small muted query-note">
            Ring and Steenrod-module records are cohomology records for one theory.
            This asks about the space, not about the group above; with a theory chosen
            in the group section, the record must be in that theory.
          </p>
        </fieldset>

        <fieldset className="query-group">
          <legend>Steenrod operations</legend>
          <p className="query-sentence">
            Find spaces where some class <span className="math">x</span> in degree
            <input
              name="sq_degree" type="number" inputMode="numeric" min={0} step={1}
              placeholder="n" aria-label="Degree n of the source class"
            />
            satisfies <span className="math">Sq<sup>k</sup>x ≠ 0</span>, with{" "}
            <span className="math">k =</span>
            <input
              name="sq_power" type="number" inputMode="numeric" min={1} step={1}
              placeholder="k" aria-label="Exponent k in Sq^k"
            />.
          </p>
          <p className="small muted query-note">
            This condition is about the space, not about the group above:{" "}
            <span className="math">Sq</span> is an operation in mod-2 cohomology, so it
            applies whatever theory, variant and degree you chose. A homology variant
            above still matches — it selects the homology group, while{" "}
            <span className="math">Sq<sup>k</sup></span> is checked in the space&apos;s
            cohomology. Leave <span className="math">k</span> blank to ignore this
            condition; leave the degree blank to allow any source degree.
          </p>
        </fieldset>

        <div className="query-actions">
          <button className="button" type="submit">Search</button>
          <button className="query-reset" type="reset">Clear</button>
          <label className="query-limit">
            <span>Limit</span>
            <input
              name="limit" type="number" inputMode="numeric" min={1} max={200} step={1}
              defaultValue="50" aria-label="Maximum number of results"
            />
          </label>
        </div>
      </form>

      <section className="query-results" aria-live="polite">
        {state.status === "idle" ? (
          <p className="empty">
            Choose any combination of conditions and submit. Empty fields are ignored.
          </p>
        ) : null}

        {state.status === "loading" ? (
          <p className="query-status muted" role="status">Searching the database…</p>
        ) : null}

        {state.status === "error" ? (
          <div className="query-error" role="alert">
            <p>
              <strong>The query could not be answered.</strong> This form needs the
              query Worker: <code>/api/query</code> is served by the deployed Worker,
              not by <code>next dev</code>.
            </p>
            <p className="small">
              Request: <code>{state.request}</code>
              <br />
              Detail: {state.message}
              <br />
              In development, run <code>npm run preview</code> so the Worker serves{" "}
              <code>/api/query</code>.
            </p>
          </div>
        ) : null}

        {state.status === "done" ? (
          state.results.length === 0 ? (
            <p className="empty">
              No space matches those filters. Try removing the Steenrod condition, the
              torsion condition, or the degree range.
            </p>
          ) : (
            <>
              <h2>
                {state.results.length === 1 ? "1 space" : `${state.results.length} spaces`}
              </h2>
              {state.results.length >= state.limit ? (
                <p className="small muted">
                  Showing the first {state.limit} matches; there may be more. Raise the
                  limit (the API caps it at 200) or add a condition.
                </p>
              ) : null}
              <table>
                <thead>
                  <tr><th>Space</th><th>Kind</th><th>Id</th></tr>
                </thead>
                <tbody>
                  {state.results.map((result) => (
                    <tr key={result.id}>
                      <td>
                        <Link href={`/spaces/${slugFor(result.id, slugs)}/`}>
                          <span
                            className="math"
                            dangerouslySetInnerHTML={{
                              __html: presentationToHtml(result.name),
                            }}
                          />
                        </Link>
                      </td>
                      <td className="muted">{result.kind}</td>
                      <td className="mono muted">{result.id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )
        ) : null}
      </section>
    </>
  );
}
