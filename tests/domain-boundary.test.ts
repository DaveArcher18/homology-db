import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createCorpusAdapter } from "../lib/domain/adapters/corpus.ts";
import { createD1Adapter } from "../lib/domain/adapters/d1.ts";
import { createAtlasReads } from "../lib/domain/reads.ts";
import { SLOT_RULE, normalizeName, spaceCanonicalUrl } from "../lib/domain/types.ts";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ROOTS = [join(ROOT, "worker"), join(ROOT, "lib", "domain")];
const CORPUS_ADAPTER = /^lib\/domain\/adapters\/corpus[^/]*\.ts$/;
const FORBIDDEN = new RegExp([
  "^node:", "(?:^|/)corpus[^/]*$", "(?:^|/)tex(?:\\.ts)?$", "(?:^|/)derivation(?:\\.ts)?$",
  "(?:^|/)app/", "^next(?:/|$)", "^react(?:/|$)", "^react-dom(?:/|$)",
].join("|"));
function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : entry.name.endsWith(".ts") ? [full] : [];
  });
}
function importsOf(source: string): string[] {
  const found: string[] = [];
  for (const pattern of [/\bfrom\s+["']([^"']+)["']/g, /^\s*import\s+["']([^"']+)["']/gm, /\bimport\(\s*["']([^"']+)["']\s*\)/g]) {
    for (const match of source.matchAll(pattern)) found.push(match[1]);
  }
  return found;
}
test("worker and domain files avoid Node, corpus, UI and app imports outside corpus adapters", () => {
  const files = SOURCE_ROOTS.flatMap(walk);
  assert.ok(files.length > 10, "source scan found too few files");
  const violations: string[] = [];
  for (const file of files) {
    const rel = relative(ROOT, file).split(sep).join("/");
    if (CORPUS_ADAPTER.test(rel)) continue;
    for (const specifier of importsOf(readFileSync(file, "utf8"))) {
      if (FORBIDDEN.test(specifier)) violations.push(`${rel}: ${specifier}`);
    }
  }
  assert.deepEqual(violations, []);
  assert.ok(files.some((file) => relative(ROOT, file).split(sep).join("/") === "lib/domain/adapters/d1.ts"));
});
test("D1 adapter and domain exports exist", () => {
  assert.ok(existsSync(join(ROOT, "lib", "domain", "adapters", "d1.ts")));
  assert.equal(typeof createD1Adapter, "function"); assert.equal(typeof createCorpusAdapter, "function");
  assert.equal(typeof createAtlasReads, "function"); assert.equal(typeof normalizeName, "function");
  assert.equal(SLOT_RULE, "steenrod-slots/1");
  assert.equal(spaceCanonicalUrl("torus-2"), "https://homology-db.homology-db.workers.dev/spaces/torus-2/");
});
