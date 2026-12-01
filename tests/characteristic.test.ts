import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import test from "node:test";
import { DatabaseSync } from "node:sqlite";
import { buildQuery } from "../worker/index.ts";
import type { Condition } from "../lib/conditions.ts";

const DATABASE = "/tmp/homology-db-v01.sqlite3";
const HAVE_DATABASE = existsSync(DATABASE);

function ids(conditions: Condition[]): string[] {
  const db = new DatabaseSync(DATABASE);
  try {
    const { sql, params } = buildQuery(conditions, 1000);
    return (db.prepare(sql).all(...(params as (string | number)[])) as { id: string }[])
      .map((row) => row.id);
  } finally {
    db.close();
  }
}

const zero: Condition = {
  kind: "characteristic", field: "w", degree: 2, state: "zero",
};
const nonzero: Condition = { ...zero, state: "nonzero" };

test(
  "w2 zero and non-zero partition exactly the recorded spaces",
  { skip: HAVE_DATABASE ? false : "no /tmp/homology-db-v01.sqlite3; run the importer" },
  () => {
    const zeroIds = ids([zero]);
    const nonzeroIds = ids([nonzero]);
    assert.ok(zeroIds.length > 0, "no stored zeros");
    assert.ok(nonzeroIds.length > 0, "no stored non-zeros");

    const overlap = zeroIds.filter((id) => nonzeroIds.includes(id));
    assert.deepEqual(overlap, [], "a space matched both states");

    const db = new DatabaseSync(DATABASE);
    const recorded = (
      db
        .prepare(
          "SELECT DISTINCT space_id FROM characteristic_classes " +
            "WHERE kind = 'stiefel_whitney' AND degree = 2",
        )
        .all() as { space_id: string }[]
    ).map((row) => row.space_id);
    db.close();

    assert.deepEqual(
      [...zeroIds, ...nonzeroIds].sort(),
      recorded.sort(),
      "the states do not cover every recorded space",
    );
  },
);
