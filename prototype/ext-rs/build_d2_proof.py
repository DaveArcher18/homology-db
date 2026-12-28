#!/usr/bin/env python3
"""Build the first v1 Adams d2 proof log from secondary output.

Literature claims are from Wang and Xu, *A Survey of Computations of Homotopy
Groups of Spheres and Cobordisms* (2010), Theorem 4.5.1 (PDF page 54).  The
computed observations are the S^0 (unit module S_2) secondary run produced by
`run_secondary.py`.  The two sources are compared explicitly; neither is
silently merged.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_OBSERVATIONS = HERE / "results" / "d2-sphere-observations.json"
DEFAULT_OUT = HERE / "results" / "d2-sphere-proof.json"
SCHEMA = "homology-db/adams-proof-log/v1"

LITERATURE_SOURCE = (
    "Wang and Xu, A Survey of Computations of Homotopy Groups of Spheres and "
    "Cobordisms (2010), Theorem 4.5.1"
)
LITERATURE_URL = "https://ncatlab.org/nlab/files/WangXuHomotopyGroupsOfSpheres2010.pdf"
LITERATURE_RANGE = "0 <= t - s <= 29"

KNOWN_D2 = [
    {
        "id": "wangxu-4-5-1-h4",
        "source_class": "h_4",
        "source": (15, 1),
        "target_class": "h_0 h_3^2",
        "target": (14, 3),
    },
    {
        "id": "wangxu-4-5-1-e0",
        "source_class": "e_0",
        "source": (17, 4),
        "target_class": "h_1^2 d_0",
        "target": (16, 6),
    },
]


def find_observation(observations: list[dict], source: tuple[int, int], target: tuple[int, int]) -> dict:
    matches = [
        obs
        for obs in observations
        if obs["nonzero"]
        and (obs["source"]["n"], obs["source"]["s"]) == source
        and (obs["target"]["n"], obs["target"]["s"]) == target
    ]
    if len(matches) != 1:
        raise SystemExit(
            f"expected exactly one nonzero observation for {source} -> {target}, found {len(matches)}"
        )
    return matches[0]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--observations", type=Path, default=DEFAULT_OBSERVATIONS)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    payload = json.loads(args.observations.read_text(encoding="utf-8"))
    if payload["object"]["prime"] != 2:
        raise SystemExit("the v1 d2 proof log only supports p=2")
    if payload["object"]["id"] not in ("S_2", "S0_p2"):
        raise SystemExit(
            f"expected S_2 unit-module observations for the S^0 proof, got {payload['object']['id']!r}"
        )
    observations = payload["observations"]
    object_id = "S0_p2"

    objects = [
        {
            "id": object_id,
            "kind": "spectrum",
            "label": "S^0 (2-completed sphere spectrum)",
            "prime": 2,
            "module": payload["object"]["module"],
            "parameters": {
                "max_n": payload["parameters"]["max_n"],
                "max_s": payload["parameters"]["max_s"],
                "e2_max_t": payload["e2_parameters"]["max_t"],
                "e2_max_s": payload["e2_parameters"]["max_s"],
            },
            "e2_cells": [
                {"n": cell["n"], "s": cell["s"], "t": cell["t"], "dim": cell["dim"]}
                for cell in payload["e2_cells"]
            ],
        }
    ]

    logged_observations = []
    for observation in observations:
        obs_copy = json.loads(json.dumps(observation))
        obs_copy["object"] = object_id
        logged_observations.append(obs_copy)
    literature = []
    claims = []
    steps = []
    for item in KNOWN_D2:
        observation = find_observation(observations, item["source"], item["target"])
        observation_id = observation["id"]

        source_n, source_s = item["source"]
        target_n, target_s = item["target"]
        lit_id = item["id"]
        claim_id = "d2-" + lit_id.rsplit("-", 1)[-1]
        source = {
            "n": source_n,
            "s": source_s,
            "t": source_n + source_s,
            "basis_index": observation["source"]["basis_index"],
            "dim": observation["source"]["dim"],
            "class_label": item["source_class"],
        }
        target = {
            "n": target_n,
            "s": target_s,
            "t": target_n + target_s,
            "dim": observation["target"]["dim"],
            "coefficients": observation["coefficients"],
            "class_label": item["target_class"],
        }
        literature.append(
            {
                "id": lit_id,
                "source": LITERATURE_SOURCE,
                "url": LITERATURE_URL,
                "section": "4.5, Theorem 4.5.1",
                "pdf_page": 54,
                "object": object_id,
                "page": 2,
                "source_class": item["source_class"],
                "target_class": item["target_class"],
                "source_bidegree": {"n": source_n, "s": source_s},
                "target_bidegree": {"n": target_n, "s": target_s},
                "range": LITERATURE_RANGE,
            }
        )
        claims.append(
            {
                "id": claim_id,
                "kind": "differential",
                "page": 2,
                "object": object_id,
                "source": source,
                "target": target,
                "status": "proved",
            }
        )
        steps.append(
            {
                "id": "step-observation-" + claim_id,
                "claim": claim_id,
                "depth": 0,
                "reason": "observation",
                "page": 2,
                "object": object_id,
                "source": source,
                "target": target,
                "premises": {"observation": observation_id},
                "status": "verified",
                "info": "ext-rs secondary computes the d2 differential from secondary Steenrod operations.",
            }
        )
        steps.append(
            {
                "id": "step-literature-" + claim_id,
                "claim": claim_id,
                "depth": 0,
                "reason": "literature",
                "page": 2,
                "object": object_id,
                "source": source,
                "target": target,
                "premises": {"literature": lit_id},
                "status": "literature",
                "info": "Matches the recorded Wang-Xu source at the same source and target coordinates.",
            }
        )

    log = {
        "schema": SCHEMA,
        "generated_by": "prototype/ext-rs/build_d2_proof.py",
        "objects": objects,
        "maps": [],
        "products": [],
        "cofibers": [],
        "mahowald_certificates": [],
        "observations": logged_observations,
        "literature": literature,
        "claims": claims,
        "steps": steps,
        "notes": (
            "v1 proof log: computed d2 observations and literature records stay "
            "separate. Each claim carries an observation step plus a literature "
            "step. Literature alone never proves a claim."
        ),
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(log, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {args.out} ({len(claims)} proved claims, {len(logged_observations)} observations)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
