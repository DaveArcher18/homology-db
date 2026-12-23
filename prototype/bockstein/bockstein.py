#!/usr/bin/env python3
"""Throwaway first-Bockstein E1/E2 spike over corpus/cohomology-tables-v1.

At p = 2, beta = Sq^1 (stored op="Sq", k=1). At odd p, beta is the stored
op="beta", k=null operation. Coefficient vectors are columns in the canonical
basis order of theories.HF_p.cohomology.degrees. Reads corpus JSON only,
writes nothing, and keeps missing/unknown data distinct from zero.
"""
from __future__ import annotations

import argparse
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CORPUS = ROOT / "corpus" / "cohomology-tables-v1" / "spaces"
PRIMES = (2, 3, 5, 7, 11)

class Matrix:
    """Columns of a linear map over F_p. p=2 uses int bitmasks, odd p dicts."""

    def __init__(self, p, source_dim, target_dim, columns):
        self.p = p
        self.source_dim = source_dim
        self.target_dim = target_dim
        self.columns = columns
        self._rank = None

    def rank(self):
        if self._rank is not None:
            return self._rank
        if self.p == 2:
            basis, r = {}, 0
            for v in self.columns:
                while v:
                    pivot = v.bit_length() - 1
                    b = basis.get(pivot)
                    if b is None:
                        basis[pivot] = v
                        r += 1
                        break
                    v ^= b
            self._rank = r
            return r
        p, basis, r = self.p, {}, 0
        for col in self.columns:
            v = dict(col)
            while v:
                pivot = min(v)
                b = basis.get(pivot)
                if b is None:
                    inv = pow(v[pivot], -1, p)
                    if inv != 1:
                        v = {k: (val * inv) % p for k, val in v.items()}
                    basis[pivot] = v
                    r += 1
                    break
                factor = v[pivot]
                for k, val in b.items():
                    nv = (v.get(k, 0) - factor * val) % p
                    if nv:
                        v[k] = nv
                    else:
                        v.pop(k, None)
        self._rank = r
        return r

def zero_matrix(p, source_dim, target_dim):
    if p == 2:
        return Matrix(2, source_dim, target_dim, [0] * source_dim)
    return Matrix(p, source_dim, target_dim, [{} for _ in range(source_dim)])

def compose_is_zero(outer, inner):
    """True iff outer @ inner == 0."""
    if outer.source_dim != inner.target_dim:
        raise AssertionError(f"non-conformable beta maps: "
                             f"{outer.source_dim} != {inner.target_dim}")
    p = outer.p
    if p == 2:
        for col in inner.columns:
            img, x = 0, col
            while x:
                lsb = x & -x
                img ^= outer.columns[lsb.bit_length() - 1]
                x ^= lsb
            if img:
                return False
        return True
    for col in inner.columns:
        img = {}
        for j, factor in col.items():
            for k, val in outer.columns[j].items():
                nv = (img.get(k, 0) + factor * val) % p
                if nv:
                    img[k] = nv
                else:
                    img.pop(k, None)
        if img:
            return False
    return True

class MapData:
    def __init__(self, label, matrix=None, reason=None):
        self.label = label
        self.matrix = matrix
        self.reason = reason

    @property
    def known(self):
        return self.matrix is not None


def zero_map(p, source_dim, target_dim, label, reason=None):
    return MapData(label, zero_matrix(p, source_dim, target_dim), reason)


def unknown(reason):
    return MapData("unknown", None, reason)


def parse_coefficient(value, p):
    if isinstance(value, bool) or not isinstance(value, (str, int)):
        return None
    try:
        v = int(value)
    except (TypeError, ValueError):
        return None
    return v if 0 <= v < p else None


def build_basis(space, prime):
    theory = (space.get("theories") or {}).get(f"HF_{prime}")
    cohomology = theory.get("cohomology") if isinstance(theory, dict) else None
    degrees = cohomology.get("degrees") if isinstance(cohomology, dict) else None
    if not isinstance(theory, dict):
        return None, f"missing theories.HF_{prime}"
    if not isinstance(cohomology, dict):
        return None, f"missing theories.HF_{prime}.cohomology"
    if not isinstance(degrees, list) or not degrees:
        return None, f"missing theories.HF_{prime}.cohomology.degrees"
    basis = {}
    for entry in degrees:
        if not isinstance(entry, dict):
            return None, "malformed cohomology degree entry"
        degree, classes = entry.get("degree"), entry.get("classes")
        if not isinstance(degree, int) or not isinstance(classes, list):
            return None, "malformed cohomology degree entry"
        if degree in basis:
            return None, f"duplicate cohomology degree {degree}"
        if entry.get("rank") is not None and entry.get("rank") != len(classes):
            return None, f"rank/classes mismatch in degree {degree}"
        basis[degree] = classes
    return basis, None


def analyse_space_prime(space, prime):
    space_id = space.get("id")
    basis, error = build_basis(space, prime)
    if error:
        return {"space": space_id, "prime": prime, "status": "skipped",
                "reason": error}, 0
    rec = (space.get("steenrod") or {}).get(str(prime))
    if not isinstance(rec, dict):
        return {"space": space_id, "prime": prime, "status": "skipped",
                "reason": f"missing steenrod.{prime}"}, 0

    op, k = ("Sq", 1) if prime == 2 else ("beta", None)
    slots_by_key = defaultdict(list)
    for slot in rec.get("slots") or []:
        if isinstance(slot, dict):
            key = (slot.get("op"), slot.get("k"), slot.get("degree"),
                   slot.get("image_degree"))
            slots_by_key[key].append(slot)
    ops_by_key = defaultdict(list)
    for entry in rec.get("operations") or []:
        if isinstance(entry, (list, tuple)) and len(entry) == 6:
            ops_by_key[(entry[0], entry[1], entry[2], entry[4])].append(entry)
        else:
            ops_by_key[("malformed",)].append(entry)
    coverage = space.get("coverage") or {}
    upper_vanishing = coverage.get("upper_vanishing_starts_at")
    complete_finite = coverage.get("kind") == "complete_finite_cw"

    def beta_map(n):
        if n not in basis:
            return unknown(f"source degree {n} outside recorded basis")
        source_dim, target_degree = len(basis[n]), n + 1
        if target_degree not in basis:
            if complete_finite and isinstance(upper_vanishing, int) and \
                    target_degree >= upper_vanishing:
                return zero_map(prime, source_dim, 0, "zero_by_vanishing",
                                f"H^{target_degree}=0 by coverage")
            return unknown(f"target degree {target_degree} not in recorded basis "
                           "and no upper-vanishing bound")
        target_dim = len(basis[target_degree])
        matches = slots_by_key.get((op, k, n, target_degree), [])
        if len(matches) != 1:
            return unknown(f"expected one {op} slot for degree {n}, "
                           f"found {len(matches)}")
        slot = matches[0]
        status = slot.get("status")
        if status == "zero_by_degree":
            return zero_map(prime, source_dim, target_dim, "zero_by_degree",
                            slot.get("reason"))
        if status != "computed":
            return unknown(f"{op} slot status is {status!r} in degree {n}")
        entries = ops_by_key.get((op, k, n, target_degree), [])
        if not entries and source_dim:
            return unknown(f"computed slot in degree {n} has no operation entries")
        columns = [None] * source_dim
        for entry in entries:
            _, _, _, source_index, _, coefficients = entry
            if not isinstance(source_index, int) or not (1 <= source_index <= source_dim):
                return unknown(f"invalid source_index {source_index!r} in degree {n}")
            if columns[source_index - 1] is not None:
                return unknown(f"duplicate source_index {source_index} in degree {n}")
            if not isinstance(coefficients, list) or len(coefficients) != target_dim:
                return unknown(f"coefficient length mismatch in degree {n}")
            vals = [parse_coefficient(c, prime) for c in coefficients]
            if any(v is None for v in vals):
                return unknown(f"invalid coefficient in degree {n}")
            if prime == 2:
                col = 0
                for i, v in enumerate(vals):
                    if v:
                        col |= 1 << i
            else:
                col = {i: v for i, v in enumerate(vals) if v}
            columns[source_index - 1] = col
        if any(c is None for c in columns):
            return unknown(f"missing operation entry for a source class in degree {n}")
        return MapData("computed", Matrix(prime, source_dim, target_dim, columns))

    cache = {}

    def cached(n):
        if n not in cache:
            cache[n] = beta_map(n)
        return cache[n]

    degree_rows, unknown_reasons = [], Counter()
    checks = nonzero_ranks = 0
    for n in sorted(basis):
        e1_dim = len(basis[n])
        out_map = cached(n)
        if n == 0:
            in_map = zero_map(prime, 0, e1_dim, "zero_boundary", "no negative degree")
        elif (n - 1) in basis:
            in_map = cached(n - 1)
        else:
            in_map = unknown(f"source degree {n - 1} outside recorded basis")
        if out_map.known and out_map.matrix.source_dim != e1_dim:
            raise AssertionError(f"beta_out source dim mismatch {space_id} "
                                 f"p={prime} degree={n}")
        if in_map.known and in_map.matrix.target_dim != e1_dim:
            raise AssertionError(f"beta_in target dim mismatch {space_id} "
                                 f"p={prime} degree={n}")
        rank_out = out_map.matrix.rank() if out_map.known else None
        rank_in = in_map.matrix.rank() if in_map.known else None
        if rank_out:
            nonzero_ranks += 1
        if out_map.known and in_map.known:
            if not compose_is_zero(out_map.matrix, in_map.matrix):
                raise AssertionError(f"beta^2 != 0 for {space_id} "
                                     f"p={prime} degree={n}")
            checks += 1
            e2_dim = (e1_dim - rank_out) - rank_in
            if e2_dim < 0:
                raise AssertionError(f"negative E2 dimension {space_id} "
                                     f"p={prime} degree={n}")
            status, reason = "computed", None
        else:
            e2_dim, status = None, "unknown"
            reasons = []
            if not in_map.known:
                reasons.append(f"beta_in: {in_map.reason}")
            if not out_map.known:
                reasons.append(f"beta_out: {out_map.reason}")
            reason = "; ".join(reasons)
            unknown_reasons[reason] += 1
        row = {"degree": n, "e1_dim": e1_dim,
               "beta_in_status": in_map.label, "beta_in_rank": rank_in,
               "beta_out_status": out_map.label, "beta_out_rank": rank_out,
               "e2_dim": e2_dim}
        if status == "unknown":
            row["status"] = "unknown"
            row["reason"] = reason
        degree_rows.append(row)

    complete = all(r["e2_dim"] is not None for r in degree_rows)
    result = {
        "space": space_id, "file": space.get("_file"), "prime": prime,
        "steenrod_status": rec.get("status"),
        "provenance": "derived" if rec.get("status") == "derived" else "computed",
        "status": "complete" if complete else "partial",
        "unknown_degrees": [r["degree"] for r in degree_rows if r["e2_dim"] is None],
        "unknown_reasons": dict(sorted(unknown_reasons.items())),
        "beta_squared_zero_checks": checks,
        "nonzero_beta_degree_count": nonzero_ranks,
        "degrees": degree_rows,
    }
    if complete:
        result["e2_dimensions"] = [r["e2_dim"] for r in degree_rows]
        result["e2_by_degree"] = {str(r["degree"]): r["e2_dim"] for r in degree_rows}
    return result, checks


def load_spaces(corpus):
    records = []
    for path in sorted(Path(corpus).glob("*.json")):
        with path.open() as fh:
            data = json.load(fh)
        data["_file"] = path.name
        records.append(data)
    return records


def find_spaces(records, selectors):
    chosen = []
    for selector in selectors:
        matches = [data for data in records
                   if selector in {data.get("id"), data.get("slug"), data.get("name"),
                                   Path(data["_file"]).stem}]
        if not matches:
            raise SystemExit(f"unknown space selector: {selector}")
        if len(matches) > 1:
            raise SystemExit(f"ambiguous space selector: {selector}")
        if matches[0] not in chosen:
            chosen.append(matches[0])
    return chosen


def aggregate(records, primes, example_limit=3):
    by_prime = {}
    for prime in primes:
        stats = Counter()
        space_sets = defaultdict(set)
        prov = defaultdict(Counter)
        reasons = Counter()
        checks = nonzero_maps = 0
        nonzero_examples, zero_example = [], None
        for space in records:
            result, c = analyse_space_prime(space, prime)
            checks += c
            status = result["status"]
            stats[status] += 1
            space_sets[status].add(space.get("id"))
            if status == "skipped":
                continue
            pkey = result.get("provenance")
            prov[status][pkey] += 1
            nonzero_maps += result["nonzero_beta_degree_count"]
            if status == "complete":
                total_rank = sum(r["beta_out_rank"] or 0 for r in result["degrees"])
                ex = {"space": result["space"],
                      "e2_by_degree": result["e2_by_degree"],
                      "nonzero_beta_degree_count": result["nonzero_beta_degree_count"]}
                if total_rank > 0 and len(nonzero_examples) < example_limit:
                    nonzero_examples.append(ex)
                if total_rank == 0 and zero_example is None:
                    zero_example = ex
            else:
                for reason, count in result["unknown_reasons"].items():
                    reasons[reason] += count
        by_prime[str(prime)] = {
            "spaces_total": len(records),
            "complete_spaces": len(space_sets["complete"]),
            "partial_spaces": len(space_sets["partial"]),
            "skipped_spaces_for_missing_data": len(space_sets["skipped"]),
            "complete_records": stats["complete"],
            "partial_records": stats["partial"],
            "skipped_records": stats["skipped"],
            "complete_by_provenance": dict(sorted(prov["complete"].items())),
            "partial_by_provenance": dict(sorted(prov["partial"].items())),
            "unknown_e2_degrees": sum(reasons.values()),
            "unknown_reasons": dict(sorted(reasons.items())),
            "beta_squared_zero_checks": checks,
            "nonzero_beta_degree_count": nonzero_maps,
            "examples": {"nonzero_beta": nonzero_examples, "zero_beta": zero_example},
        }
    return {"corpus": str(CORPUS), "spaces": len(records),
            "primes": list(primes), "by_prime": by_prime}


def print_space_result(result):
    print(f"space {result['space']}  prime {result['prime']}  "
          f"steenrod={result.get('steenrod_status')}  status={result['status']}")
    print("deg  E1  beta_in      beta_out     E2")
    for row in result.get("degrees", []):
        rank_in = "-" if row["beta_in_rank"] is None else str(row["beta_in_rank"])
        rank_out = "-" if row["beta_out_rank"] is None else str(row["beta_out_rank"])
        e2 = "?" if row["e2_dim"] is None else str(row["e2_dim"])
        print(f"{row['degree']:>3} {row['e1_dim']:>4}  "
              f"{row['beta_in_status'] + '(' + rank_in + ')':<13} "
              f"{row['beta_out_status'] + '(' + rank_out + ')':<13} {e2}")
    if result.get("e2_dimensions") is not None:
        print(f"E2 dimensions by degree: {result['e2_dimensions']}")
    for reason, count in sorted(result.get("unknown_reasons", {}).items()):
        print(f"unknown ({count}): {reason}")


def print_aggregate(agg):
    print(f"corpus {agg['corpus']}")
    print(f"spaces {agg['spaces']}")
    for pkey, stats in agg["by_prime"].items():
        print(f"\nprime {pkey}")
        print(f"  complete records {stats['complete_records']} "
              f"(spaces {stats['complete_spaces']}), "
              f"partial records {stats['partial_records']} "
              f"(spaces {stats['partial_spaces']}), "
              f"skipped records {stats['skipped_records']} "
              f"(spaces {stats['skipped_spaces_for_missing_data']})")
        print(f"  provenance complete {stats['complete_by_provenance']} "
              f"partial {stats['partial_by_provenance']}")
        print(f"  unknown E2 degrees {stats['unknown_e2_degrees']}; "
              f"beta^2=0 checks {stats['beta_squared_zero_checks']}; "
              f"nonzero beta degree maps {stats['nonzero_beta_degree_count']}")
        for reason, count in stats["unknown_reasons"].items():
            print(f"  unknown reason ({count}): {reason}")
        for item in stats["examples"]["nonzero_beta"]:
            print(f"  nonzero-beta example {item['space']}: "
                  f"E2={item['e2_by_degree']}")
        item = stats["examples"]["zero_beta"]
        if item:
            print(f"  zero-beta example {item['space']}: E2={item['e2_by_degree']}")


def self_test():
    m = Matrix(2, 3, 2, [0b01, 0b11, 0b10])  # rank 2
    assert m.rank() == 2
    z = zero_matrix(2, 2, 0)
    assert z.rank() == 0 and compose_is_zero(z, m)
    inner = Matrix(3, 1, 2, [{0: 1, 1: 2}])
    outer = Matrix(3, 2, 1, [{0: 1}, {0: 1}])
    assert compose_is_zero(outer, inner)
    assert outer.rank() == 1 and inner.rank() == 1
    bad_outer = Matrix(3, 2, 1, [{0: 1}, {0: 2}])
    assert not compose_is_zero(bad_outer, inner)
    assert parse_coefficient("2", 3) == 2
    assert parse_coefficient("3", 3) is None
    # Toy chain C0 -> C1 -> C2: d(e0)=e1+e2, d(e1)=d(e2)=f; H is zero.
    d0 = Matrix(2, 1, 2, [0b11])
    d1 = Matrix(2, 2, 1, [0b01, 0b01])
    assert compose_is_zero(d1, d0)
    dims = (1, 2, 1)
    maps = ((d0, zero_matrix(2, 0, 1)), (d1, d0),
            (zero_matrix(2, 1, 0), d1))
    assert [dims[i] - maps[i][0].rank() - maps[i][1].rank()
            for i in range(3)] == [0, 0, 0]
    assert d0.rank() == 1 and d1.rank() == 1
    print("self-test: ok")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", default=str(CORPUS))
    parser.add_argument("--space", action="append", default=[],
                        help="space id, name, slug or file stem; repeatable")
    parser.add_argument("--prime", type=int, choices=PRIMES, default=None)
    parser.add_argument("--all", action="store_true", help="aggregate every space")
    parser.add_argument("--self-test", action="store_true")
    parser.add_argument("--json", action="store_true", dest="as_json")
    args = parser.parse_args(argv)

    if args.self_test:
        self_test()
        if not args.all and not args.space:
            return 0
    records = load_spaces(args.corpus)
    primes = (args.prime,) if args.prime else PRIMES
    if args.all:
        agg = aggregate(records, primes)
        if args.as_json:
            print(json.dumps(agg, indent=2, sort_keys=True))
        else:
            print_aggregate(agg)
        return 0
    if not args.space:
        parser.error("pass --space (repeatable), --all, or --self-test")
    chosen = find_spaces(records, args.space)
    results = []
    for space in chosen:
        for prime in primes:
            result, _ = analyse_space_prime(space, prime)
            results.append(result)
    if args.as_json:
        print(json.dumps(results, indent=2, sort_keys=True))
    else:
        for i, result in enumerate(results):
            if i:
                print()
            print_space_result(result)
    return 0


if __name__ == "__main__":
    sys.exit(main())
