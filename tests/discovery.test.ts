import assert from "node:assert/strict";
import test from "node:test";
import {
  FAMILY_FILTER_THRESHOLD,
  filterSpaceSummaries,
  naturalCompare,
  sortFamilies,
  sortSpaceSummaries,
} from "../lib/discovery.ts";

const space = (id: string, name: string, aliases: string[] = [], name_tex: string | null = null) => ({
  slug: id.replace(/[^a-z0-9]+/gi, "-"),
  id,
  name,
  name_tex,
  family: "real_projective_space",
  family_label: "Real projective spaces",
  aliases,
  kind: "infinite",
  topological_type: null,
  dimension: null,
});

test("natural discovery ordering handles numeric suffixes and infinity last", () => {
  assert.ok(naturalCompare("real_projective_space:2", "real_projective_space:10") < 0);
  assert.ok(naturalCompare("real_projective_space:10", "real_projective_space:infinity") < 0);
  const input = [
    space("real_projective_space:10", "Real projective space RP^10"),
    space("real_projective_space:infinity", "Real projective space RP^∞"),
    space("real_projective_space:2", "Real projective space RP^2"),
  ];
  assert.deepEqual(sortSpaceSummaries(input).map((entry) => entry.id), [
    "real_projective_space:2",
    "real_projective_space:10",
    "real_projective_space:infinity",
  ]);
  assert.deepEqual(input.map((entry) => entry.id), [
    "real_projective_space:10",
    "real_projective_space:infinity",
    "real_projective_space:2",
  ]);
});

test("family cards sort by user-facing label and large groups have a filter threshold", () => {
  assert.equal(FAMILY_FILTER_THRESHOLD, 10);
  const families = [
    { id: "b", label: "Surfaces", count: 13 },
    { id: "a", label: "Closed 4-manifolds", count: 14 },
  ];
  assert.deepEqual(sortFamilies(families).map((entry) => entry.label), [
    "Closed 4-manifolds",
    "Surfaces",
  ]);
  assert.deepEqual(families.map((entry) => entry.label), ["Surfaces", "Closed 4-manifolds"]);
});

test("space filtering matches name, id and aliases case-insensitively", () => {
  const rows = [
    space("real_projective_space:2", "Real projective space RP^2", ["RP2"]),
    space("torus:2", "2-torus T^2", ["T2"]),
    space("orientable_surface:2", "Genus-2 orientable surface", ["Sigma_2"], "\\Sigma_{2}"),
    space("nonorientable_surface:3", "Genus-3 nonorientable surface", ["N_3"], "N_{3}"),
  ];
  assert.deepEqual(filterSpaceSummaries(rows, "  rp2 ").map((entry) => entry.id), [
    "real_projective_space:2",
  ]);
  assert.deepEqual(filterSpaceSummaries(rows, "TORUS").map((entry) => entry.id), ["torus:2"]);
  assert.deepEqual(filterSpaceSummaries(rows, "real").map((entry) => entry.id), [
    "real_projective_space:2",
  ]);
  const empty = filterSpaceSummaries(rows, "");
  assert.deepEqual(empty.map((entry) => entry.id), rows.map((entry) => entry.id));
  assert.notEqual(empty, rows);
  assert.equal(filterSpaceSummaries(rows, "no-such").length, 0);
  assert.deepEqual(filterSpaceSummaries(rows, "Σ2").map((entry) => entry.id), [
    "orientable_surface:2",
  ]);
  assert.deepEqual(filterSpaceSummaries(rows, "N3").map((entry) => entry.id), [
    "nonorientable_surface:3",
  ]);
  assert.deepEqual(filterSpaceSummaries(rows, "n_3").map((entry) => entry.id), [
    "nonorientable_surface:3",
  ]);
});
