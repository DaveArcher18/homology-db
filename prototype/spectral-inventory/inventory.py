#!/usr/bin/env python3
"""Deterministic inventory of corpus cohomology-tables records for spectral sequences.

Missing and unknown values are counted separately from zero; standard library only.
"""
from __future__ import annotations

import collections
import json
from pathlib import Path

PRIMES = (2, 3, 5, 7, 11)
QUOTIENT = "corpus/cohomology-tables-v1/spaces"
ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / QUOTIENT
def median(values):
    values = sorted(values)
    if not values:
        return None
    mid = len(values) // 2
    if len(values) % 2:
        return values[mid]
    total = values[mid - 1] + values[mid]
    return total // 2 if total % 2 == 0 else total / 2

def number(value):
    if value is None:
        return "missing"
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)
def joined(counts, order=None):
    keys = sorted(counts, key=str) if order is None else order
    return ", ".join(f"{key}={counts[key]}" for key in keys if counts[key])
def provenance(record):
    if not record:
        return "missing"
    status = record.get("status")
    engine = (record.get("computation") or {}).get("engine")
    if engine == "FpKernel" and status == "computed":
        return "upstream_computed"
    if engine == "derived:projective" and status == "derived":
        return "derived_projective"
    return f"other:{engine}/{status}"
def cohomology(space, prime):
    section = (space.get("theories") or {}).get(f"HF_{prime}")
    if section is None:
        return {"state": "missing_theory"}
    block = section.get("cohomology")
    if block is None:
        return {"state": "missing_cohomology"}
    degrees = block.get("degrees")
    if degrees is None:
        return {"state": "missing_degrees"}
    ranks, unknown = {}, 0
    for entry in degrees:
        degree, rank = entry.get("degree"), entry.get("rank")
        valid = (isinstance(rank, int) and not isinstance(rank, bool) and rank >= 0)
        if degree is None or not valid:
            unknown += 1
            if degree is not None:
                ranks[degree] = None
        else:
            ranks[degree] = rank
    known = [value for value in ranks.values() if value is not None]
    return {
        "state": "present",
        "ranks": ranks,
        "unknown_ranks": unknown,
        "total": None if unknown else sum(known),
        "max_degree": max(ranks) if ranks else None,
        "max_degree_rank": max(known) if known else None,
        "complete_flag": block.get("complete"),
    }
def expected_slots(prime, top):
    if top is None:
        return None
    keys = []
    if prime == 2:
        for power in range(1, top + 1):
            keys += [("Sq", power, source) for source in range(top - power + 1)]
    else:
        keys += [("beta", None, source) for source in range(top)]
        power = 1
        while 2 * power * (prime - 1) <= top:
            span = 2 * power * (prime - 1)
            keys += [("P", power, source) for source in range(top - span + 1)]
            power += 1
    return keys
def inspect_keys(record, ranks, keys, extra=None):
    slot_map = {
        (slot.get("op"), slot.get("k"), slot.get("degree")): slot
        for slot in record.get("slots") or []
    }
    op_map = collections.defaultdict(list)
    for operation in record.get("operations") or []:
        if isinstance(operation, list) and len(operation) >= 6:
            op, power, source, _pos, image, coeffs = operation[:6]
            op_map[(op, power, source)].append((image, coeffs))
    missing = unknown_status = inconsistent = unknown_rank = 0
    for key in keys:
        slot = slot_map.get(key)
        if slot is None:
            missing += 1
            continue
        status = slot.get("status")
        entries = op_map.get(key, [])
        if status == "computed":
            rank = ranks.get(key[2]) if ranks is not None else None
            if rank is None:
                unknown_rank += 1
            else:
                inconsistent += len(entries) != rank
                for image, coeffs in entries:
                    target = ranks.get(image) if ranks is not None else None
                    if target is None:
                        unknown_rank += 1
                    elif len(coeffs) != target:
                        inconsistent += 1
        elif status == "zero_by_degree":
            inconsistent += bool(entries)
        else:
            unknown_status += 1
    expected = set(keys)
    extra_count = 0
    if extra is not None:
        extra_count = sum(
            1 for key in op_map if key not in expected and extra(key)
        ) + sum(1 for key in slot_map if key not in expected and extra(key))
    complete = not (missing or unknown_status or inconsistent or unknown_rank or extra_count)
    return {
        "complete": complete,
        "missing_slots": missing,
        "unknown_status": unknown_status,
        "inconsistent_entries": inconsistent,
        "unknown_rank": unknown_rank,
        "extra": extra_count,
    }

def analyze(space, prime):
    record = (space.get("steenrod") or {}).get(str(prime))
    coh = cohomology(space, prime)
    item = {
        "slug": space.get("slug"),
        "record": record,
        "record_present": record is not None,
        "provenance": provenance(record),
        "status": record.get("status") if record else None,
        "cohomology": coh,
        "coverage": space.get("coverage") or {},
        "coverage_kind": (space.get("coverage") or {}).get("kind"),
        "catalogue_source": space.get("catalogue_source"),
        "slot_status": collections.Counter(),
        "slot_count": 0,
        "expected_slot_count": None,
        "operation_count": 0,
        "operations": [],
        "nonzero_target": None,
    }
    if record is None:
        item["action"] = {"complete": False, "missing_slots": None}
        item["target"] = {"complete": False, "missing_slots": None}
        return item
    ranks = coh.get("ranks") if coh["state"] == "present" else None
    top = coh.get("max_degree") if coh["state"] == "present" else None
    slots = record.get("slots") or []
    operations = record.get("operations") or []
    item["slot_status"] = collections.Counter(slot.get("status") for slot in slots)
    item["slot_count"] = len(slots)
    item["operations"] = operations
    item["operation_count"] = len(operations)
    keys = expected_slots(prime, top) if ranks is not None else None
    item["expected_slot_count"] = len(keys) if keys is not None else None
    item["action"] = (
        {"complete": False, "missing_slots": None, "unknown_rank": True}
        if keys is None else inspect_keys(record, ranks, keys, lambda _key: True)
    )
    if prime == 2:
        target_keys = [("Sq", 1, s) for s in range(top)] if top is not None else None
        is_target_slot = lambda key: key[0] == "Sq" and key[1] == 1
        is_target_op = lambda op: op[0] == "Sq" and op[1] == 1
    else:
        target_keys = [("beta", None, s) for s in range(top)] if top is not None else None
        is_target_slot = lambda key: key[0] == "beta"
        is_target_op = lambda op: op[0] == "beta"
    if target_keys is None:
        item["target"] = {"complete": False, "missing_slots": None}
        return item
    item["target"] = inspect_keys(record, ranks, target_keys, is_target_slot)
    nonzero = 0
    for operation in operations:
        if isinstance(operation, list) and len(operation) >= 6 and is_target_op(operation):
            if any(str(value) != "0" for value in operation[5]):
                nonzero += 1
    item["nonzero_target"] = nonzero
    return item

def bounded_e2(item):
    """Coverage-aware completeness of the first-Bockstein E2 page."""
    coh = item["cohomology"]
    if item["record"] is None or coh["state"] != "present" or not coh["ranks"]:
        return "skipped"
    if coh["unknown_ranks"] or not item["target"].get("complete"):
        return "partial"
    ranks = coh["ranks"]
    coverage = item["coverage"]
    upper = coverage.get("upper_vanishing_starts_at")
    finite = coverage.get("kind") == "complete_finite_cw"
    for degree in sorted(ranks):
        target = degree + 1
        if target in ranks:
            continue
        if finite and isinstance(upper, int) and not isinstance(upper, bool) and target >= upper:
            continue
        return "partial"
    return "complete"

def power_check(item, power):
    coh = item["cohomology"]
    top = coh["max_degree"]
    keys = [("Sq", power, s) for s in range(top - power + 1)]
    return inspect_keys(
        item["record"], coh["ranks"], keys,
        lambda key: key[0] == "Sq" and key[1] == power,
    )

def op_stats(item, predicate):
    entries = nonzero = spaces = 0
    for operation in item["operations"]:
        if not (isinstance(operation, list) and len(operation) >= 6):
            continue
        if predicate(operation[0], operation[1]):
            entries += 1
            if any(str(value) != "0" for value in operation[5]):
                nonzero += 1
                spaces += 1
    return entries, nonzero, spaces

def generator_rows(items):
    rows = []
    for exponent in range(6):
        power = 2 ** exponent
        counts = collections.Counter()
        entries = nonzero = nonzero_spaces = 0
        for item in items:
            if item["record"] is None:
                counts["missing_record"] += 1
                continue
            coh = item["cohomology"]
            if coh["state"] != "present" or coh["unknown_ranks"]:
                counts["unknown_rank"] += 1
                continue
            top = coh["max_degree"]
            if top is None or top < power:
                counts["not_applicable"] += 1
                continue
            state = power_check(item, power)
            e, nz, spaces = op_stats(item, lambda op, k: op == "Sq" and k == power)
            entries += e
            nonzero += nz
            nonzero_spaces += bool(spaces)
            if state["complete"]:
                counts["available"] += 1
                counts[f"available:{item['provenance']}"] += 1
            else:
                counts["partial_or_missing"] += 1
        rows.append((power, counts, entries, nonzero, nonzero_spaces))
    return rows

def nontrivial_rows(items, powers):
    rows = []
    for power in powers:
        counts = collections.Counter()
        by_prov = collections.Counter()
        entries = nonzero = zero_spaces = 0
        for item in items:
            if item["record"] is None:
                counts["missing_record"] += 1
                continue
            coh = item["cohomology"]
            if coh["state"] != "present" or coh["unknown_ranks"]:
                counts["unknown_rank"] += 1
                continue
            top = coh["max_degree"]
            if top is None or top < power:
                counts["not_applicable"] += 1
                continue
            state = power_check(item, power)
            e, nz, spaces = op_stats(item, lambda op, k: op == "Sq" and k == power)
            entries += e
            nonzero += nz
            if state["complete"]:
                counts["recorded_complete"] += 1
            else:
                counts["partial_or_missing"] += 1
            if spaces:
                counts["nonzero_spaces"] += 1
                by_prov[item["provenance"]] += 1
            elif state["complete"]:
                zero_spaces += 1
        rows.append((power, counts, entries, nonzero, by_prov, zero_spaces))
    return rows

def print_prime(prime, items):
    print(f"### p = {prime}")
    present = sum(item["record_present"] for item in items)
    print(f"- Records present: {present}; missing: {len(items) - present}")
    print("- Record status: " + joined(collections.Counter(
        item["status"] for item in items if item["record_present"])))
    print("- Provenance: " + joined(collections.Counter(
        item["provenance"] for item in items if item["record_present"])))
    print("- Cohomology: " + joined(collections.Counter(
        item["cohomology"]["state"] for item in items)))
    ranks, single = [], []
    for item in items:
        coh = item["cohomology"]
        if coh["state"] == "present" and not coh["unknown_ranks"]:
            ranks.append((coh["total"], coh["max_degree"], item["slug"], item["provenance"]))
            single.append((coh["max_degree_rank"], coh["max_degree"], item["slug"]))
    values = [row[0] for row in ranks]
    if values:
        mean = sum(values) / len(values)
        print(
            "- Module rank (sum over reported degrees): "
            f"n={len(values)}, median={number(median(values))}, mean={mean:.2f}, "
            f"min={min(values)}, max={max(values)}"
        )
        top_single = sorted(single, reverse=True)[0]
        print(f"- Largest single-degree rank: {top_single[0]} "
              f"(degree {top_single[1]}, {top_single[2]})")
        print("- Top module ranks (rank, top degree, slug, provenance):")
        for rank, top, slug, source in sorted(ranks, reverse=True)[:10]:
            print(f"  - {rank}, {top}, {slug}, {source}")
    else:
        print("- Module rank: no spaces with known ranks")
    slot_status = collections.Counter()
    for item in items:
        slot_status.update(item["slot_status"])
    print("- Slot statuses: " + joined(slot_status))
    complete = collections.Counter(
        item["provenance"] for item in items if item["target"].get("complete"))
    incomplete = sum(item["record_present"] and not item["target"].get("complete")
                     for item in items)
    missing = sum(not item["record_present"] for item in items)
    print("- Complete beta/Sq^1 matrices (recorded slots/bases): "
          f"{sum(complete.values())} (upstream={complete['upstream_computed']}, "
          f"derived={complete['derived_projective']}); "
          f"present-but-incomplete={incomplete}; missing={missing}")
    e2 = collections.Counter(bounded_e2(item) for item in items)
    e2_prov = collections.Counter((bounded_e2(item), item["provenance"]) for item in items)
    print("- Bounded first-Bockstein E2 completeness (coverage-aware): "
          f"complete={e2['complete']} "
          f"(upstream={e2_prov[('complete', 'upstream_computed')]}, "
          f"derived={e2_prov[('complete', 'derived_projective')]}); "
          f"partial={e2['partial']} "
          f"(upstream={e2_prov[('partial', 'upstream_computed')]}, "
          f"derived={e2_prov[('partial', 'derived_projective')]}); "
          f"skipped={e2['skipped']}")
    partial = sorted(
        (item["slug"], item["coverage_kind"] or "missing_coverage")
        for item in items if bounded_e2(item) == "partial")
    if partial:
        print("- Bounded E2 partial spaces: " + ", ".join(
            f"{slug} ({kind})" for slug, kind in partial))
    nonzero_target = [item for item in items if (item["nonzero_target"] or 0) > 0]
    nz_prov = collections.Counter(item["provenance"] for item in nonzero_target)
    predicate = (lambda op, k: op == "Sq" and k == 1) if prime == 2 else (lambda op, k: op == "beta")
    target_entries, target_nonzero = 0, 0
    for item in items:
        if item["record"] is not None:
            e, nz, _ = op_stats(item, predicate)
            target_entries += e
            target_nonzero += nz
    print("- Spaces with nonzero beta/Sq^1: "
          f"{len(nonzero_target)} (upstream={nz_prov['upstream_computed']}, "
          f"derived={nz_prov['derived_projective']}); "
          f"entries nonzero={target_nonzero}/{target_entries}")
    totals = collections.Counter()
    nz_totals = collections.Counter()
    by_power = collections.Counter()
    nz_by_power = collections.Counter()
    for item in items:
        for operation in item["operations"]:
            if not (isinstance(operation, list) and len(operation) >= 6):
                continue
            op, power = operation[0], operation[1]
            totals[op] += 1
            by_power[(op, power)] += 1
            if any(str(value) != "0" for value in operation[5]):
                nz_totals[op] += 1
                nz_by_power[(op, power)] += 1
    print("- Operation entries: " + ", ".join(
        f"{op}={totals[op]} (nonzero {nz_totals[op]})" for op in sorted(totals)))
    breakdown = []
    for op, power in sorted(by_power, key=lambda k: (k[0], -1 if k[1] is None else k[1])):
        label = "beta" if op == "beta" else f"{op}^{power}"
        breakdown.append(f"{label}={by_power[(op, power)]}(nonzero {nz_by_power[(op, power)]})")
    if breakdown:
        print("- Operation power breakdown: " + ", ".join(breakdown))

def candidate_rows(items):
    rows = []
    for item in items:
        coh = item["cohomology"]
        if item["record"] is None or coh["state"] != "present" or coh["unknown_ranks"]:
            continue
        if not item["action"].get("complete"):
            continue
        rows.append({"slug": item["slug"], "rank": coh["total"],
                     "top": coh["max_degree"],
                     "max_degree_rank": coh["max_degree_rank"],
                     "operations": item["operation_count"],
                     "nonzero_sq1": item["nonzero_target"] or 0,
                     "provenance": item["provenance"],
                     "coverage": item["coverage_kind"] or "missing_coverage"})
    rows.sort(key=lambda row: (row["rank"], row["top"], row["slug"]))
    return rows

def print_candidates(title, rows, limit=10):
    print(f"### {title}")
    print("| # | slug | total rank | top degree | max degree rank | op entries | "
          "nonzero Sq^1 entries | provenance | coverage |")
    print("|---:|---|---:|---:|---:|---:|---:|---|---|")
    for index, row in enumerate(rows[:limit], start=1):
        print(f"| {index} | {row['slug']} | {row['rank']} | {row['top']} | "
              f"{row['max_degree_rank']} | {row['operations']} | {row['nonzero_sq1']} | "
              f"{row['provenance']} | {row['coverage']} |")
    if not rows:
        print("| - | none | - | - | - | - | - | - | - |")
def main():
    paths = sorted(CORPUS.glob("*.json"), key=lambda path: path.name)
    spaces = [(path, json.loads(path.read_text(encoding="utf-8"))) for path in paths]
    by_prime = {
        prime: [analyze(space, prime) for _path, space in spaces]
        for prime in PRIMES
    }
    print("# Spectral sequence corpus inventory")
    print()
    print(f"Source: `{QUOTIENT}/*.json` (repository-relative)")
    print(f"Space files: {len(spaces)}")
    space_prov = collections.Counter()
    for _path, space in spaces:
        labels = {provenance((space.get("steenrod") or {}).get(str(p))) for p in PRIMES}
        space_prov[next(iter(labels)) if len(labels) == 1 else "mixed"] += 1
    print("Space-level Steenrod provenance: " + joined(space_prov))
    print("Catalogue source: " + joined(collections.Counter(
        space.get("catalogue_source") for _path, space in spaces)))
    print("Coverage kinds: " + joined(collections.Counter(
        (space.get("coverage") or {}).get("kind") or "missing_coverage"
        for _path, space in spaces)))
    print()
    for prime in PRIMES:
        print_prime(prime, by_prime[prime])
        print()
    items = by_prime[2]
    print("### p = 2 generator action availability")
    print("| generator | applicable | available | available upstream | available derived | "
          "partial/missing | not applicable (top < k) | missing record | entries | "
          "nonzero entries | spaces nonzero |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for power, counts, entries, nonzero, nz_spaces in generator_rows(items):
        print(f"| Sq^{power} | {counts['available'] + counts['partial_or_missing']} | "
              f"{counts['available']} | {counts['available:upstream_computed']} | "
              f"{counts['available:derived_projective']} | {counts['partial_or_missing']} | "
              f"{counts['not_applicable']} | {counts['missing_record']} | "
              f"{entries} | {nonzero} | {nz_spaces} |")
    print()
    print("### p = 2 nontrivial low operations")
    print("| operation | applicable | recorded complete | nonzero spaces | nonzero upstream | "
          "nonzero derived | all-zero spaces | not applicable | partial/missing | "
          "entries nonzero/total |")
    print("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    for power, counts, entries, nonzero, by_prov, zeros in nontrivial_rows(items, (1, 2, 4)):
        applicable = counts["recorded_complete"] + counts["partial_or_missing"]
        print(f"| Sq^{power} | {applicable} | {counts['recorded_complete']} | "
              f"{counts['nonzero_spaces']} | {by_prov['upstream_computed']} | "
              f"{by_prov['derived_projective']} | {zeros} | {counts['not_applicable']} | "
              f"{counts['partial_or_missing']} | {nonzero}/{entries} |")
    print()
    rows = candidate_rows(items)
    print_candidates("10 smallest p = 2 modules with complete action data", rows)
    print()
    print_candidates(
        "10 smallest p = 2 modules with complete action data and nonzero Sq^1",
        [row for row in rows if row["nonzero_sq1"] > 0],
    )
    print()
    print("## Definitions")
    for line in (
        "- Complete action data: every expected slot is present with status computed or zero_by_degree, computed slots carry one coordinate vector per source class, every coordinate vector matches the target degree rank, and no extra operations exist; zero_by_degree slots must carry no entries.",
        "- Complete beta/Sq^1 matrix: the same check restricted to beta (odd p) or Sq^1 (p = 2); missing records, missing slots, unknown statuses, unknown ranks and mismatched coordinates count as incomplete/unknown, never as zero.",
        "- Bounded first-Bockstein E2 completeness: raw beta/Sq^1 matrix completeness plus coverage of the outgoing betas on the recorded basis. Every target outside the recorded basis must be provably zero by a complete_finite_cw upper_vanishing_starts_at bound; periodic or missing_coverage top maps stay partial/unknown. Missing/skipped records are not complete.",
        "- Nonzero: at least one coordinate string is not \"0\"; empty coefficients mean the target group is zero, a recorded zero rather than an unknown.",
        "- Module rank: sum of reported cohomology ranks in the degrees present; periodic/truncated records count only the reported window.",
    ):
        print(line)


if __name__ == "__main__":
    main()
