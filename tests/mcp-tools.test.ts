import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import worker, { type Env } from "../worker/index.ts";
import { errorEnvelopeSchema, successSchemas, toolOutputSchemas } from "../worker/mcp-schemas.ts";
import {
  DATABASE, fakeFeedback, legacyRequest, readRpc, rawRequest, skip, sqliteEnv, wrapSqlite, type FakeFeedback,
} from "./mcp-test-utils.ts";

const schemaOf = (tool: string) => (successSchemas as Record<string, { parse(v: unknown): unknown }>)[tool];
const fullSchemaOf = (tool: string) => (toolOutputSchemas as Record<string, { parse(v: unknown): unknown }>)[tool];

type ToolCall = Awaited<ReturnType<typeof callTool>>;
async function callTool(env: Env, name: string, args: unknown, id = 1) {
  const response = await worker.fetch(legacyRequest("tools/call", { name, arguments: args }, { id }), env);
  const { rpc, text } = await readRpc(response);
  const result = (rpc.result ?? {}) as {
    content?: Array<{ type: string; text: string }>; structuredContent?: Record<string, unknown>; isError?: boolean;
  };
  return { response, rpc, result, text };
}
function assertSuccess(tool: string, call: ToolCall): Record<string, any> {
  assert.notEqual(call.result.isError, true, `${tool} failed: ${call.text}`);
  const data = call.result.structuredContent as Record<string, any>;
  assert.ok(data && typeof data === "object");
  assert.deepEqual(JSON.parse(call.result.content?.[0]?.text ?? "null"), data);
  schemaOf(tool).parse(data);
  fullSchemaOf(tool).parse(data);
  return data;
}
function assertDomainError(call: ToolCall, code: string): Record<string, any> {
  assert.equal(call.result.isError, true);
  const data = call.result.structuredContent as Record<string, any>;
  assert.deepEqual(Object.keys(data), ["error"]);
  errorEnvelopeSchema.parse(data);
  assert.equal(data.error.code, code);
  assert.deepEqual(JSON.parse(call.result.content?.[0]?.text ?? "null"), data);
  for (const key of ["space", "degrees", "group", "results", "ring", "checks"]) assert.equal(key in data, false);
  return data;
}
async function withDb(fn: (env: Env, feedback: FakeFeedback) => Promise<void>) {
  const db = new DatabaseSync(DATABASE);
  const feedback = fakeFeedback();
  try {
    await fn(sqliteEnv(db, feedback), feedback);
  } finally {
    db.close();
  }
}

test("core tools: resolve_subject, search_spaces and query_spaces", { skip }, async () => {
  await withDb(async (env) => {
    const id = assertSuccess("resolve_subject", await callTool(env, "resolve_subject", { query: "torus:2" }));
    assert.deepEqual(id, {
      status: "resolved", match: "id",
      space: { id: "torus:2", name: "2-torus T^2", display_name: "T²", name_tex: "T^{2}", canonical_url: "https://homology-db.homology-db.workers.dev/spaces/torus-2/" },
    });
    const alias = assertSuccess("resolve_subject", await callTool(env, "resolve_subject", { query: "  torus  " }));
    assert.equal(alias.status, "resolved"); assert.equal(alias.match, "alias"); assert.equal(alias.space.id, "torus:2");
    const missing = assertSuccess("resolve_subject", await callTool(env, "resolve_subject", { query: "torus-2" }));
    assert.deepEqual(missing, { status: "not_found", query: "torus-2" });

    const text = assertSuccess("search_spaces", await callTool(env, "search_spaces", { query: "sphere", limit: 50 }));
    assert.equal(text.query, "sphere"); assert.ok(text.results.some((entry: any) => entry.id === "sphere:2"));
    assert.equal(text.limit, 50); assert.equal(text.offset, 0); assert.equal(text.truncated, false);
    const browse = assertSuccess("search_spaces", await callTool(env, "search_spaces", { family: "surface", limit: 2 }));
    assert.ok(browse.results.length === 2 && browse.results.every((entry: any) => entry.family === "surface"));
    assert.equal(browse.truncated, true); assert.equal(browse.has_more, true); assert.equal(browse.next_offset, 2);
    assert.equal(browse.truncation.reason, "page_limit");
    const tagged = assertSuccess("search_spaces", await callTool(env, "search_spaces", { family: "surface", tag: "torsion_free", limit: 200 }));
    assert.ok(tagged.results.some((entry: any) => entry.id === "torus:2"));
    const noTagText = assertSuccess("search_spaces", await callTool(env, "search_spaces", { query: "torsion_free" }));
    assert.equal(noTagText.results.length, 0);

    const torsion = assertSuccess("query_spaces", await callTool(env, "query_spaces", {
      conditions: [{ kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 2 }], limit: 3,
    }));
    assert.ok(torsion.results.length > 0 && torsion.results.length <= 3);
    assert.equal(torsion.limit, 3); assert.equal(torsion.conditions[0].n, 2);
    const group = assertSuccess("query_spaces", await callTool(env, "query_spaces", {
      conditions: [{ kind: "group", coefficient: "F2", variant: "cohomology", degree: 1, rank: 2, orders: [] }],
    }));
    assert.ok(group.results.some((entry: any) => entry.id === "torus:2"));
    const steenrod = assertSuccess("query_spaces", await callTool(env, "query_spaces", {
      conditions: [{ kind: "steenrod", prime: 2, op: "Sq", power: 2, degree: 2 }], limit: 5,
    }));
    assert.ok(steenrod.results.length > 0);
    const characteristic = assertSuccess("query_spaces", await callTool(env, "query_spaces", {
      conditions: [{ kind: "characteristic", field: "w", degree: 2, state: "zero" }], limit: 5,
    }));
    assert.ok(characteristic.results.length > 0);
    const nfg = assertSuccess("query_spaces", await callTool(env, "query_spaces", {
      conditions: [{ kind: "homotopy", degree: 2, state: "nfg", group_id: null }], limit: 200,
    }));
    assert.ok(nfg.results.length > 0);
    assert.ok(nfg.results.some((entry: any) => entry.id === "connected_sum:l31-sum-l31"));
    const normalized = assertSuccess("query_spaces", await callTool(env, "query_spaces", {
      conditions: [{ kind: "homotopy", degree: 1, state: "group", group_id: "abelian:1:3+2" }],
    }));
    assert.equal(normalized.conditions[0].group_id, "abelian:1:2+3");
  });
});

test("aspect reads: groups, homotopy, ring, Steenrod, classes and coverage", { skip }, async () => {
  await withDb(async (env) => {
    const torus = assertSuccess("read_groups", await callTool(env, "read_groups", {
      subject: "torus:2", theory_id: "HZ", variant: "cohomology", degree: 1,
    }));
    assert.equal(torus.coverage.kind, "vanishes_above");
    assert.deepEqual(torus.degrees, [{ degree: 1, status: "recorded", group: { rank: 2, torsion: [] } }]);
    const sphereZero = assertSuccess("read_groups", await callTool(env, "read_groups", {
      subject: "sphere:2", theory_id: "HZ", variant: "homology", degree: 3,
    }));
    assert.equal(sphereZero.degrees[0].status, "known_zero_by_coverage");
    assert.deepEqual(sphereZero.degrees[0].group, { rank: 0, torsion: [] });
    const uncovered = assertSuccess("read_groups", await callTool(env, "read_groups", {
      subject: "nonorientable_surface:10:xs1", theory_id: "HZ", variant: "homology", degree: -1,
    }));
    assert.deepEqual(uncovered.degrees, [{ degree: -1, status: "unknown_not_asserted", group: null }]);
    const periodic = assertSuccess("read_groups", await callTool(env, "read_groups", {
      subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "homology", degree: 22,
    }));
    assert.equal(periodic.degrees[0].status, "derived_periodic");
    assert.deepEqual(periodic.degrees[0].group, { rank: 1, torsion: [] });
    assert.equal(periodic.degrees[0].derivation.source_degree, 20);
    const ranged = assertSuccess("read_groups", await callTool(env, "read_groups", {
      subject: "torus:2", theory_id: "HZ", variant: "homology", range: { from: 0, to: 2 },
    }));
    assert.deepEqual(ranged.degrees.map((entry: any) => entry.degree), [0, 1, 2]);

    const homotopy = assertSuccess("read_homotopy", await callTool(env, "read_homotopy", {
      subject: "torus:2", degrees: [1, 2, 30],
    }));
    assert.equal(homotopy.coverage, null); assert.equal(homotopy.pi1.outcome, "nontrivial");
    assert.deepEqual(homotopy.pi1.abelianization, { free_rank: 2, torsion: [] });
    const byDegree = new Map(homotopy.degrees.map((entry: any) => [entry.degree, entry]));
    assert.equal((byDegree.get(1) as any)?.status, "known_by_theorem");
    assert.equal((byDegree.get(2) as any)?.status, "vanishing_by_theorem");
    assert.equal((byDegree.get(30) as any)?.status, "unknown_not_asserted");
    assert.equal((byDegree.get(30) as any)?.group, null);
    assert.ok(homotopy.homotopy_coverage.theorem_degrees.includes(2));

    const complete = assertSuccess("read_ring", await callTool(env, "read_ring", {
      subject: "sphere:2", theory_id: "HZ", variant: "cohomology",
    }));
    assert.equal(complete.ring.multiplication_complete, true);
    assert.equal(complete.ring.omitted_products, "zero");
    assert.equal(complete.ring.products_total, 3);
    const incomplete = assertSuccess("read_ring", await callTool(env, "read_ring", {
      subject: "connected_sum:s2-twist-s1-sum-20", theory_id: "HF_2", variant: "cohomology",
    }));
    assert.equal(incomplete.ring.multiplication_complete, false);
    assert.equal(incomplete.ring.omitted_products, "unknown");
    const pagedRing = assertSuccess("read_ring", await callTool(env, "read_ring", {
      subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "cohomology", products_limit: 5, products_offset: 5,
    }));
    assert.equal(pagedRing.ring.products.length, 5); assert.equal(pagedRing.ring.has_more, true);
    assert.equal(pagedRing.ring.next_offset, 10); assert.equal(pagedRing.ring.truncation.reason, "page_limit");

    const unknownSlot = assertSuccess("read_steenrod", await callTool(env, "read_steenrod", {
      subject: "sphere:2", theory_id: "HF_2", variant: "cohomology", op: "Sq", power: 1, degree: 2,
    }));
    assert.equal(unknownSlot.slots[0].status, "unknown_not_asserted");
    assert.equal(unknownSlot.slots[0].target_degree, null); assert.equal(unknownSlot.slots[0].sources, null);
    assert.deepEqual(unknownSlot.unasserted_degrees, [2]);
    const zeroSlot = assertSuccess("read_steenrod", await callTool(env, "read_steenrod", {
      subject: "sphere:2", theory_id: "HF_2", variant: "cohomology", op: "Sq", power: 1, degree: 0,
    }));
    assert.equal(zeroSlot.slots[0].status, "known_zero_by_degree"); assert.equal(zeroSlot.slots[0].image_zero, true);

    const classes = assertSuccess("read_characteristic_classes", await callTool(env, "read_characteristic_classes", {
      subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degrees: [0, 1],
    }));
    assert.equal(classes.status, "recorded");
    const wu0 = classes.classes.find((entry: any) => entry.kind === "wu" && entry.degree === 0);
    const wu1 = classes.classes.find((entry: any) => entry.kind === "wu" && entry.degree === 1);
    assert.equal(wu0.zero, false); assert.equal(wu1.zero, true);
    const missingClass = assertSuccess("read_characteristic_classes", await callTool(env, "read_characteristic_classes", {
      subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degree: 9,
    }));
    assert.equal(missingClass.status, "unknown_not_asserted"); assert.deepEqual(missingClass.classes, []);

    const coverage = assertSuccess("read_coverage", await callTool(env, "read_coverage", {
      subject: "torus:2", theory_id: "HZ", variant: "homology", aspect: "groups",
    }));
    assert.equal(coverage.status, "recorded"); assert.equal(coverage.coverage.length, 1);
    assert.deepEqual(coverage.filter, { theory_id: "HZ", variant: "homology", aspect: "groups" });
    const absent = assertSuccess("read_coverage", await callTool(env, "read_coverage", {
      subject: "torus:2", theory_id: "HZ", variant: "homology", aspect: "steenrod_module",
    }));
    assert.equal(absent.status, "unknown_not_asserted"); assert.deepEqual(absent.coverage, []);
  });
});

test("reference and evidence tools: theorems, trust checks, families and evidence", { skip }, async () => {
  await withDb(async (env) => {
    const theorems = assertSuccess("read_theorems", await callTool(env, "read_theorems", {}));
    assert.equal(theorems.status, "recorded"); assert.equal(theorems.theorems.length, 8);
    const projective = assertSuccess("read_theorems", await callTool(env, "read_theorems", { theorem_id: "projective-rule" }));
    assert.equal(projective.theorems.length, 1);
    assert.equal(projective.theorems[0].canonical_url, "https://homology-db.homology-db.workers.dev/theorems/#projective-rule");
    assert.equal(projective.theorems[0].applied_to.filter((entry: any) => entry.relation === "derived_rule").length, 14);
    const missingTheorem = assertSuccess("read_theorems", await callTool(env, "read_theorems", { theorem_id: "missing" }));
    assert.equal(missingTheorem.status, "unknown_not_asserted"); assert.deepEqual(missingTheorem.theorems, []);

    const trust = assertSuccess("read_trust_checks", await callTool(env, "read_trust_checks", {}));
    assert.equal(trust.status, "recorded"); assert.equal(trust.checks_total, 23); assert.equal(trust.checks_failed, 0);
    assert.equal(trust.instances_failed, 0); assert.equal(trust.review.statement, "No human review yet");
    assert.deepEqual(trust.review.record_states, []);
    const trustSubject = assertSuccess("read_trust_checks", await callTool(env, "read_trust_checks", { subject: "torus:2" }));
    assert.equal(trustSubject.review.record_states.length, 12);
    assert.ok(trustSubject.review.record_states.every((entry: any) => entry.review_state === "imported_unreviewed"));
    assert.ok(trustSubject.review.record_states.some((entry: any) => entry.table === "ring" && entry.theory_id === "HZ"));
    assert.ok(trustSubject.review.record_states.some((entry: any) => entry.table === "steenrod_module" && entry.theory_id === "HF_2"));

    const families = assertSuccess("list_families", await callTool(env, "list_families", {}));
    assert.equal(families.families.length, 19);
    assert.equal(families.families[0].id, "connected_sum_3manifold");
    assert.equal(families.families[0].canonical_url, "https://homology-db.homology-db.workers.dev/spaces/family/connected_sum_3manifold/");
    const familyPage = assertSuccess("list_families", await callTool(env, "list_families", { limit: 5, offset: 3 }));
    assert.equal(familyPage.limit, 5); assert.equal(familyPage.offset, 3); assert.equal(familyPage.has_more, true);

    const evidence = assertSuccess("expand_evidence", await callTool(env, "expand_evidence", { subject: "torus:2" }));
    assert.equal(evidence.scope, "space"); assert.ok(evidence.citations.length > 0);
    assert.equal(evidence.computations.length, 12); assert.ok(evidence.derivations.length > 0);
    assert.ok(evidence.source_locators.length > 0); assert.ok(evidence.homotopy_evidence !== null);
    assert.equal(evidence.snapshot.spaces, 212); assert.ok(evidence.snapshot.corpus_sha256);
    assert.deepEqual(evidence.unavailable, []);
    const filtered = assertSuccess("expand_evidence", await callTool(env, "expand_evidence", {
      subject: "torus:2", scope: "groups", theory_id: "HZ", variant: "cohomology",
    }));
    assert.equal(filtered.scope, "groups");
    assert.ok(filtered.derivations.every((entry: any) => entry.theory_id === "HZ" && entry.variant === "cohomology"));
    const noHomotopy = assertSuccess("expand_evidence", await callTool(env, "expand_evidence", { subject: "complex_projective_space:infinity" }));
    assert.equal(noHomotopy.homotopy_evidence, null); assert.ok(noHomotopy.unavailable.includes("homotopy_evidence"));
  });
});

test("invalid tool arguments return structured error envelopes with domain codes", { skip }, async () => {
  await withDb(async (env) => {
    assertDomainError(await callTool(env, "read_groups", { subject: "torus:2", theory_id: "HZ", variant: "cohomology" }), "invalid_arguments");
    assertDomainError(await callTool(env, "read_groups", {
      subject: "torus:2", theory_id: "HZ", variant: "cohomology", degrees: Array.from({ length: 21 }, (_, index) => index),
    }), "invalid_arguments");
    assertDomainError(await callTool(env, "read_groups", { subject: "torus:2", theory_id: "HX", variant: "cohomology", degree: 1 }), "theory_not_found");
    assertDomainError(await callTool(env, "read_steenrod", { subject: "torus:2", theory_id: "HZ", variant: "cohomology", degree: 0 }), "theory_not_found");
    assertDomainError(await callTool(env, "read_characteristic_classes", { subject: "torus:2", theory_id: "HF_3", variant: "cohomology", degree: 0 }), "theory_not_found");
    assertDomainError(await callTool(env, "read_groups", { subject: "torus:2", theory_id: "HZ", variant: "both", degree: 1 }), "invalid_arguments");
    assertDomainError(await callTool(env, "search_spaces", { limit: 201 }), "invalid_arguments");
    assertDomainError(await callTool(env, "read_groups", { subject: "nope", theory_id: "HZ", variant: "homology", degree: 1 }), "subject_not_found");
    assertDomainError(await callTool(env, "read_theorems", { theorem_id: "Bad Id" }), "invalid_arguments");
    assertDomainError(await callTool(env, "query_spaces", { conditions: [] }), "invalid_arguments");
    assertDomainError(await callTool(env, "query_spaces", {
      conditions: [{ kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 1 }],
    }), "invalid_arguments");
    assertDomainError(await callTool(env, "query_spaces", {
      conditions: [{ kind: "homotopy", degree: 1, state: "group", group_id: "abelian:1:1" }],
    }), "invalid_arguments");
  });
});

test("ambiguous subjects, malformed JSON and the byte cap through the tool boundary", async () => {
  const mem = new DatabaseSync(":memory:");
  try {
    mem.exec(`
      CREATE TABLE spaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL);
      CREATE TABLE space_metadata (space_id TEXT PRIMARY KEY, slug TEXT NOT NULL, name_tex TEXT,
        normalized_name TEXT NOT NULL, summary TEXT, family TEXT, family_label TEXT, topological_type TEXT, dimension INTEGER);
      CREATE TABLE space_tags (space_id TEXT NOT NULL, position INTEGER NOT NULL, tag TEXT NOT NULL);
      CREATE TABLE space_aliases (space_id TEXT NOT NULL, position INTEGER NOT NULL, alias TEXT NOT NULL, normalized_alias TEXT NOT NULL);
      INSERT INTO spaces VALUES ('dup:b', 'Same Name', 'finite'), ('dup:a', 'Same Name', 'finite');
      INSERT INTO space_metadata VALUES
        ('dup:b', 'dup-b', NULL, 'same name', NULL, NULL, NULL, NULL, NULL),
        ('dup:a', 'dup-a', NULL, 'same name', NULL, NULL, NULL, NULL, NULL);
    `);
    const env = { DB: wrapSqlite(mem), FEEDBACK_DB: fakeFeedback().db } as Env;
    const resolved = await callTool(env, "resolve_subject", { query: "  same   name " });
    const ambiguous = assertSuccess("resolve_subject", resolved);
    assert.equal(ambiguous.status, "ambiguous");
    assert.deepEqual(ambiguous.candidates.map((entry: any) => entry.id), ["dup:a", "dup:b"]);
    const error = assertDomainError(await callTool(env, "read_coverage", { subject: "same name" }), "subject_ambiguous");
    assert.deepEqual((error.error.details.candidates as any[]).map((entry) => entry.id), ["dup:a", "dup:b"]);

    const malformed = await worker.fetch(rawRequest("{not json"), env);
    assert.equal(malformed.status, 400);
    assert.equal(malformed.headers.get("cache-control"), "no-store");
  } finally {
    mem.close();
  }

  const huge = "x".repeat(270000);
  const hugeRow = {
    id: "big:1", name: huge, kind: "finite", name_tex: null, slug: "big-1", summary: null,
    family: null, family_label: null, topological_type: null, dimension: null, tags: "[]",
  };
  const fakeDb = (rows: unknown[]) => ({
    prepare() {
      return { bind() { return { async all() { return { results: rows, meta: { rows_read: rows.length } }; } }; } };
    },
  });
  const singleEnv = { DB: fakeDb([hugeRow]), FEEDBACK_DB: fakeFeedback().db } as unknown as Env;
  const tooLarge = assertDomainError(await callTool(singleEnv, "resolve_subject", { query: "big:1" }), "response_too_large");

  assert.ok(tooLarge.error.message.includes("262144"));
  const twoRows = [
    { ...hugeRow, id: "one", name: "a".repeat(120000), slug: "one" },
    { ...hugeRow, id: "two", name: "b".repeat(120000), slug: "two" },
  ];
  const listEnv = { DB: fakeDb(twoRows), FEEDBACK_DB: fakeFeedback().db } as unknown as Env;
  const truncated = assertSuccess("search_spaces", await callTool(listEnv, "search_spaces", {}));
  assert.equal(truncated.results.length, 1);
  assert.equal(truncated.truncated, true); assert.equal(truncated.has_more, true); assert.equal(truncated.next_offset, 1);
  assert.equal(truncated.truncation.reason, "byte_cap"); assert.equal(truncated.truncation.max_bytes, 262144);
  assert.equal(truncated.truncation.returned_records, 1);

  const brokenEnv = {
    DB: { prepare() { throw new Error("SQLITE_ERROR secret SQL and bound values"); } },
    FEEDBACK_DB: fakeFeedback().db,
  } as unknown as Env;
  const internal = await callTool(brokenEnv, "resolve_subject", { query: "torus:2" });
  const internalError = assertDomainError(internal, "internal_error");
  assert.equal(internalError.error.message, "Internal server error");
  assert.ok(!JSON.stringify(internal.result).includes("SQLITE"));
  assert.ok(!JSON.stringify(internal.result).includes("bound values"));
});
