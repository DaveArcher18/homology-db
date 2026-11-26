import assert from "node:assert/strict";
import test from "node:test";
import { buildQuery, parseFilters } from "../worker/index.ts";

const url = (query: string) => new URL(`https://example.test/api/query?${query}`);

test("parseFilters keeps known values and drops unknown ones", () => {
  const filters = parseFilters(url("theory=HF_2&variant=cohomology&sq_power=2"));
  assert.equal(filters.theory, "HF_2");
  assert.equal(filters.variant, "cohomology");
  assert.equal(filters.sq_power, 2);

  assert.equal(parseFilters(url("theory=KU")).theory, undefined);
  assert.equal(parseFilters(url("variant=reduced")).variant, undefined);
  assert.equal(parseFilters(url("has=everything")).has, undefined);
});

test("parseFilters bounds the limit to 1..200 and rounds it", () => {
  assert.equal(parseFilters(url("")).limit, 50);
  assert.equal(parseFilters(url("limit=999")).limit, 200);
  assert.equal(parseFilters(url("limit=-5")).limit, 1);
  assert.equal(parseFilters(url("limit=12.7")).limit, 13);
});

test("buildQuery binds values rather than interpolating them", () => {
  const { sql, params } = buildQuery({
    sq_power: 2,
    sq_degree: 2,
    limit: 5,
  });
  assert.match(sql, /a\.op = 'Sq'/);
  assert.match(sql, /a\.power = \?/);
  assert.match(sql, /a\.source_degree = \?/);
  assert.match(sql, /a\.terms <> '\[\]'/);
  assert.equal(params.at(-1), 5);
  assert.ok(params.includes(2));
});

test("buildQuery joins groups only when a group filter is present", () => {
  const without = buildQuery({ limit: 10 });
  assert.doesNotMatch(without.sql, /JOIN groups/);
  assert.doesNotMatch(without.sql, /WHERE/);

  const withGroup = buildQuery({ theory: "HZ", min_rank: 2, limit: 10 });
  assert.match(withGroup.sql, /JOIN groups g/);
  assert.match(withGroup.sql, /g\.theory_id = \?/);
  assert.match(withGroup.sql, /g\.rank >= \?/);
  assert.deepEqual(withGroup.params, ["HZ", 2, 10]);
});

test("buildQuery maps every filter to a predicate", () => {
  const cases: Array<[Parameters<typeof buildQuery>[0], RegExp]> = [
    [{ torsion_multiple_of: 2 }, /order_value % \? = 0/],
    [{ vanishes_above: 3 }, /c\.vanishes_above <= \?/],
    [{ has: "ring" }, /FROM rings r/],
    [{ has: "steenrod" }, /FROM steenrod_modules m/],
    [{ degree_min: 1, degree_max: 4 }, /g\.degree >= \?.*g\.degree <= \?/s],
  ];
  for (const [filters, pattern] of cases) {
    const { sql } = buildQuery({ ...filters, limit: 10 });
    assert.match(sql, pattern);
  }
});
