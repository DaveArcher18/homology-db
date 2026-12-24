#!/usr/bin/env python3
"""Validate and replay a v0 Adams spectral sequence proof log.

The v0 checker is deliberately small.  It validates the recorded computed d2
observations against the E2 cell dimensions, enforces the Adams d2 bidegree
shift (n, s) -> (n - 1, s + 2), and checks that a `proved` claim has both a
matching computed observation and a matching literature record.  It does not
pretend to replay Leibniz/naturality/cofiber arguments that need more data;
those reasons remain schema-reserved and are rejected until implemented.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

SCHEMA = "homology-db/adams-proof-log/v0"


class ProofError(ValueError):
    pass


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ProofError(message)


def as_int(value, name: str) -> int:
    require(isinstance(value, int) and not isinstance(value, bool), f"{name} must be an integer")
    return value


def cell_map(e2_cells: list[dict]) -> dict[tuple[int, int], int]:
    cells: dict[tuple[int, int], int] = {}
    for cell in e2_cells:
        n = as_int(cell.get("n"), "e2 cell n")
        s = as_int(cell.get("s"), "e2 cell s")
        dim = as_int(cell.get("dim"), "e2 cell dim")
        require(dim >= 1, f"e2 cell ({n}, {s}) has non-positive dim")
        require((n, s) not in cells, f"duplicate e2 cell ({n}, {s})")
        cells[(n, s)] = dim
    return cells


def check_observation(obs: dict, dims: dict[tuple[int, int], int], prime: int) -> None:
    source = obs["source"]
    target = obs["target"]
    sn, ss = as_int(source["n"], "source n"), as_int(source["s"], "source s")
    tn, ts = as_int(target["n"], "target n"), as_int(target["s"], "target s")
    ti = as_int(source["basis_index"], "basis_index")
    require(source["t"] == sn + ss, f"{obs['id']}: source t must equal n + s")
    require(target["t"] == tn + ts, f"{obs['id']}: target t must equal n + s")
    require(tn == sn - 1 and ts == ss + 2, f"{obs['id']}: d2 must shift (n, s) -> (n - 1, s + 2)")
    source_dim = dims.get((sn, ss), 0)
    target_dim = dims.get((tn, ts), 0)
    require(source["dim"] == source_dim, f"{obs['id']}: source dim does not match E2 ({source_dim})")
    require(target["dim"] == target_dim, f"{obs['id']}: target dim does not match E2 ({target_dim})")
    require(0 <= ti < source_dim, f"{obs['id']}: basis index {ti} outside source dim {source_dim}")
    coeffs = obs["coefficients"]
    require(isinstance(coeffs, list), f"{obs['id']}: coefficients must be a list")
    require(len(coeffs) == target_dim, f"{obs['id']}: target vector length does not match target dim")
    for coeff in coeffs:
        value = as_int(coeff, "coefficient")
        require(0 <= value < prime, f"{obs['id']}: coefficient {value} not reduced mod {prime}")
    require(obs["nonzero"] == any(coeffs), f"{obs['id']}: nonzero flag disagrees with coefficients")
    require(isinstance(obs["raw"], str) and obs["raw"], f"{obs['id']}: missing raw output")


def check_literature(item: dict, object_id: str, page: int) -> None:
    require(item["object"] == object_id, f"{item['id']}: object mismatch")
    require(item["page"] == page, f"{item['id']}: page mismatch")
    source = item["source_bidegree"]
    target = item["target_bidegree"]
    sn, ss = as_int(source["n"], "lit source n"), as_int(source["s"], "lit source s")
    tn, ts = as_int(target["n"], "lit target n"), as_int(target["s"], "lit target s")
    require(tn == sn - 1 and ts == ss + 2, f"{item['id']}: literature d2 bidegree shift mismatch")
    for field in ("source", "url", "section", "source_class", "target_class", "range"):
        require(isinstance(item.get(field), str) and item[field], f"{item['id']}: missing {field}")


def verify(log: dict) -> dict:
    require(log.get("schema") == SCHEMA, f"unsupported schema {log.get('schema')!r}")
    obj = log["object"]
    require(obj.get("prime") == 2, "v0 d2 replay is implemented only for p=2")
    object_id = obj["id"]
    dims = cell_map(log["e2_cells"])

    observations = {}
    for obs in log["observations"]:
        oid = obs.get("id")
        require(isinstance(oid, str) and oid, "observation missing id")
        require(oid not in observations, f"duplicate observation id {oid}")
        check_observation(obs, dims, obj["prime"])
        observations[oid] = obs

    literature = {}
    for item in log["literature"]:
        lid = item.get("id")
        require(isinstance(lid, str) and lid, "literature record missing id")
        require(lid not in literature, f"duplicate literature id {lid}")
        check_literature(item, object_id, 2)
        literature[lid] = item

    claims = {}
    for claim in log["claims"]:
        cid = claim.get("id")
        require(isinstance(cid, str) and cid, "claim missing id")
        require(cid not in claims, f"duplicate claim id {cid}")
        require(claim["object"] == object_id, f"{cid}: object mismatch")
        require(claim["kind"] == "differential", f"{cid}: only differential claims are supported")
        claims[cid] = claim

    steps_by_claim: dict[str, list[dict]] = {}
    step_ids = set()
    for step in log["steps"]:
        sid = step.get("id")
        require(isinstance(sid, str) and sid, "step missing id")
        require(sid not in step_ids, f"duplicate step id {sid}")
        step_ids.add(sid)
        cid = step["claim"]
        require(cid in claims, f"{sid}: unknown claim {cid}")
        steps_by_claim.setdefault(cid, []).append(step)
        require(step["object"] == object_id, f"{sid}: object mismatch")
        require(step["page"] == 2, f"{sid}: v0 replays page 2 only")
        reason = step["reason"]
        if reason == "d2":
            oid = step.get("observation")
            require(oid in observations, f"{sid}: d2 step lacks a valid observation")
            obs = observations[oid]
            claim = claims[cid]
            require(step["source"]["n"] == obs["source"]["n"], f"{sid}: source n mismatch")
            require(step["source"]["s"] == obs["source"]["s"], f"{sid}: source s mismatch")
            require(step["source"]["basis_index"] == obs["source"]["basis_index"], f"{sid}: basis index mismatch")
            require(step["target"]["n"] == obs["target"]["n"], f"{sid}: target n mismatch")
            require(step["target"]["s"] == obs["target"]["s"], f"{sid}: target s mismatch")
            require(step["target"]["coefficients"] == obs["coefficients"], f"{sid}: coefficients mismatch")
            require(obs["nonzero"], f"{sid}: d2 step observation is zero")
            require(claim["source"]["n"] == obs["source"]["n"], f"{cid}: claim source n mismatch")
            require(claim["source"]["s"] == obs["source"]["s"], f"{cid}: claim source s mismatch")
            require(claim["source"]["basis_index"] == obs["source"]["basis_index"], f"{cid}: claim basis index mismatch")
            require(claim["target"]["n"] == obs["target"]["n"], f"{cid}: claim target n mismatch")
            require(claim["target"]["s"] == obs["target"]["s"], f"{cid}: claim target s mismatch")
            require(claim["target"]["coefficients"] == obs["coefficients"], f"{cid}: claim coefficients mismatch")
            require(step["status"] == "verified", f"{sid}: d2 step must be verified")
        elif reason == "lit":
            lid = step.get("literature")
            require(lid in literature, f"{sid}: lit step lacks a valid literature record")
            item = literature[lid]
            require(step["source"]["n"] == item["source_bidegree"]["n"], f"{sid}: source n mismatch")
            require(step["source"]["s"] == item["source_bidegree"]["s"], f"{sid}: source s mismatch")
            require(step["target"]["n"] == item["target_bidegree"]["n"], f"{sid}: target n mismatch")
            require(step["target"]["s"] == item["target_bidegree"]["s"], f"{sid}: target s mismatch")
        else:
            raise ProofError(
                f"{sid}: replay rule {reason!r} is reserved but not implemented in proof_log.py v0"
            )

    proved = 0
    computed = 0
    for cid, claim in claims.items():
        steps = steps_by_claim.get(cid, [])
        require(steps, f"{cid}: claim has no proof step")
        evidence = claim.get("evidence", {})
        oid = evidence.get("observation")
        lid = evidence.get("literature")
        status = claim["status"]
        if status in ("proved", "computed"):
            require(oid in observations, f"{cid}: {status} claim lacks computed observation")
            d2_steps = [s for s in steps if s["reason"] == "d2" and s.get("observation") == oid]
            require(d2_steps, f"{cid}: no d2 step references observation {oid}")
        if status == "proved":
            require(lid in literature, f"{cid}: proved claim lacks literature record")
            item = literature[lid]
            require(
                claim["source"]["n"] == item["source_bidegree"]["n"]
                and claim["source"]["s"] == item["source_bidegree"]["s"],
                f"{cid}: claim source disagrees with literature",
            )
            require(
                claim["target"]["n"] == item["target_bidegree"]["n"]
                and claim["target"]["s"] == item["target_bidegree"]["s"],
                f"{cid}: claim target disagrees with literature",
            )
            if claim["source"].get("class_label") is not None:
                require(claim["source"]["class_label"] == item["source_class"], f"{cid}: source class label mismatch")
            if claim["target"].get("class_label") is not None:
                require(claim["target"]["class_label"] == item["target_class"], f"{cid}: target class label mismatch")
            proved += 1
        elif status == "computed":
            computed += 1

    return {
        "claims": len(claims),
        "proved": proved,
        "computed": computed,
        "observations": len(observations),
        "nonzero_observations": sum(1 for obs in observations.values() if obs["nonzero"]),
        "literature_records": len(literature),
        "steps": len(log["steps"]),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("log", type=Path)
    args = parser.parse_args(argv)
    try:
        log = json.loads(args.log.read_text(encoding="utf-8"))
        summary = verify(log)
    except (OSError, json.JSONDecodeError, KeyError, ProofError) as error:
        print(f"FAIL {args.log}: {error}", file=sys.stderr)
        return 1
    print(
        f"PASS {args.log}: {summary['claims']} claims "
        f"({summary['proved']} proved, {summary['computed']} computed), "
        f"{summary['observations']} observations ({summary['nonzero_observations']} nonzero), "
        f"{summary['literature_records']} literature records, {summary['steps']} steps"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
