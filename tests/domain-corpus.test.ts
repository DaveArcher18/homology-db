import assert from "node:assert/strict";
import test from "node:test";
import { corpusSha256, manifest } from "../lib/corpus.ts";
import { createCorpusAdapter } from "../lib/domain/adapters/corpus.ts";
import { createAtlasReads } from "../lib/domain/reads.ts";
import { DomainError } from "../lib/domain/types.ts";
const reads = createAtlasReads(createCorpusAdapter());
async function fails(promise: Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(promise, (error: unknown) => error instanceof DomainError && error.code === code);
}
test("corpus groups: recorded, coverage zero, periodic derivation and no coverage", async () => {
  const torus = await reads.readGroups({ subject: "torus:2", theory_id: "HZ", variant: "cohomology", degree: 1 });
  assert.equal(torus.space.canonical_url, "https://homology-db.homology-db.workers.dev/spaces/torus-2/");
  assert.equal(torus.space.display_name, "T²");
  assert.equal(torus.coverage?.kind, "vanishes_above");
  assert.deepEqual(torus.degrees, [{ degree: 1, status: "recorded", group: { rank: 2, torsion: [] } }]);
  const sphereZero = await reads.readGroups({ subject: "sphere:2", theory_id: "HZ", variant: "homology", degree: 3 });
  assert.equal(sphereZero.coverage?.vanishes_above, 3);
  assert.deepEqual(sphereZero.degrees, [{ degree: 3, status: "known_zero_by_coverage", group: { rank: 0, torsion: [] } }]);
  const periodic = await reads.readGroups({ subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "homology", degree: 22 });
  assert.equal(periodic.coverage?.kind, "periodic");
  assert.deepEqual(periodic.degrees, [{
    degree: 22, status: "derived_periodic", group: { rank: 1, torsion: [] },
    derivation: { rule: "periodic coverage: period 2 after degree 20", source_degree: 20 },
  }]);
  const uncovered = await reads.readGroups({ subject: "nonorientable_surface:10:xs1", theory_id: "HZ", variant: "homology", degree: -1 });
  assert.equal(uncovered.coverage, null);
  assert.deepEqual(uncovered.degrees, [{ degree: -1, status: "unknown_not_asserted", group: null }]);
});
test("corpus homotopy: values, theorem statuses, nfg and missing degrees", async () => {
  const torus = await reads.readHomotopy({ subject: "torus:2", degrees: [1, 2, 30] });
  assert.equal(torus.coverage, null); assert.equal(torus.record?.route_kind, "vanishing");
  assert.equal(torus.record?.theorem_id, "covering-maps"); assert.equal(torus.pi1?.outcome, "nontrivial");
  assert.deepEqual(torus.pi1?.abelianization, { free_rank: 2, torsion: [] }); assert.equal(torus.pi1?.group?.kind, "abelian");
  const byDegree = new Map(torus.degrees.map((entry) => [entry.degree, entry]));
  assert.equal(byDegree.get(1)?.status, "known_by_theorem"); assert.equal(byDegree.get(1)?.group?.kind, "abelian");
  assert.equal(byDegree.get(2)?.status, "vanishing_by_theorem");
  assert.deepEqual(byDegree.get(2)?.group, { kind: "abelian", free_rank: 0, torsion: [] });
  assert.equal(byDegree.get(30)?.status, "unknown_not_asserted"); assert.equal(byDegree.get(30)?.group, null);
  assert.equal(byDegree.get(30)?.reason, null); assert.ok(torus.homotopy_coverage.theorem_degrees.includes(2));
  const named = (await reads.readHomotopy({ subject: "chessboard_complex:3:3", degree: 1 })).degrees[0];
  assert.equal(named.status, "known_by_theorem"); assert.equal(named.group?.kind, "presentation");
  if (named.group?.kind === "presentation") { assert.equal(named.group.generators.length, 4); assert.deepEqual(named.group.relations, []); }
  const nfg = await reads.readHomotopy({ subject: "connected_sum:l31-sum-l31", degree: 2 });
  assert.equal(nfg.degrees[0].status, "not_finitely_generated"); assert.equal(nfg.degrees[0].group, null);
  assert.equal(nfg.record?.route_kind, "nfg"); assert.equal(nfg.record?.theorem_id, "hilton-milnor");
});
test("corpus Steenrod: unknown slot, zero_by_degree, recorded and periodic boundary", async () => {
  const base = { subject: "sphere:2", theory_id: "HF_2" as const, variant: "cohomology" as const, op: "Sq" as const, power: 1 };
  const unknownSlot = await reads.readSteenrod({ ...base, degree: 2 });
  assert.equal(unknownSlot.module.status, "recorded"); assert.equal(unknownSlot.module.slot_rule, "steenrod-slots/1");
  assert.equal(unknownSlot.coverage?.kind, "vanishes_above"); assert.deepEqual(unknownSlot.unasserted_degrees, [2]);
  const unknown = unknownSlot.slots[0];
  assert.equal(unknown.status, "unknown_not_asserted"); assert.equal(unknown.target_degree, null);
  assert.equal(unknown.image_zero, null); assert.equal(unknown.sources, null);
  const zeroByDegree = await reads.readSteenrod({ ...base, degree: 0 });
  assert.equal(zeroByDegree.slots[0].status, "known_zero_by_degree"); assert.equal(zeroByDegree.slots[0].ledger_status, "zero_by_degree");
  assert.equal(zeroByDegree.slots[0].image_zero, true); assert.equal(zeroByDegree.slots[0].sources, null);
  assert.match(zeroByDegree.slots[0].reason ?? "", /instability/);
  const recorded = await reads.readSteenrod({ ...base, degree: 1 });
  assert.equal(recorded.slots[0].status, "recorded"); assert.equal(recorded.slots[0].ledger_status, "computed");
  assert.equal(recorded.slots[0].image_zero, true); assert.deepEqual(recorded.slots[0].sources, []);
  const allSlots = await reads.readSteenrod({ subject: "sphere:2", theory_id: "HF_2", variant: "cohomology", degree: 0 });
  assert.deepEqual(allSlots.unasserted_degrees, []); assert.equal(allSlots.slots.length, 2);
  assert.ok(allSlots.slots.every((slot) => slot.status === "known_zero_by_degree"));
  const periodic = await reads.readSteenrod({ subject: "complex_projective_space:infinity", theory_id: "HF_2", variant: "cohomology", op: "Sq", power: 1, degree: 21 });
  assert.equal(periodic.coverage?.kind, "periodic"); assert.equal(periodic.slots[0].status, "unknown_not_asserted");
  assert.equal(periodic.slots[0].sources, null);
});
test("corpus rings interpret completeness and page products", async () => {
  const sphere = await reads.readRing({ subject: "sphere:2", theory_id: "HZ", variant: "cohomology" });
  assert.equal(sphere.status, "recorded"); assert.equal(sphere.ring?.multiplication_complete, true);
  assert.equal(sphere.ring?.omitted_products, "zero"); assert.equal(sphere.ring?.products_total, 3);
  assert.deepEqual(sphere.ring?.relations, ["x2^2"]);
  assert.deepEqual(sphere.ring?.generators, [{ degree: 0, position: 1, label: "1" }, { degree: 2, position: 1, label: "x2" }]);
  const first = sphere.ring?.products[0];
  assert.equal(first?.target_degree, (first?.a_degree ?? 0) + (first?.b_degree ?? 0));
  const incomplete = await reads.readRing({ subject: "connected_sum:s2-twist-s1-sum-20", theory_id: "HF_2", variant: "cohomology" });
  assert.equal(incomplete.status, "recorded"); assert.equal(incomplete.ring?.multiplication_complete, false);
  assert.equal(incomplete.ring?.omitted_products, "unknown");
  const paged = await reads.readRing({ subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "cohomology", products_limit: 5, products_offset: 5 });
  assert.equal(paged.ring?.products_total, 66); assert.equal(paged.ring?.products.length, 5);
  assert.equal(paged.ring?.has_more, true); assert.equal(paged.ring?.truncated, true);
  assert.equal(paged.ring?.next_offset, 10); assert.equal(paged.ring?.truncation?.reason, "page_limit");
});
test("corpus characteristic classes and coverage", async () => {
  const classes = await reads.readCharacteristicClasses({ subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degrees: [0, 1] });
  assert.equal(classes.status, "recorded");
  const w0 = classes.classes.find((entry) => entry.kind === "wu" && entry.degree === 0);
  const w1 = classes.classes.find((entry) => entry.kind === "wu" && entry.degree === 1);
  assert.equal(w0?.zero, false); assert.deepEqual(w0?.terms, [{ position: 1, coefficient: "1", label: "1" }]);
  assert.equal(w1?.zero, true); assert.deepEqual(w1?.terms, []);
  const missing = await reads.readCharacteristicClasses({ subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degree: 9 });
  assert.equal(missing.status, "unknown_not_asserted"); assert.deepEqual(missing.classes, []);
  const covered = await reads.readCoverage({ subject: "torus:2", theory_id: "HZ", variant: "homology", aspect: "groups" });
  assert.equal(covered.status, "recorded"); assert.equal(covered.coverage.length, 1);
  assert.equal(covered.coverage[0].kind, "vanishes_above");
  assert.deepEqual(covered.filter, { theory_id: "HZ", variant: "homology", aspect: "groups" });
  const absent = await reads.readCoverage({ subject: "nonorientable_surface:10:xs1" });
  assert.equal(absent.status, "unknown_not_asserted"); assert.deepEqual(absent.coverage, []);
});
test("corpus resolver and search: aliases, exact filters and no tag/slug matching", async () => {
  const alias = await reads.resolveSubject({ query: "torus" });
  assert.equal(alias.status, "resolved");
  if (alias.status === "resolved") {
    assert.equal(alias.match, "alias"); assert.equal(alias.space.id, "torus:2");
    assert.equal(alias.space.canonical_url, "https://homology-db.homology-db.workers.dev/spaces/torus-2/");
  }
  for (const [query, displayName] of [["complex_projective_space:2", "ℂP²"], ["brieskorn_sphere:2:3:7", "Σ(2,3,7)"], ["s2xr:s2xs1", "S² × S¹"], ["s2xr:s2-twist-s1", "S² ×̃ S¹"]]) {
    const resolved = await reads.resolveSubject({ query });
    assert.equal(resolved.status === "resolved" && resolved.space.display_name, displayName);
  }
  for (const query of ["torus-2", "surface", "T^{2}", "toro"]) assert.equal((await reads.resolveSubject({ query })).status, "not_found", query);
  const browse = await reads.searchSpaces({});
  assert.equal(browse.results.length, 50); assert.equal(browse.has_more, true); assert.equal(browse.next_offset, 50);
  assert.equal(browse.truncated, true); assert.equal(browse.truncation?.reason, "page_limit");
  assert.equal((await reads.searchSpaces({ query: "torsion_free" })).results.length, 0);
  assert.ok((await reads.searchSpaces({ tag: "torsion_free" })).results.some((space) => space.id === "torus:2"));
  const filtered = await reads.searchSpaces({ family: "surface", tag: "torsion_free" });
  assert.ok(filtered.results.every((space) => space.family === "surface" && space.tags.includes("torsion_free")));
  assert.ok((await reads.searchSpaces({ query: "CP^∞" })).results.some((space) => space.id === "complex_projective_space:infinity"));
  assert.ok((await reads.searchSpaces({ query: "sphere:2" })).results.some((space) => space.id === "sphere:2"));
});
test("corpus structured query validates and echoes normalized conditions", async () => {
  await fails(reads.querySpaces({ conditions: [] }), "invalid_arguments");
  await fails(reads.querySpaces({ conditions: [{ kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 1 }] }), "invalid_arguments");
  const group = { kind: "group" as const, coefficient: "F2" as const, variant: "cohomology" as const, degree: 1, rank: 2, orders: [] };
  const result = await reads.querySpaces({ conditions: [group], limit: 5 });
  assert.deepEqual(result.conditions, [group]); assert.ok(result.results.some((space) => space.id === "torus:2"));
  assert.ok(result.results.every((space) => space.canonical_url.endsWith("/")));
  const torsion = await reads.querySpaces({ conditions: [{ kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 2 }], limit: 3 });
  assert.ok(torsion.results.length > 0); assert.equal(torsion.limit, 3);
});
test("corpus theorems, families, trust checks and evidence", async () => {
  const theorems = await reads.readTheorems({});
  assert.equal(theorems.status, "recorded"); assert.equal(theorems.theorems.length, 8);
  for (const theorem of theorems.theorems) {
    assert.equal(theorem.canonical_url, `https://homology-db.homology-db.workers.dev/theorems/#${theorem.id}`);
    const ids = theorem.applied_to.map((application) => application.space.id);
    assert.deepEqual(ids, [...ids].sort());
  }
  const projective = await reads.readTheorems({ theorem_id: "projective-rule" });
  assert.equal(projective.theorems.length, 1);
  assert.equal(projective.theorems[0].applied_to.filter((entry) => entry.relation === "derived_rule").length, 14);
  assert.equal((await reads.readTheorems({ theorem_id: "missing" })).status, "unknown_not_asserted");
  await fails(reads.readTheorems({ theorem_id: "Bad Id" }), "invalid_arguments");
  const families = await reads.listFamilies({});
  assert.equal(families.families.length, manifest().families.length);
  assert.equal(families.families[0].id, manifest().families[0].id);
  assert.equal(families.families[0].canonical_url, `https://homology-db.homology-db.workers.dev/spaces/family/${families.families[0].id}/`);
  const trust = await reads.readTrustChecks({});
  assert.equal(trust.status, "unknown_not_asserted"); assert.deepEqual(trust.checks, []);
  assert.equal(trust.checks_total, 0); assert.equal(trust.canonical_url, "https://homology-db.homology-db.workers.dev/trust/");
  assert.equal(trust.review.statement, "No human review yet");
  const trustSubject = await reads.readTrustChecks({ subject: "torus:2" });
  assert.equal(trustSubject.review.record_states.length, 12);
  assert.ok(trustSubject.review.record_states.every((entry) => entry.review_state === "imported_unreviewed"));
  await fails(reads.readTrustChecks({ subject: "nope" }), "subject_not_found");
  const evidence = await reads.expandEvidence({ subject: "torus:2" });
  assert.ok(evidence.citations.length > 0); assert.equal(evidence.computations.length, 12);
  assert.ok(evidence.derivations.length > 0); assert.ok(evidence.source_locators.length > 0);
  assert.ok(evidence.homotopy_evidence !== null); assert.equal(evidence.snapshot.corpus_sha256, corpusSha256());
  assert.equal(evidence.snapshot.spaces, 212); assert.deepEqual(evidence.unavailable, []); assert.equal(evidence.scope, "space");
  const filtered = await reads.expandEvidence({ subject: "torus:2", scope: "groups", theory_id: "HZ", variant: "cohomology" });
  assert.equal(filtered.scope, "groups"); assert.ok(filtered.derivations.length > 0);
  assert.ok(filtered.derivations.every((entry) => entry.theory_id === "HZ" && entry.variant === "cohomology"));
  const noHomotopy = await reads.expandEvidence({ subject: "complex_projective_space:infinity" });
  assert.equal(noHomotopy.homotopy_evidence, null); assert.ok(noHomotopy.unavailable.includes("homotopy_evidence"));
});
