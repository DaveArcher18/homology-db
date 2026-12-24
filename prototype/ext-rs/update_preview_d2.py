#!/usr/bin/env python3
"""Attach bounded d2 observations to a selected-spaces preview record.

This is a local preview helper only. It replaces the matching stable E2 grid
with the E2 grid used to validate the secondary run and adds nonzero d2
observations as `differentials` edges for the preview chart. No D1 or
production data is touched.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_OBSERVATIONS = HERE / "results" / "d2-rp2-observations.json"
DEFAULT_SELECTED = HERE / "results" / "selected-spaces.json"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--observations", type=Path, default=DEFAULT_OBSERVATIONS)
    parser.add_argument("--selected", type=Path, default=DEFAULT_SELECTED)
    parser.add_argument("--space", default="real-projective-space-2")
    parser.add_argument("--prime", type=int, default=2)
    args = parser.parse_args(argv)

    observations_payload = json.loads(args.observations.read_text(encoding="utf-8"))
    selected_payload = json.loads(args.selected.read_text(encoding="utf-8"))

    record = next(
        (
            item
            for item in selected_payload["records"]
            if item["space"] == args.space and item["prime"] == args.prime
        ),
        None,
    )
    if record is None:
        raise SystemExit(f"record {args.space}:{args.prime} not found in {args.selected}")
    if record.get("stable") is None:
        raise SystemExit(f"record {args.space}:{args.prime} has no stable computation")

    stable = record["stable"]
    stable["parameters"] = {
        "max_t": observations_payload["e2_parameters"]["max_t"],
        "max_s": observations_payload["e2_parameters"]["max_s"],
    }
    stable["cells"] = [
        {
            "n": cell["n"],
            "s": cell["s"],
            "t": cell["t"],
            "dim": cell["dim"],
            "symbol": cell.get("symbol", ""),
        }
        for cell in observations_payload["e2_cells"]
    ]
    stable["large_cells"] = [
        cell for cell in stable.get("large_cells", []) if cell.get("n", 0) >= 0
    ]
    stable["differentials"] = [
        {
            "page": 2,
            "source": {
                "n": obs["source"]["n"],
                "s": obs["source"]["s"],
                "basis_index": obs["source"]["basis_index"],
            },
            "target": {
                "n": obs["target"]["n"],
                "s": obs["target"]["s"],
                "coefficients": obs["coefficients"],
            },
            "provenance": "ext-rs secondary observation",
            "observation": obs["id"],
        }
        for obs in observations_payload["observations"]
        if obs["nonzero"]
    ]
    selected_payload["warning"] = (
        "Bounded Adams E2 computations for local preview; the RP^2 p=2 record "
        "includes d2 observations from ext-rs secondary. No D1 writes or "
        "production changes are in this file."
    )
    args.selected.write_text(
        json.dumps(selected_payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(
        f"updated {args.selected}: {args.space}:{args.prime} has "
        f"{len(stable['differentials'])} d2 differentials"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
