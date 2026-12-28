#!/usr/bin/env python3
"""Build the v1 rule-derived RP^2 d2 proof log.

The proof log keeps three observations distinct:

1. the ext-rs d2 observation for S^0;
2. the published Wang-Xu d2 claim for S^0 (literature support only);
3. the naturality step from S^0 to the unreduced RP^2 unit summand.

The unit summand inclusion S^0 -> RP^2_+ induces an isomorphism on the two E2
bidegrees involved.  At p=2 the reduced RP^2 Ext vanishes in both bidegrees,
and the unreduced stable module splits as the sphere summand plus the reduced
module.  The RP^2 ext-rs observation is recorded as a separate confirmation of
the derived claim.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_SPHERE_PROOF = HERE / "results" / "d2-sphere-proof.json"
DEFAULT_RP2_OBSERVATIONS = HERE / "results" / "d2-rp2-observations.json"
DEFAULT_OUT = HERE / "results" / "d2-rp2-proof.json"
SCHEMA = "homology-db/adams-proof-log/v1"
MAP_ID = "unit-summand-S0-to-RP2"


def find_claim(claims: list[dict], claim_id: str) -> dict:
    matches = [claim for claim in claims if claim["id"] == claim_id]
    if len(matches) != 1:
        raise SystemExit(f"expected exactly one sphere claim {claim_id!r}, found {len(matches)}")
    return matches[0]


def claim_steps(steps: list[dict], claim_id: str) -> list[dict]:
    return [step for step in steps if step["claim"] == claim_id]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sphere-proof", type=Path, default=DEFAULT_SPHERE_PROOF)
    parser.add_argument("--rp2-observations", type=Path, default=DEFAULT_RP2_OBSERVATIONS)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    sphere = json.loads(args.sphere_proof.read_text(encoding="utf-8"))
    if sphere.get("schema") != SCHEMA:
        raise SystemExit(f"expected v1 sphere proof, got {sphere.get('schema')!r}")
    rp2_payload = json.loads(args.rp2_observations.read_text(encoding="utf-8"))
    if rp2_payload["object"]["prime"] != 2:
        raise SystemExit("RP^2 proof builder supports p=2 only")

    sphere_object = next((obj for obj in sphere["objects"] if obj["id"] == "S0_p2"), None)
    if sphere_object is None:
        raise SystemExit("sphere proof has no S0_p2 object")
    rp2_id = rp2_payload["object"]["id"]
    rp2_object = {
        "id": rp2_id,
        "kind": rp2_payload["object"]["kind"],
        "label": rp2_payload["object"]["label"],
        "prime": rp2_payload["object"]["prime"],
        "module": rp2_payload["object"]["module"],
        "parameters": {
            "max_n": rp2_payload["parameters"]["max_n"],
            "max_s": rp2_payload["parameters"]["max_s"],
            "e2_max_t": rp2_payload["e2_parameters"]["max_t"],
            "e2_max_s": rp2_payload["e2_parameters"]["max_s"],
        },
        "e2_cells": [
            {"n": cell["n"], "s": cell["s"], "t": cell["t"], "dim": cell["dim"]}
            for cell in rp2_payload["e2_cells"]
        ],
    }

    sphere_claim = find_claim(sphere["claims"], "d2-h4")
    sphere_steps = claim_steps(sphere["steps"], "d2-h4")
    sphere_observation_ids = [
        step["premises"]["observation"]
        for step in sphere_steps
        if step["reason"] == "observation"
    ]
    sphere_literature_ids = [
        step["premises"]["literature"]
        for step in sphere_steps
        if step["reason"] == "literature"
    ]
    if len(sphere_observation_ids) != 1 or len(sphere_literature_ids) != 1:
        raise SystemExit("sphere d2-h4 proof must have one observation and one literature step")
    sphere_observation = next(
        obs for obs in sphere["observations"] if obs["id"] == sphere_observation_ids[0]
    )
    sphere_literature = next(
        item for item in sphere["literature"] if item["id"] == sphere_literature_ids[0]
    )

    rp2_observations = rp2_payload["observations"]
    matches = [
        obs
        for obs in rp2_observations
        if obs["nonzero"]
        and obs["source"]["n"] == 15
        and obs["source"]["s"] == 1
        and obs["target"]["n"] == 14
        and obs["target"]["s"] == 3
    ]
    if len(matches) != 1:
        raise SystemExit(
            f"expected exactly one nonzero RP^2 d2 observation (15,1) -> (14,3), found {len(matches)}"
        )
    rp2_observation = json.loads(json.dumps(matches[0]))
    rp2_observation["object"] = rp2_id

    s0_source = {
        "n": sphere_claim["source"]["n"],
        "s": sphere_claim["source"]["s"],
        "t": sphere_claim["source"]["t"],
        "basis_index": sphere_claim["source"]["basis_index"],
        "dim": sphere_claim["source"]["dim"],
        "class_label": sphere_claim["source"]["class_label"],
    }
    s0_target = {
        "n": sphere_claim["target"]["n"],
        "s": sphere_claim["target"]["s"],
        "t": sphere_claim["target"]["t"],
        "dim": sphere_claim["target"]["dim"],
        "coefficients": list(sphere_claim["target"]["coefficients"]),
        "class_label": sphere_claim["target"]["class_label"],
    }
    rp2_source = {
        "n": 15,
        "s": 1,
        "t": 16,
        "basis_index": 0,
        "dim": 1,
    }
    rp2_target = {
        "n": 14,
        "s": 3,
        "t": 17,
        "dim": 1,
        "coefficients": [1],
    }

    map_record = {
        "id": MAP_ID,
        "name": "unit summand inclusion S^0 -> RP^2_+",
        "source": "S0_p2",
        "target": rp2_id,
        "prime": 2,
        "page": 2,
        "kind": "unit_summand_inclusion",
        "provenance": {
            "method": "unit_summand_inclusion",
            "source": (
                "H^*(RP^2;F_2)=F_2{1} plus reduced cohomology; ext-rs reduced "
                "E2 vanishes at (15,1) and (14,3); verify_known.py unit-splitting check"
            ),
            "note": (
                "The unreduced stable module splits as the sphere unit summand plus "
                "the reduced module. The inclusion is the identity on the two "
                "bidegrees where the reduced summand vanishes."
            ),
        },
        "action": [
            {
                "source_bidegree": {"n": 15, "s": 1},
                "target_bidegree": {"n": 15, "s": 1},
                "matrix": [[1]],
            },
            {
                "source_bidegree": {"n": 14, "s": 3},
                "target_bidegree": {"n": 14, "s": 3},
                "matrix": [[1]],
            },
        ],
    }

    sphere_observation_copy = json.loads(json.dumps(sphere_observation))
    sphere_observation_copy["object"] = "S0_p2"
    sphere_literature_copy = json.loads(json.dumps(sphere_literature))
    sphere_literature_copy["object"] = "S0_p2"

    log = {
        "schema": SCHEMA,
        "generated_by": "prototype/ext-rs/build_rp2_proof.py",
        "objects": [sphere_object, rp2_object],
        "maps": [map_record],
        "products": [],
        "cofibers": [],
        "mahowald_certificates": [],
        "observations": [sphere_observation_copy, rp2_observation],
        "literature": [sphere_literature_copy],
        "claims": [
            {
                "id": "d2-s0-h4",
                "kind": "differential",
                "page": 2,
                "object": "S0_p2",
                "source": s0_source,
                "target": s0_target,
                "status": "proved",
            },
            {
                "id": "d2-rp2-h4",
                "kind": "differential",
                "page": 2,
                "object": rp2_id,
                "source": rp2_source,
                "target": rp2_target,
                "status": "proved",
            },
        ],
        "steps": [
            {
                "id": "step-s0-d2-h4-observation",
                "claim": "d2-s0-h4",
                "depth": 0,
                "reason": "observation",
                "page": 2,
                "object": "S0_p2",
                "source": s0_source,
                "target": s0_target,
                "premises": {"observation": sphere_observation_ids[0]},
                "status": "verified",
                "info": "ext-rs secondary observation for the S^0 class h_4.",
            },
            {
                "id": "step-s0-d2-h4-literature",
                "claim": "d2-s0-h4",
                "depth": 0,
                "reason": "literature",
                "page": 2,
                "object": "S0_p2",
                "source": s0_source,
                "target": s0_target,
                "premises": {"literature": sphere_literature_ids[0]},
                "status": "literature",
                "info": "Wang-Xu Theorem 4.5.1 records the same sphere d2.",
            },
            {
                "id": "step-rp2-d2-h4-naturality",
                "claim": "d2-rp2-h4",
                "depth": 1,
                "reason": "naturality",
                "page": 2,
                "object": rp2_id,
                "source": rp2_source,
                "target": rp2_target,
                "premises": {"map": MAP_ID, "differential": "d2-s0-h4"},
                "status": "verified",
                "info": (
                    "Apply the unit-summand inclusion E2 map to the proved sphere "
                    "d2. The reduction from RP^2_+ to S^0 splits the unit summand, "
                    "and reduced Ext vanishes in these two bidegrees."
                ),
            },
            {
                "id": "step-rp2-d2-h4-observation",
                "claim": "d2-rp2-h4",
                "depth": 0,
                "reason": "observation",
                "page": 2,
                "object": rp2_id,
                "source": rp2_source,
                "target": rp2_target,
                "premises": {"observation": rp2_observation["id"]},
                "status": "verified",
                "info": "ext-rs secondary observation agrees with the derived RP^2 d2.",
            },
        ],
        "notes": (
            "v1 rule-derived RP^2 proof: the sphere claim is backed by ext-rs and "
            "literature; the RP^2 claim follows by naturality from the unit summand "
            "inclusion and is confirmed by the separate RP^2 observation. No D1 or "
            "production data is written."
        ),
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(log, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {args.out} (derived naturality proof plus observation confirmation)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
