import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { encodeCondition, parseCondition } from "../lib/conditions.ts";
import { EXAMPLE_QUERIES } from "../lib/examples.ts";
import { buildQuery } from "../worker/index.ts";

const DATABASE = "/tmp/homology-db-v01.sqlite3";
const HAVE_DATABASE = existsSync(DATABASE);

type Row = { id: string };

function rowsFor(conditions: (typeof EXAMPLE_QUERIES)[number]["conditions"]): Row[] {
  const db = new DatabaseSync(DATABASE);
  try {
    const { sql, params } = buildQuery(conditions, 200);
    return db.prepare(sql).all(...(params as (string | number)[])) as Row[];
  } finally {
    db.close();
  }
}

test("every example is a real multi-part query that round-trips", () => {
  for (const example of EXAMPLE_QUERIES) {
    assert.ok(example.conditions.length >= 2, `${example.label}: not multi-part`);
    for (const condition of example.conditions) {
      assert.deepEqual(
        parseCondition(encodeCondition(condition)),
        condition,
        `${example.label}: ${encodeCondition(condition)}`,
      );
    }
    const keys = new Set(example.conditions.map(encodeCondition));
    assert.equal(keys.size, example.conditions.length, `${example.label}: duplicate`);
  }
});

test(
  "every example finds spaces in the loaded corpus",
  { skip: HAVE_DATABASE ? false : "no /tmp/homology-db-v01.sqlite3; run the importer" },
  () => {
    for (const example of EXAMPLE_QUERIES) {
      const rows = rowsFor(example.conditions);
      assert.ok(rows.length > 0, `${example.label} found nothing`);
    }
  },
);

test(
  "the Sq² example finds the whole real projective family",
  { skip: HAVE_DATABASE ? false : "no /tmp/homology-db-v01.sqlite3; run the importer" },
  () => {
    const example = EXAMPLE_QUERIES.find((entry) =>
      entry.label.startsWith("Z/2 in H²"),
    );
    assert.ok(example, "example missing");
    const ids = rowsFor(example.conditions).map((row) => row.id).sort();
    assert.deepEqual(ids, [
      "real_projective_space:10",
      "real_projective_space:4",
      "real_projective_space:5",
      "real_projective_space:6",
      "real_projective_space:7",
      "real_projective_space:8",
      "real_projective_space:9",
      "real_projective_space:infinity",
    ]);
  },
);
