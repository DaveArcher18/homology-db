import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { corpusSha256 } from "../lib/corpus.ts";
import { createCorpusAdapter } from "../lib/domain/adapters/corpus.ts";
import { createD1Adapter, type D1AtlasAdapter, type D1Database } from "../lib/domain/adapters/d1.ts";
import { createAtlasReads } from "../lib/domain/reads.ts";
import type {
  AtlasAdapter, AtlasReads, ConditionInput, ReadCharacteristicClassesInput, ReadGroupsInput, ReadHomotopyInput, ReadRingInput,
} from "../lib/domain/types.ts";
const DATABASE = "/tmp/homology-db-v01.sqlite3";
const HAVE_DATABASE = existsSync(DATABASE);
const skip = HAVE_DATABASE ? false : "no /tmp/homology-db-v01.sqlite3; run the importer";
function wrap(db: DatabaseSync): D1Database {
  return {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            async all<T>() {
              const results = db.prepare(sql).all(...(params as (string | number | null)[])) as T[];
              return { results, meta: { rows_read: results.length } };
            },
          };
        },
      };
    },
  };
}
function open(): { db: DatabaseSync; adapter: D1AtlasAdapter; d1: AtlasReads; corpus: AtlasReads; corpusAdapter: AtlasAdapter } {
  const db = new DatabaseSync(DATABASE), adapter = createD1Adapter(wrap(db));
  return {
    db, adapter, d1: createAtlasReads(adapter), corpus: createAtlasReads(createCorpusAdapter()), corpusAdapter: createCorpusAdapter(),
  };
}
test("D1 resolver, search, query and rows-read tracking match corpus", { skip }, async () => {
  const { db, adapter, d1, corpus, corpusAdapter } = open();
  try {
    const space = await adapter.getSpace("torus:2");
    assert.equal(space?.canonical_url, "https://homology-db.homology-db.workers.dev/spaces/torus-2/");
    assert.equal(space?.name_tex, "T^{2}");
    assert.deepEqual(space?.tags, ["chromatic_gateway", "finite_cw", "orientable", "surface", "torsion_free"]);
    assert.deepEqual(space, await corpusAdapter.getSpace("torus:2"));
    assert.equal(await adapter.getSpace("missing:space"), null);
    const id = await d1.resolveSubject({ query: "torus:2" });
    assert.deepEqual(id, await corpus.resolveSubject({ query: "torus:2" })); assert.equal(id.status === "resolved" && id.match, "id");
    const name = await d1.resolveSubject({ query: "  2-TORUS   t^2 " });
    assert.deepEqual(name, await corpus.resolveSubject({ query: "  2-TORUS   t^2 " })); assert.equal(name.status === "resolved" && name.match, "name");
    const alias = await d1.resolveSubject({ query: "torus" });
    assert.deepEqual(alias, await corpus.resolveSubject({ query: "torus" })); assert.equal(alias.status === "resolved" && alias.match, "alias");
    assert.equal(alias.status === "resolved" && alias.space.id, "torus:2");
    assert.deepEqual(await d1.resolveSubject({ query: "torus-2" }), await corpus.resolveSubject({ query: "torus-2" }));
    for (const input of [
      { query: "sphere" }, { query: "CP^∞" }, { query: "torsion_free" },
      { family: "surface", tag: "torsion_free" }, { tag: "torsion_free", limit: 10 },
    ]) assert.deepEqual(await d1.searchSpaces(input), await corpus.searchSpaces(input));
    assert.ok((await d1.searchSpaces({ query: "sphere" })).results.some((entry) => entry.id === "sphere:2"));
    const tagged = await d1.searchSpaces({ tag: "torsion_free", limit: 20 });
    assert.ok(tagged.results.length > 0 && tagged.results.every((entry) => entry.tags.includes("torsion_free")));
    const family = await d1.searchSpaces({ family: "surface", limit: 20 });
    assert.ok(family.results.length > 0 && family.results.every((entry) => entry.family === "surface"));
    const conditionCases: ConditionInput[][] = [
      [{ kind: "group", coefficient: "F2", variant: "cohomology", degree: 1, rank: 2, orders: [] }],
      [{ kind: "characteristic", field: "w", degree: 2, state: "zero" }],
      [{ kind: "homotopy", degree: 2, state: "nfg", group_id: null }],
    ];
    for (const conditions of conditionCases) {
      const result = await d1.querySpaces({ conditions, limit: 5 });
      assert.deepEqual(result, await corpus.querySpaces({ conditions, limit: 5 }));
      assert.ok(result.results.every((entry) => entry.canonical_url.endsWith("/")));
    }
    adapter.resetRowsRead(); assert.equal(adapter.rowsRead(), 0);
    await adapter.getSpace("torus:2"); assert.equal(adapter.rowsRead(), 1);
    await adapter.getSpace("missing:space"); await adapter.getSpace("sphere:2"); assert.equal(adapter.rowsRead(), 2);
    adapter.resetRowsRead(); await adapter.searchSpaces({ query: null, family: "surface", tag: null, limit: 5, offset: 0 });
    assert.ok(adapter.rowsRead() > 0); adapter.resetRowsRead(); assert.equal(adapter.rowsRead(), 0);
  } finally {
    db.close();
  }
  const mem = new DatabaseSync(":memory:");
  try {
    mem.exec(`
      CREATE TABLE spaces (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL);
      CREATE TABLE space_metadata (space_id TEXT PRIMARY KEY, slug TEXT NOT NULL, name_tex TEXT,
        normalized_name TEXT NOT NULL, summary TEXT, family TEXT, family_label TEXT,
        topological_type TEXT, dimension INTEGER);
      CREATE TABLE space_tags (space_id TEXT NOT NULL, position INTEGER NOT NULL, tag TEXT NOT NULL);
      CREATE TABLE space_aliases (space_id TEXT NOT NULL, position INTEGER NOT NULL,
        alias TEXT NOT NULL, normalized_alias TEXT NOT NULL);
      INSERT INTO spaces VALUES ('dup:b', 'Same Name', 'finite'), ('dup:a', 'Same Name', 'finite');
      INSERT INTO space_metadata VALUES
        ('dup:b', 'dup-b', NULL, 'same name', NULL, NULL, NULL, NULL, NULL),
        ('dup:a', 'dup-a', NULL, 'same name', NULL, NULL, NULL, NULL, NULL);
    `);
    const ambiguous = await createAtlasReads(createD1Adapter(wrap(mem))).resolveSubject({ query: "  same   name " });
    assert.equal(ambiguous.status, "ambiguous");
    if (ambiguous.status === "ambiguous") assert.deepEqual(ambiguous.candidates.map((entry) => entry.id), ["dup:a", "dup:b"]);
  } finally {
    mem.close();
  }
});
test("D1 groups and coverage match corpus statuses including periodic CP∞", { skip }, async () => {
  const { db, adapter, d1, corpus } = open();
  try {
    const groupCases: ReadGroupsInput[] = [
      { subject: "torus:2", theory_id: "HZ", variant: "cohomology", degree: 1 },
      { subject: "sphere:2", theory_id: "HZ", variant: "homology", degree: 3 },
      { subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "homology", degree: 22 },
    ];
    for (const input of groupCases) assert.deepEqual(await d1.readGroups(input), await corpus.readGroups(input));
    const recorded = await d1.readGroups({ subject: "torus:2", theory_id: "HZ", variant: "cohomology", degree: 1 });
    assert.equal(recorded.coverage?.kind, "vanishes_above");
    assert.deepEqual(recorded.degrees, [{ degree: 1, status: "recorded", group: { rank: 2, torsion: [] } }]);
    const zero = await d1.readGroups({ subject: "sphere:2", theory_id: "HZ", variant: "homology", degree: 3 });
    assert.deepEqual(zero.degrees, [{ degree: 3, status: "known_zero_by_coverage", group: { rank: 0, torsion: [] } }]);
    const periodic = await d1.readGroups({ subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "homology", degree: 22 });
    assert.equal(periodic.coverage?.kind, "periodic");
    assert.deepEqual(periodic.degrees, [{
      degree: 22, status: "derived_periodic", group: { rank: 1, torsion: [] },
      derivation: { rule: "periodic coverage: period 2 after degree 20", source_degree: 20 },
    }]);
    const coverage = await d1.readCoverage({ subject: "torus:2", theory_id: "HZ", variant: "homology", aspect: "groups" });
    assert.deepEqual(coverage, await corpus.readCoverage({ subject: "torus:2", theory_id: "HZ", variant: "homology", aspect: "groups" }));
    assert.equal(coverage.status, "recorded"); assert.equal(coverage.coverage.length, 1);
    const filtered = await adapter.listCoverage("torus:2", { theory_id: "HF_2", variant: "cohomology", aspect: "steenrod_module" });
    assert.deepEqual(filtered, [{
      theory_id: "HF_2", variant: "cohomology", aspect: "steenrod_module", kind: "vanishes_above",
      through_degree: 2, vanishes_above: 3, period: null, detail: "Complete for this finite CW space; zero above degree 2.",
    }]);
  } finally {
    db.close();
  }
});
test("D1 homotopy matches corpus for transformed, named, nfg and missing degrees", { skip }, async () => {
  const { db, d1, corpus } = open();
  try {
    const homotopyCases: ReadHomotopyInput[] = [
      { subject: "torus:2", degrees: [1, 2, 30] },
      { subject: "chessboard_complex:3:3", degree: 1 },
      { subject: "connected_sum:l31-sum-l31", degree: 2 },
    ];
    for (const input of homotopyCases) assert.deepEqual(await d1.readHomotopy(input), await corpus.readHomotopy(input));
    const torus = await d1.readHomotopy({ subject: "torus:2", degrees: [1, 2, 30] });
    assert.equal(torus.coverage, null); assert.equal(torus.record?.route_kind, "vanishing");
    assert.equal(torus.record?.theorem_id, "covering-maps"); assert.equal(torus.pi1?.outcome, "nontrivial");
    assert.deepEqual(torus.pi1?.abelianization, { free_rank: 2, torsion: [] });
    const byDegree = new Map(torus.degrees.map((entry) => [entry.degree, entry]));
    assert.equal(byDegree.get(1)?.status, "known_by_theorem"); assert.equal(byDegree.get(1)?.group?.kind, "abelian");
    assert.equal(byDegree.get(2)?.status, "vanishing_by_theorem");
    assert.equal(byDegree.get(30)?.status, "unknown_not_asserted"); assert.equal(byDegree.get(30)?.group, null);
    assert.equal(byDegree.get(30)?.reason, null); assert.ok(torus.homotopy_coverage.theorem_degrees.includes(2));
    const named = (await d1.readHomotopy({ subject: "chessboard_complex:3:3", degree: 1 })).degrees[0];
    assert.equal(named.status, "known_by_theorem"); assert.equal(named.group?.kind, "presentation");
    if (named.group?.kind === "presentation") { assert.equal(named.group.generators.length, 4); assert.deepEqual(named.group.relations, []); }
    const nfg = (await d1.readHomotopy({ subject: "connected_sum:l31-sum-l31", degree: 2 })).degrees[0];
    assert.equal(nfg.status, "not_finitely_generated"); assert.equal(nfg.group, null);
  } finally {
    db.close();
  }
});
test("D1 rings, Steenrod slots and characteristic classes match corpus", { skip }, async () => {
  const { db, adapter, d1, corpus, corpusAdapter } = open();
  try {
    const ringCases: ReadRingInput[] = [
      { subject: "sphere:2", theory_id: "HZ", variant: "cohomology" },
      { subject: "connected_sum:s2-twist-s1-sum-20", theory_id: "HF_2", variant: "cohomology" },
      { subject: "complex_projective_space:infinity", theory_id: "HZ", variant: "cohomology", products_limit: 5, products_offset: 5 },
    ];
    for (const input of ringCases) assert.deepEqual(await d1.readRing(input), await corpus.readRing(input));
    const sphereRing = await d1.readRing({ subject: "sphere:2", theory_id: "HZ", variant: "cohomology" });
    assert.equal(sphereRing.ring?.multiplication_complete, true); assert.equal(sphereRing.ring?.omitted_products, "zero");
    assert.equal(sphereRing.ring?.products_total, 3);
    assert.deepEqual(sphereRing.ring?.generators, [{ degree: 0, position: 1, label: "1" }, { degree: 2, position: 1, label: "x2" }]);
    const incomplete = await d1.readRing({ subject: "connected_sum:s2-twist-s1-sum-20", theory_id: "HF_2", variant: "cohomology" });
    assert.equal(incomplete.ring?.multiplication_complete, false); assert.equal(incomplete.ring?.omitted_products, "unknown");
    for (const degree of [0, 1, 2, 3]) {
      const input = { subject: "sphere:2", theory_id: "HF_2", variant: "cohomology", op: "Sq", power: 1, degree } as const;
      assert.deepEqual(await d1.readSteenrod({ ...input }), await corpus.readSteenrod({ ...input }));
    }
    const steenrodBase = { subject: "sphere:2", theory_id: "HF_2" as const, variant: "cohomology" as const, op: "Sq" as const, power: 1 };
    const zeroByDegree = await d1.readSteenrod({ ...steenrodBase, degree: 0 });
    assert.equal(zeroByDegree.slots[0].status, "known_zero_by_degree"); assert.equal(zeroByDegree.slots[0].ledger_status, "zero_by_degree");
    assert.match(zeroByDegree.slots[0].reason ?? "", /instability/);
    const recorded = await d1.readSteenrod({ ...steenrodBase, degree: 1 });
    assert.equal(recorded.slots[0].status, "recorded"); assert.equal(recorded.slots[0].ledger_status, "computed");
    assert.deepEqual(recorded.slots[0].sources, []);
    const unknown = await d1.readSteenrod({ ...steenrodBase, degree: 2 });
    assert.equal(unknown.slots[0].status, "unknown_not_asserted"); assert.equal(unknown.slots[0].target_degree, null);
    assert.equal(unknown.slots[0].sources, null);
    const coverageZero = await d1.readSteenrod({ ...steenrodBase, degree: 3 });
    assert.equal(coverageZero.slots[0].status, "known_zero_by_coverage"); assert.equal(coverageZero.slots[0].ledger_status, null);
    assert.equal(coverageZero.slots[0].image_zero, true);
    assert.deepEqual(await adapter.readSteenrod("point", "HF_2"), { slot_rule: "steenrod-slots/1", slots: [], sources: [] });
    assert.deepEqual(await adapter.readSteenrod("point", "HF_2"), await corpusAdapter.readSteenrod("point", "HF_2"));
    assert.equal(await adapter.readSteenrod("missing:space", "HF_2"), null);
    const classCases: ReadCharacteristicClassesInput[] = [
      { subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degrees: [0, 1] },
      { subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degree: 9 },
    ];
    for (const input of classCases) assert.deepEqual(await d1.readCharacteristicClasses(input), await corpus.readCharacteristicClasses(input));
    const classes = await d1.readCharacteristicClasses({ subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degrees: [0, 1] });
    const wu0 = classes.classes.find((entry) => entry.kind === "wu" && entry.degree === 0);
    assert.equal(wu0?.zero, false); assert.deepEqual(wu0?.terms, [{ position: 1, label: "1", coefficient: "1" }]);
    assert.equal((await d1.readCharacteristicClasses({ subject: "torus:2", theory_id: "HF_2", variant: "cohomology", degree: 9 })).status, "unknown_not_asserted");
  } finally {
    db.close();
  }
});
test("D1 theorems, families, trust checks, meta and review states", { skip }, async () => {
  const { db, adapter, d1, corpus } = open();
  try {
    assert.deepEqual(await d1.readTheorems({}), await corpus.readTheorems({}));
    const theorems = await d1.readTheorems({});
    assert.equal(theorems.status, "recorded"); assert.equal(theorems.theorems.length, 8);
    const projective = await d1.readTheorems({ theorem_id: "projective-rule" });
    assert.equal(projective.theorems.length, 1);
    assert.equal(projective.theorems[0].applied_to.filter((entry) => entry.relation === "derived_rule").length, 14);
    const applied = projective.theorems[0].applied_to.map((entry) => `${entry.space.id}|${entry.relation}`);
    assert.deepEqual(applied, [...applied].sort());
    assert.equal((await d1.readTheorems({ theorem_id: "missing" })).status, "unknown_not_asserted");
    assert.deepEqual(await d1.listFamilies({}), await corpus.listFamilies({}));
    assert.deepEqual(await d1.listFamilies({ limit: 5, offset: 3 }), await corpus.listFamilies({ limit: 5, offset: 3 }));
    const families = await d1.listFamilies({});
    assert.equal(families.families.length, 19); assert.equal(families.families[0].id, "connected_sum_3manifold");
    const checks = await adapter.getTrustChecks();
    assert.ok(checks !== null); assert.equal(checks.length, 23);
    assert.ok(checks.every((entry) => entry.group.length > 0 && entry.description.length > 0));
    const trust = await d1.readTrustChecks({});
    assert.equal(trust.status, "recorded"); assert.equal(trust.checks_total, 23); assert.equal(trust.checks_failed, 0);
    assert.equal(trust.checks.length, 23);
    assert.equal(trust.instances_passed, checks.reduce((sum, entry) => sum + entry.instances_passed, 0));
    assert.equal(trust.canonical_url, "https://homology-db.homology-db.workers.dev/trust/");
    assert.equal(trust.review.statement, "No human review yet");
    const meta = await adapter.getMeta();
    assert.equal(meta.corpus_sha256, corpusSha256()); assert.equal(meta.schema_version, "0.2");
    assert.equal(meta.projection_version, "mcp-projection/1"); assert.equal(meta.spaces, 212);
    assert.ok(typeof meta.loaded_at === "string" && meta.loaded_at.length > 0);
    const subjectTrust = await d1.readTrustChecks({ subject: "torus:2" });
    assert.equal(subjectTrust.review.record_states.length, 12);
    assert.ok(subjectTrust.review.record_states.every((entry) => entry.review_state === "imported_unreviewed"));
    assert.deepEqual(await adapter.getReviewStates("torus:2"), await createCorpusAdapter().getReviewStates("torus:2"));
  } finally {
    db.close();
  }
});
test("D1 evidence matches corpus data and fills projection-only homotopy model metadata", { skip }, async () => {
  const { db, adapter, d1, corpusAdapter } = open();
  try {
    for (const id of ["torus:2", "matching_complex:7", "complex_projective_space:infinity"]) {
      assert.deepEqual(await adapter.readEvidence(id), await corpusAdapter.readEvidence(id));
    }
    const torus = await d1.expandEvidence({ subject: "torus:2" });
    assert.equal(torus.scope, "space"); assert.ok(torus.summary && torus.citations.length > 0);
    assert.equal(torus.citations[0].role, "model_and_homology");
    assert.equal(torus.citations[0].locator, "Examples 0.8 and 2.36-2.37, cell structures and cellular homology");
    assert.equal(torus.computations.length, 12); assert.ok(torus.derivations.length > 0); assert.ok(torus.source_locators.length > 0);
    assert.ok(torus.homotopy_evidence !== null && torus.homotopy_evidence.route !== null);
    assert.equal(torus.homotopy_evidence.model, null); assert.deepEqual(torus.unavailable, []);
    assert.equal(torus.snapshot.corpus_sha256, corpusSha256());
    assert.equal(torus.snapshot.projection_version, "mcp-projection/1"); assert.equal(torus.snapshot.spaces, 212);
    const model = await d1.expandEvidence({ subject: "matching_complex:7" });
    assert.deepEqual(model.homotopy_evidence?.model, {
      r: 62, q: 3, facets_sha256: "4640fc157c2272d189e72565e2586c1eb4c5fb70cbf4abc15c8f702ec5ee9f84",
    });
    const filtered = await d1.expandEvidence({ subject: "torus:2", scope: "groups", theory_id: "HZ", variant: "cohomology" });
    assert.equal(filtered.scope, "groups"); assert.ok(filtered.derivations.length > 0);
    assert.ok(filtered.derivations.every((entry) => entry.theory_id === "HZ" && entry.variant === "cohomology"));
    const noHomotopy = await d1.expandEvidence({ subject: "complex_projective_space:infinity" });
    assert.equal(noHomotopy.homotopy_evidence, null); assert.ok(noHomotopy.unavailable.includes("homotopy_evidence"));
  } finally {
    db.close();
  }
});
