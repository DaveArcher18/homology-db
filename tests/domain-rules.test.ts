import assert from "node:assert/strict";
import test from "node:test";
import {
  coverageLicensesSteenrodZero, decideGroupStatus, decideSteenrodSlot, homotopyStatusGroup,
  interpretRingCompleteness, periodicRepresentative, steenrodTargetDegree,
} from "../lib/domain/coverage.ts";
import { createAtlasReads } from "../lib/domain/reads.ts";
import {
  DomainError, MAX_RESPONSE_BYTES, normalizeName, spaceCanonicalUrl, type AtlasAdapter, type SpaceRecord, type SpaceRef,
} from "../lib/domain/types.ts";
const rec = (id: string, name: string, extra: Partial<SpaceRecord> = {}): SpaceRecord => ({
  id, name, display_name: name, name_tex: null, canonical_url: spaceCanonicalUrl(id.replaceAll(":", "-")), kind: "finite",
  summary: null, family: null, family_label: null, topological_type: null, dimension: null, tags: [], ...extra,
});
const ref = (space: SpaceRecord): SpaceRef => ({ id: space.id, name: space.name, display_name: space.display_name, name_tex: space.name_tex, canonical_url: space.canonical_url });
function adapter(overrides: Partial<AtlasAdapter> = {}): AtlasAdapter {
  const base: AtlasAdapter = {
    getSpace: async () => null, findSpacesByNormalizedName: async () => [], findSpacesByNormalizedAlias: async () => [],
    searchSpaces: async () => [], querySpaces: async () => [], readGroups: async () => [], getCoverage: async () => null,
    listCoverage: async () => [], readRing: async () => null, readSteenrod: async () => null,
    readCharacteristicClasses: async () => [], listTheorems: async () => [], getTrustChecks: async () => null,
    getReviewStates: async () => [], listFamilies: async () => [],
    readEvidence: async () => ({ summary: null, citations: [], computations: [], derivations: [], source_locators: [], homotopy_evidence: null }),
    readHomotopy: async () => ({ record: null, pi1: null, degrees: [], coverage: { computed_degrees: [], theorem_degrees: [], not_computed_degrees: [] }, claims: [] }),
    getMeta: async () => ({ corpus_sha256: null, schema_version: null, projection_version: null, loaded_at: null, spaces: null }),
  };
  return { ...base, ...overrides };
}
async function fails(promise: Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(promise, (error: unknown) => error instanceof DomainError && error.code === code);
}
test("group status matrix covers recorded, coverage zeros, periodic and negative degrees", () => {
  const zero = { rank: 0, torsion: [] }, stored = { rank: 2, torsion: [2] };
  assert.deepEqual(decideGroupStatus({ degree: 1, stored, coverage: null }), { status: "recorded", group: stored });
  const vanishes = { kind: "vanishes_above" as const, through_degree: 2, vanishes_above: 3, period: null, detail: null };
  assert.deepEqual(decideGroupStatus({ degree: 3, stored: null, coverage: vanishes }), { status: "known_zero_by_coverage", group: zero });
  assert.deepEqual(decideGroupStatus({ degree: -1, stored: null, coverage: vanishes }), { status: "unknown_not_asserted", group: null });
  assert.equal(decideGroupStatus({ degree: 2, stored: null, coverage: vanishes }).status, "known_zero_by_coverage");
  const complete = { kind: "complete" as const, through_degree: null, vanishes_above: null, period: null, detail: null };
  assert.equal(decideGroupStatus({ degree: 12, stored: null, coverage: complete }).status, "known_zero_by_coverage");
  assert.deepEqual(decideGroupStatus({ degree: 0, stored: null, coverage: { ...complete, kind: "unknown" } }), { status: "unknown_not_asserted", group: null });
  const periodic = { kind: "periodic" as const, through_degree: 20, vanishes_above: null, period: 2, detail: null };
  assert.equal(periodicRepresentative(22, 20, 2), 20); assert.equal(periodicRepresentative(21, 20, 2), 19);
  assert.equal(periodicRepresentative(23, 20, 2), 19);
  const one = { rank: 1, torsion: [] };
  assert.deepEqual(decideGroupStatus({ degree: 22, stored: null, coverage: periodic, storedGroupAt: (degree) => (degree === 20 ? one : null) }), {
    status: "derived_periodic", group: one, derivation: { rule: "periodic coverage: period 2 after degree 20", source_degree: 20 },
  });
  assert.deepEqual(decideGroupStatus({ degree: 22, stored: null, coverage: periodic, storedGroupAt: () => null }), { status: "unknown_not_asserted", group: null });
  assert.equal(decideGroupStatus({ degree: 10, stored: null, coverage: periodic }).status, "known_zero_by_coverage");
});
test("ring completeness matrix licenses zero only for complete records with zero omitted products", () => {
  assert.deepEqual(interpretRingCompleteness(true, "zero"), { multiplication_complete: true, omitted_products: "zero", unlisted_products_zero: true });
  assert.deepEqual(interpretRingCompleteness(true, "unknown"), { multiplication_complete: true, omitted_products: "unknown", unlisted_products_zero: false });
  assert.deepEqual(interpretRingCompleteness(true, null), { multiplication_complete: true, omitted_products: "unknown", unlisted_products_zero: false });
  assert.deepEqual(interpretRingCompleteness(false, "zero"), { multiplication_complete: false, omitted_products: "unknown", unlisted_products_zero: false });
  assert.deepEqual(interpretRingCompleteness(false, "unknown"), { multiplication_complete: false, omitted_products: "unknown", unlisted_products_zero: false });
});
test("homotopy status mapping preserves values only when a group is stored", () => {
  const abelian = { kind: "abelian" as const, free_rank: 2, torsion: [3] };
  assert.deepEqual(homotopyStatusGroup("computed", abelian), { status: "computed", group: abelian });
  assert.deepEqual(homotopyStatusGroup("known_by_theorem", abelian), { status: "known_by_theorem", group: abelian });
  assert.deepEqual(homotopyStatusGroup("vanishing_by_theorem", null), { status: "vanishing_by_theorem", group: null });
  for (const status of ["not_finitely_generated", "over_budget", "not_computed"] as const) assert.deepEqual(homotopyStatusGroup(status, abelian), { status, group: null });
  assert.deepEqual(homotopyStatusGroup(null, abelian), { status: "unknown_not_asserted", group: null });
});
test("Steenrod slot matrix distinguishes ledger, coverage and unknown slots", () => {
  const vanishes = { kind: "vanishes_above" as const, through_degree: 2, vanishes_above: 3, period: null, detail: null };
  assert.deepEqual(decideSteenrodSlot({ ledger_status: "computed", image_zero: false, coverage: vanishes, source_degree: 1 }), { status: "recorded", ledger_status: "computed", image_zero: false });
  assert.deepEqual(decideSteenrodSlot({ ledger_status: "zero_by_degree", coverage: vanishes, source_degree: 0 }), { status: "known_zero_by_degree", ledger_status: "zero_by_degree", image_zero: true });
  assert.deepEqual(decideSteenrodSlot({ ledger_status: null, coverage: vanishes, source_degree: 2 }), { status: "unknown_not_asserted", ledger_status: null, image_zero: null });
  assert.equal(coverageLicensesSteenrodZero(vanishes, 2), false);
  assert.deepEqual(decideSteenrodSlot({ ledger_status: null, coverage: vanishes, source_degree: 3 }), { status: "known_zero_by_coverage", ledger_status: null, image_zero: true });
  const periodic = { kind: "periodic" as const, through_degree: 20, vanishes_above: null, period: 2, detail: null };
  assert.equal(decideSteenrodSlot({ ledger_status: null, coverage: periodic, source_degree: 22 }).status, "unknown_not_asserted");
  const id = "HF_3" as const;
  assert.equal(steenrodTargetDegree(id, "Sq", 1, 2), 3); assert.equal(steenrodTargetDegree(id, "P", 1, 2), 6);
  assert.equal(steenrodTargetDegree(id, "beta", 0, 2), 3);
});
test("normalization matches the Python importer on composed and NBSP input", () => {
  assert.equal(normalizeName("  cafe\u0301\u00a0 X  "), "caf\u00e9 x");
  assert.equal(normalizeName("\u00a0Cafe\u0301 NBSP\u00a0test "), "caf\u00e9 nbsp test");
  assert.equal(normalizeName("cafe\u0301"), normalizeName("caf\u00e9"));
  assert.equal(normalizeName("A\u2003B"), "a b");
});
test("resolver uses exact id, normalized name over alias, and reports ordered ambiguity", async () => {
  const torus = rec("torus:2", "2-torus T^2", { name_tex: "T^{2}", tags: ["surface"], summary: "Torus" });
  const torusName = rec("other:1", "torus:2"), cafe = rec("cafe:1", "Caf\u00e9"), shared = rec("shared:1", "Shared");
  const dupA = rec("dup:a", "Other"), dupB = rec("dup:b", "Same Name"), spaces = [torus, torusName, cafe, shared, dupA, dupB];
  const aliases: Record<string, string[]> = { "torus:2": ["torus", "T^2"], "shared:1": ["Shared"], "dup:a": ["same name"] };
  const map = new Map(spaces.map((space) => [space.id, space]));
  const reads = createAtlasReads(adapter({
    getSpace: async (id) => map.get(id) ?? null,
    findSpacesByNormalizedName: async (normalized) => spaces.filter((space) => normalizeName(space.name) === normalized).map(ref),
    findSpacesByNormalizedAlias: async (normalized) => spaces.filter((space) => (aliases[space.id] ?? []).some((alias) => normalizeName(alias) === normalized)).map(ref),
  }));
  const exact = await reads.resolveSubject({ query: "torus:2" });
  assert.equal(exact.status, "resolved");
  if (exact.status === "resolved") { assert.equal(exact.match, "id"); assert.equal(exact.space.id, "torus:2"); }
  const name = await reads.resolveSubject({ query: "  CAF\u00c9 " });
  assert.deepEqual(name.status === "resolved" && [name.match, name.space.id], ["name", "cafe:1"]);
  const alias = await reads.resolveSubject({ query: "T^2" });
  assert.deepEqual(alias.status === "resolved" && [alias.match, alias.space.id], ["alias", "torus:2"]);
  const nameWins = await reads.resolveSubject({ query: "shared" });
  assert.deepEqual(nameWins.status === "resolved" && [nameWins.match, nameWins.space.id], ["name", "shared:1"]);
  const ambiguous = await reads.resolveSubject({ query: "  same\u00a0name " });
  assert.equal(ambiguous.status, "ambiguous");
  if (ambiguous.status === "ambiguous") assert.deepEqual(ambiguous.candidates.map((space) => space.id), ["dup:a", "dup:b"]);
  await fails(reads.readCoverage({ subject: "same name" }), "subject_ambiguous");
  for (const query of ["torus-2", "surface", "T^{2}", "toro", "case:1"]) assert.equal((await reads.resolveSubject({ query })).status, "not_found", query);
});
test("degree selectors, bounds, theories and variants reject invalid input", async () => {
  const space = rec("torus:2", "Torus");
  const reads = createAtlasReads(adapter({ getSpace: async (id) => (id === space.id ? space : null) }));
  const base = { subject: "torus:2", theory_id: "HZ" as const, variant: "homology" as const };
  await fails(reads.readGroups(base), "invalid_arguments");
  await fails(reads.readGroups({ ...base, range: { from: 0, to: 20 } }), "invalid_arguments");
  await fails(reads.readGroups({ ...base, degree: 1, degrees: [1] }), "invalid_arguments");
  await fails(reads.readGroups({ ...base, degree: 1001 }), "invalid_arguments");
  await fails(reads.readGroups({ ...base, theory_id: "HX" as "HZ", degree: 1 }), "theory_not_found");
  await fails(reads.readHomotopy({ subject: "torus:2", degree: 0 }), "invalid_arguments");
  await fails(reads.readRing({ subject: "torus:2", theory_id: "HZ", variant: "homology" as "cohomology" }), "invalid_arguments");
  await fails(reads.readSteenrod({ subject: "torus:2", theory_id: "HZ" as "HF_2", variant: "cohomology", degree: 0 }), "theory_not_found");
  await fails(reads.readCharacteristicClasses({ subject: "torus:2", theory_id: "HF_2", variant: "homology" as "cohomology", degree: 0 }), "invalid_arguments");
  const sorted = await reads.readGroups({ ...base, degrees: [5, 1, 3] });
  assert.deepEqual(sorted.degrees.map((entry) => entry.degree), [1, 3, 5]);
  assert.ok(sorted.degrees.every((entry) => entry.status === "unknown_not_asserted"));
});
test("paging uses limit+1 and reports page-limit metadata", async () => {
  const reads = createAtlasReads(adapter({
    listFamilies: async (limit, offset) => Array.from({ length: Math.max(0, Math.min(limit, 60 - offset)) }, (_, index) => ({
      id: `f${offset + index}`, label: "Group", count: offset + index,
    })),
  }));
  const page = await reads.listFamilies({ limit: 2 });
  assert.equal(page.families.length, 2); assert.equal(page.limit, 2); assert.equal(page.offset, 0);
  assert.equal(page.has_more, true); assert.equal(page.truncated, true); assert.equal(page.next_offset, 2);
  assert.equal(page.truncation?.reason, "page_limit");
  assert.equal(page.families[0].canonical_url, "https://homology-db.homology-db.workers.dev/spaces/family/f0/");
  const last = await reads.listFamilies({ limit: 5, offset: 58 });
  assert.equal(last.families.length, 2); assert.equal(last.has_more, false); assert.equal(last.truncated, false);
  assert.equal(last.next_offset, undefined); assert.equal(last.truncation, undefined);
  await fails(reads.listFamilies({ limit: 201 }), "invalid_arguments");
  await fails(reads.listFamilies({ limit: 0 }), "invalid_arguments");
  await fails(reads.listFamilies({ offset: -1 }), "invalid_arguments");
});
test("byte cap truncates lists at record boundaries and throws for oversized records or objects", async () => {
  const many = createAtlasReads(adapter({
    listFamilies: async (limit, offset) => Array.from({ length: Math.max(0, Math.min(limit, 100 - offset)) }, (_, index) => ({
      id: `f${offset + index}`, label: "x".repeat(3000), count: offset + index,
    })),
  }));
  const capped = await many.listFamilies({ limit: 200 });
  assert.equal(capped.truncated, true); assert.equal(capped.has_more, true);
  assert.equal(capped.truncation?.reason, "byte_cap"); assert.equal(capped.truncation?.max_bytes, MAX_RESPONSE_BYTES);
  assert.equal(capped.truncation?.returned_records, capped.families.length); assert.equal(capped.next_offset, capped.families.length);
  assert.ok(capped.families.length > 0 && capped.families.length < 100);
  assert.ok(Buffer.byteLength(JSON.stringify(capped)) <= MAX_RESPONSE_BYTES);
  const single = createAtlasReads(adapter({ listFamilies: async () => [{ id: "huge", label: "x".repeat(MAX_RESPONSE_BYTES + 10), count: 1 }] }));
  await fails(single.listFamilies({ limit: 1 }), "response_too_large");
  const space = rec("torus:2", "Torus");
  const hugeObject = createAtlasReads(adapter({
    getSpace: async () => space,
    readHomotopy: async () => ({
      record: { degree_min: 2, degree_max: 16, route_kind: "vanishing", route_name: "x".repeat(MAX_RESPONSE_BYTES + 10), theorem_id: null },
      pi1: null, degrees: [], coverage: { computed_degrees: [], theorem_degrees: [], not_computed_degrees: [] }, claims: [],
    }),
  }));
  await fails(hugeObject.readHomotopy({ subject: "torus:2", degree: 2 }), "response_too_large");
});
test("trust checks report registry totals and filters", async () => {
  const reads = createAtlasReads(adapter({
    getTrustChecks: async () => [
      { name: "alpha", group: "ring", description: "a", scope: "s", limits: "l", instances_passed: 3, instances_failed: 1, instances_skipped: 2 },
      { name: "beta", group: "topology", description: "b", scope: "s", limits: "l", instances_passed: 4, instances_failed: 0, instances_skipped: 0 },
    ],
  }));
  const result = await reads.readTrustChecks({});
  assert.equal(result.status, "recorded"); assert.equal(result.checks_total, 2); assert.equal(result.checks_failed, 1);
  assert.equal(result.instances_passed, 7); assert.equal(result.instances_failed, 1);
  assert.equal(result.review.statement, "No human review yet");
  assert.equal((await reads.readTrustChecks({ check: "missing" })).status, "unknown_not_asserted");
});
