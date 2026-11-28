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
  assert.match(sql, /json_array_length\(a\.terms\) > 0/);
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

test("parseFilters ignores conditions that cannot mean anything", () => {
  assert.equal(parseFilters(url("torsion_multiple_of=0")).torsion_multiple_of, undefined);
  assert.equal(parseFilters(url("torsion_multiple_of=-3")).torsion_multiple_of, undefined);
  assert.equal(parseFilters(url("sq_power=0")).sq_power, undefined);
  // A source degree without an exponent is not a Steenrod condition.
  assert.equal(parseFilters(url("sq_degree=2")).sq_degree, undefined);
  assert.equal(parseFilters(url("sq_power=2&sq_degree=2")).sq_degree, 2);
});

test("buildQuery uses a total order and a semantic non-zero test", () => {
  const { sql } = buildQuery({ sq_power: 2, limit: 5 });
  assert.match(sql, /json_array_length\(a\.terms\) > 0/);
  assert.doesNotMatch(sql, /a\.terms <> '\[\]'/);
  assert.match(sql, /ORDER BY s\.name, s\.id/);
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

// A group filter that does not mention `degree` still has to describe a group row,
// so the join is forced and the subqueries are correlated to that row. Before this,
// "degree 1" and "2-torsion" were answered independently and RP^2 came back for
// `theory=HZ&variant=cohomology&degree_min=1&degree_max=1&torsion_multiple_of=2`,
// because its 2-torsion sits in degree 2.
test("torsion and vanishing filters force the join and correlate to one row", () => {
  const torsion = buildQuery({ torsion_multiple_of: 2, limit: 10 });
  assert.match(torsion.sql, /JOIN groups g ON g\.space_id = s\.id/);
  assert.match(torsion.sql, /t\.space_id = g\.space_id/);
  assert.match(torsion.sql, /t\.theory_id = g\.theory_id/);
  assert.match(torsion.sql, /t\.variant = g\.variant/);
  assert.match(torsion.sql, /t\.degree = g\.degree/);
  assert.deepEqual(torsion.params, [2, 10]);

  const vanish = buildQuery({ vanishes_above: 3, limit: 10 });
  assert.match(vanish.sql, /JOIN groups g ON g\.space_id = s\.id/);
  assert.match(vanish.sql, /c\.space_id = g\.space_id/);
  assert.match(vanish.sql, /c\.theory_id = g\.theory_id/);
  assert.match(vanish.sql, /c\.variant = g\.variant/);
  assert.match(vanish.sql, /c\.aspect = 'groups'/);
  assert.match(vanish.sql, /c\.kind = 'vanishes_above'/);
  assert.deepEqual(vanish.params, [3, 10]);
});

// One predicate cannot be answered by a degree-1 group while another is answered by
// a degree-2 torsion row: both name `g`.
test("degree and torsion predicates describe the same group", () => {
  const { sql, params } = buildQuery({
    theory: "HZ",
    variant: "cohomology",
    degree_min: 1,
    degree_max: 1,
    torsion_multiple_of: 2,
    limit: 10,
  });
  assert.match(sql, /g\.theory_id = \? AND g\.variant = \?/);
  assert.match(sql, /g\.degree >= \? AND g\.degree <= \?/);
  assert.match(sql, /t\.degree = g\.degree/);
  assert.match(sql, /FROM group_torsion t WHERE t\.space_id = g\.space_id/);
  assert.doesNotMatch(sql, /FROM group_torsion t WHERE t\.space_id = s\.id/);
  assert.deepEqual(params, ["HZ", "cohomology", 1, 1, 2, 10]);
});

// `has` names a structure record, and a record belongs to a theory: with HZ chosen,
// an HF_2-only ring must not satisfy the filter. Without a theory, any theory's
// record will do.
test("has=ring and has=steenrod follow the selected theory", () => {
  const hzRing = buildQuery({ theory: "HZ", has: "ring", limit: 10 });
  assert.match(hzRing.sql, /r\.theory_id = g\.theory_id/);
  assert.deepEqual(hzRing.params, ["HZ", 10]);

  const hzSteenrod = buildQuery({ theory: "HZ", has: "steenrod", limit: 10 });
  assert.match(hzSteenrod.sql, /m\.theory_id = g\.theory_id/);
  assert.deepEqual(hzSteenrod.params, ["HZ", 10]);

  const anyRing = buildQuery({ has: "ring", limit: 10 });
  assert.doesNotMatch(anyRing.sql, /r\.theory_id/);
  assert.deepEqual(anyRing.params, [10]);

  const anySteenrod = buildQuery({ has: "steenrod", limit: 10 });
  assert.doesNotMatch(anySteenrod.sql, /m\.theory_id/);
  assert.deepEqual(anySteenrod.params, [10]);
});

// Sq is mod-2 cohomology, stored only for HF_2, so the clause asks about the space
// and never about `g`. `variant=homology` therefore still matches: it constrains the
// homology group while the operation is checked in cohomology.
test("Steenrod filters stay space-level and ignore the group row", () => {
  const { sql, params } = buildQuery({
    theory: "HZ",
    variant: "homology",
    degree_min: 1,
    sq_power: 2,
    sq_degree: 2,
    limit: 10,
  });
  assert.match(sql, /FROM steenrod_actions a WHERE a\.space_id = s\.id/);
  assert.doesNotMatch(sql, /a\.\w+ = g\./);
  assert.doesNotMatch(sql, /a\.theory_id/);
  assert.doesNotMatch(sql, /a\.variant/);
  assert.deepEqual(params, ["HZ", "homology", 1, 2, 2, 10]);
});

test("parseFilters keeps a variant alongside an Sq filter", () => {
  const filters = parseFilters(url("variant=homology&theory=HZ&sq_power=2"));
  assert.equal(filters.variant, "homology");
  assert.equal(filters.theory, "HZ");
  assert.equal(filters.sq_power, 2);
});

