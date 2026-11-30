"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { theoryLabel } from "@/lib/labels";
import { presentationToHtml } from "@/lib/tex";

type Result = { id: string; name: string; kind: string };

type State =
  | { status: "idle" }
  | { status: "loading"; request: string }
  | { status: "error"; request: string; message: string }
  | { status: "done"; results: Result[]; limit: number; summary: string };

const THEORIES = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"];

/** Must match `parseFilters` in worker/index.ts — no other names are read. */
const FIELDS = [
  "theory", "variant", "degree_min", "degree_max", "min_rank",
  "torsion_multiple_of", "vanishes_above", "has",
  "sq_power", "sq_degree", "limit",
] as const;

type Preset = { label: string; values: Record<string, string> };

const PRESETS: Preset[] = [
  {
    label: "2-torsion in degree 1",
    values: {
      theory: "HZ", variant: "homology",
      degree_min: "1", degree_max: "1", torsion_multiple_of: "2",
    },
  },
  { label: "Sq² on a degree-2 class", values: { sq_power: "2", sq_degree: "2" } },
  { label: "Has a Steenrod module", values: { has: "steenrod" } },
  { label: "Has a cup-product ring", values: { has: "ring" } },
];

const SUPERS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];

function superscript(value: string): string {
  return value.replace(/\d/g, (digit) => SUPERS[Number(digit)] ?? digit);
}

function buildParams(form: FormData): URLSearchParams {
  const params = new URLSearchParams();
  for (const field of FIELDS) {
    const value = form.get(field);
    if (typeof value === "string" && value.trim() !== "") {
      params.set(field, value.trim());
    }
  }
  // A source degree with no exponent is not a Steenrod condition.
  if (!params.get("sq_power")) params.delete("sq_degree");
  return params;
}

/** One sentence for the answer header, built from the request that produced it. */
function describe(params: URLSearchParams): string {
  const parts: string[] = [];
  const theory = params.get("theory");
  if (theory) parts.push(theoryLabel(theory));
  const variant = params.get("variant");
  if (variant) parts.push(variant);

  const min = params.get("degree_min");
  const max = params.get("degree_max");
  if (min && max) parts.push(min === max ? `degree ${min}` : `degrees ${min}–${max}`);
  else if (min) parts.push(`degree ${min} and above`);
  else if (max) parts.push(`degree ${max} and below`);

  const rank = params.get("min_rank");
  if (rank) parts.push(`rank at least ${rank}`);
  const torsion = params.get("torsion_multiple_of");
  if (torsion) parts.push(`torsion divisible by ${torsion}`);
  const vanishes = params.get("vanishes_above");
  if (vanishes) parts.push(`vanishing above ${vanishes}`);

  const has = params.get("has");
  if (has === "ring") parts.push("with a cup-product ring");
  if (has === "steenrod") parts.push("with a Steenrod module");

  const power = params.get("sq_power");
  if (power) {
    const degree = params.get("sq_degree");
    parts.push(
      `Sq${superscript(power)} ≠ 0${degree ? ` on degree ${degree}` : " somewhere"}`,
    );
  }
  return parts.length ? parts.join(" · ") : "any space";
}

/**
 * The corpus is the source of truth for slugs; the fallback lowercases the id
 * and replaces `_`, `:` and `.` with `-`. A few ids abbreviate their slug, so
 * the build-time map is preferred wherever it has an entry.
 */
function slugFor(id: string, slugs: Record<string, string>): string {
  return slugs[id] ?? id.replace(/[_:.]/g, "-").toLowerCase();
}

function NumberField({
  name, label, min = 0, max, placeholder,
}: {
  name: string; label: string; min?: number; max?: number; placeholder?: string;
}) {
  return (
    <label className="query-field">
      <span>{label}</span>
      <input
        name={name} type="number" inputMode="numeric"
        min={min} max={max} step={1} placeholder={placeholder}
      />
    </label>
  );
}

export function QueryForm({ slugs }: { slugs: Record<string, string> }) {
  const [state, setState] = useState<State>({ status: "idle" });
  const formRef = useRef<HTMLFormElement>(null);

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
      setState({
        status: "done",
        results: payload.results,
        limit,
        summary: describe(params),
      });
    } catch (error) {
      setState({
        status: "error",
        request,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  function runPreset(preset: Preset) {
    const form = formRef.current;
    if (!form) return;
    form.reset();
    for (const [name, value] of Object.entries(preset.values)) {
      const field = form.elements.namedItem(name);
      if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) {
        field.value = value;
      }
    }
    form.requestSubmit();
  }

  return (
    <>
      <div className="query-presets">
        <span>Try</span>
        {PRESETS.map((preset) => (
          <button key={preset.label} type="button" onClick={() => runPreset(preset)}>
            {preset.label}
          </button>
        ))}
      </div>

      <form
        ref={formRef}
        className="query-form"
        onSubmit={onSubmit}
        onReset={() => setState({ status: "idle" })}
      >
        <div className="query-fields">
          <label className="query-field">
            <span>Theory</span>
            <select name="theory" defaultValue="">
              <option value="">Any theory</option>
              {THEORIES.map((theory) => (
                <option key={theory} value={theory}>
                  {theory === "HZ" ? "Z" : theory === "HQ" ? "Q" : `F${theory.slice(3)}`}
                </option>
              ))}
            </select>
          </label>
          <label className="query-field">
            <span>Variant</span>
            <select name="variant" defaultValue="">
              <option value="">Both</option>
              <option value="homology">Homology</option>
              <option value="cohomology">Cohomology</option>
            </select>
          </label>
          <NumberField name="degree_min" label="Degree from" />
          <NumberField name="degree_max" label="Degree to" />
          <NumberField
            name="torsion_multiple_of" label="Torsion divisible by"
            min={2} placeholder="2"
          />
        </div>

        <details className="query-more">
          <summary>More filters</summary>
          <div className="query-fields">
            <NumberField name="min_rank" label="Minimum rank" />
            <NumberField name="vanishes_above" label="Vanishes above degree" />
            <label className="query-field">
              <span>Structure</span>
              <select name="has" defaultValue="">
                <option value="">Any structure</option>
                <option value="ring">Has a ring</option>
                <option value="steenrod">Has a Steenrod module</option>
              </select>
            </label>
            <NumberField name="limit" label="Limit" min={1} max={200} placeholder="50" />
          </div>
        </details>

        <p className="query-sentence">
          <span>Steenrod</span>
          some class <span className="math">x</span> in degree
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

        <div className="query-actions">
          <button className="button" type="submit" disabled={state.status === "loading"}>
            {state.status === "loading" ? "Searching…" : "Search"}
          </button>
          <button className="query-reset" type="reset">Clear</button>
        </div>
      </form>

      <p className="small muted query-legend">
        Group conditions apply to one group. The Steenrod condition applies to the
        space, and is always checked in mod-2 cohomology.
      </p>

      <section className="query-results" aria-live="polite">
        {state.status === "idle" ? (
          <p className="empty">Choose a condition, or start from an example.</p>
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
              No space matches <strong>{state.summary}</strong>. Remove a condition, or
              widen the degree range.
            </p>
          ) : (
            <>
              <h2>
                {state.results.length === 1 ? "1 space" : `${state.results.length} spaces`}
              </h2>
              <p className="small muted query-summary">{state.summary}</p>
              {state.results.length >= state.limit ? (
                <p className="small muted">
                  Showing the first {state.limit}; there may be more. Raise the limit in
                  More filters, or add a condition.
                </p>
              ) : null}
              <table>
                <thead>
                  <tr><th>Space</th><th>Kind</th></tr>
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
