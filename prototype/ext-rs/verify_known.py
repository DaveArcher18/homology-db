#!/usr/bin/env python3
"""Verify bounded ext-rs Ext computations against published tables and identities.

Checks run locally against the pinned upstream ext-rs binaries:

1. p = 2 sphere S^0 Ext_A(F_2, F_2) against the SeqSee/Isaksen classical Adams E_2
   chart (SeqSee repository, pinned commit). SeqSee truncates the h0 tower at
   stem 0 after s = 3; those omitted cells are reported separately, never hidden.
2. p = 3 sphere S^0 against the explicitly placed classes in Ravenel's green book
   p = 3 chart, as copied into CTAN spectralsequences examples/ASS-S_3.tex.
3. Low-degree odd-prime structure for p = 5, 7, 11: the degree-one Ext classes
   and the stem-0 h0 tower.
4. Agreement of the Adem and Milnor basis computations for the p = 3 and p = 5
   spheres; p = 7 and p = 11 are also compared when the local Milnor q-degree
   overflow patch is applied (otherwise the upstream bug is recorded as blocked).
5. Agreement of the corpus adapter with upstream preset modules S_2 and C2
   (C2 is the shifted reduced real projective plane RP^2).
6. Unit splitting: for RP^2 at p = 2 and CP^3 at p = 3, the full unreduced
   stable Ext is the direct sum of the sphere Ext and the reduced module Ext.

The script is bounded, read-only with respect to corpus/D1/production, and writes
only the optional JSON report.
"""
from __future__ import annotations

import argparse
import collections
import json
import sys
import urllib.request
from pathlib import Path

import adapt_corpus
import run_ext

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
CORPUS = ROOT / "corpus" / "cohomology-tables-v1" / "spaces"
DEFAULT_BIN_DIR = Path("/tmp/sseq/ext/target/release/examples")
DEFAULT_EXT_RS_REPO = Path("/tmp/sseq")
DEFAULT_OUT = HERE / "results" / "known-verification.json"

SEQSEE_COMMIT = "0d58da078357ee065f9554ee09c0d27fa52b814f"
SEQSEE_URL = (
    "https://raw.githubusercontent.com/JoeyBF/SeqSee/"
    f"{SEQSEE_COMMIT}/json/Adams-classical-E2.json"
)
SEQSEE_CACHE = Path("/tmp/homology-db-ext-rs/Adams-classical-E2.json")
SEQSEE_CSV_URL = (
    "https://raw.githubusercontent.com/JoeyBF/SeqSee/"
    f"{SEQSEE_COMMIT}/csv/Adams-classical-E2.csv"
)
GREEN_BOOK_P3_URL = (
    "https://mirrors.qlu.edu.cn/CTAN/graphics/pgf/contrib/spectralsequences/examples/ASS-S_3.tex"
)

# Explicit coordinates in ASS-S_3.tex (x = stem n, y = Adams filtration s).
# The file header says it is copied from page 11 of Ravenel's green book.
GREEN_BOOK_P3_CLASSES = [
    {"n": 0, "s": 1, "name": "a_0"},
    {"n": 3, "s": 1, "name": "h_0"},
    {"n": 7, "s": 2, "name": None},
    {"n": 11, "s": 1, "name": "h_1"},
    {"n": 15, "s": 4, "name": None},
    {"n": 23, "s": 3, "name": None},
    {"n": 26, "s": 2, "name": "k_0"},
    {"n": 27, "s": 7, "name": None},
    {"n": 34, "s": 2, "name": "b_{11}"},
    {"n": 35, "s": 1, "name": "h_2"},
    {"n": 38, "s": 7, "name": None},
    {"n": 39, "s": 10, "name": None},
]


def load_space(slug: str) -> dict:
    return json.loads((CORPUS / f"{slug}.json").read_text(encoding="utf-8"))


def grid_for(
    space: dict,
    prime: int,
    *,
    reduced: bool,
    max_t: int,
    max_s: int,
    bin_dir: Path,
    timeout: float,
    algebra_notation: str | None = None,
) -> dict[tuple[int, int], int]:
    module = adapt_corpus.build_module(space, prime, reduced=reduced)
    if algebra_notation is not None:
        module["algebra"] = {"notation": algebra_notation}
    result = run_ext.run_module(module, "stable", max_s, max_t, None, bin_dir, timeout)
    return {(cell["n"], cell["s"]): cell["dim"] for cell in result["cells"]}


def grid_from_json(
    module_path: Path,
    *,
    max_t: int,
    max_s: int,
    bin_dir: Path,
    timeout: float,
) -> dict[tuple[int, int], int]:
    module = json.loads(module_path.read_text(encoding="utf-8"))
    result = run_ext.run_module(module, "stable", max_s, max_t, None, bin_dir, timeout)
    return {(cell["n"], cell["s"]): cell["dim"] for cell in result["cells"]}


def load_seqsee_grid(path: Path) -> collections.Counter:
    data = json.loads(path.read_text(encoding="utf-8"))
    return collections.Counter(
        (node["x"], node["y"])
        for node in data.get("nodes", {}).values()
        if "x" in node and "y" in node
    )


def ensure_seqsee(path: Path | None) -> Path:
    if path is not None:
        return path
    if not SEQSEE_CACHE.exists():
        SEQSEE_CACHE.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(SEQSEE_URL, timeout=60) as response:
            SEQSEE_CACHE.write_bytes(response.read())
    return SEQSEE_CACHE


def compare_seqsee(
    ours: dict[tuple[int, int], int],
    seqsee: collections.Counter,
    *,
    max_t: int,
    max_s: int,
) -> dict:
    matched = 0
    mismatches = []
    known_truncated = []
    for (n, s), dim in sorted(ours.items()):
        if n < 0 or s < 0 or s > max_s or n + s > max_t:
            continue
        other = seqsee.get((n, s), 0)
        if dim == other:
            matched += 1
        elif n == 0 and s >= 4 and other == 0 and dim == 1:
            known_truncated.append(
                {
                    "n": n,
                    "s": s,
                    "ours": dim,
                    "seqsee": other,
                    "reason": "SeqSee chart truncates the stem-0 h0 tower at h0^3 (CSV h0info=loc)",
                }
            )
        else:
            mismatches.append({"n": n, "s": s, "ours": dim, "seqsee": other})
    for (n, s), dim in sorted(seqsee.items()):
        if n < 0 or s < 0 or s > max_s or n + s > max_t:
            continue
        if ours.get((n, s), 0) == 0 and dim > 0:
            mismatches.append({"n": n, "s": s, "ours": 0, "seqsee": dim})
    return {
        "matched_ours_cells": matched,
        "ours_cells_in_range": sum(
            1 for (n, s) in ours if 0 <= n and 0 <= s <= max_s and n + s <= max_t
        ),
        "seqsee_nonzero_cells_in_range": sum(
            1 for (n, s) in seqsee if 0 <= n and 0 <= s <= max_s and n + s <= max_t
        ),
        "known_truncated": known_truncated,
        "mismatches": mismatches,
        "passed": not mismatches,
    }


def check_seqsee_sphere2(bin_dir: Path, timeout: float, seqsee_path: Path) -> dict:
    max_t, max_s = 45, 12
    ours = grid_for(
        load_space("sphere-0"), 2, reduced=True, max_t=max_t, max_s=max_s,
        bin_dir=bin_dir, timeout=timeout,
    )
    seqsee = load_seqsee_grid(seqsee_path)
    result = compare_seqsee(ours, seqsee, max_t=max_t, max_s=max_s)
    return {
        "name": "p=2 sphere Ext vs SeqSee classical Adams E_2 chart",
        "source": SEQSEE_URL,
        "range": {"max_t": max_t, "max_s": max_s},
        **result,
    }


def check_green_book_sphere3(bin_dir: Path, timeout: float) -> dict:
    max_t, max_s = 50, 11
    ours = grid_for(
        load_space("sphere-0"), 3, reduced=True, max_t=max_t, max_s=max_s,
        bin_dir=bin_dir, timeout=timeout,
    )
    rows = []
    mismatches = []
    for entry in GREEN_BOOK_P3_CLASSES:
        dim = ours.get((entry["n"], entry["s"]), 0)
        rows.append({**entry, "ours_dim": dim})
        if dim != 1:
            mismatches.append({**entry, "ours_dim": dim, "expected_dim": 1})
    return {
        "name": "p=3 sphere Ext vs Ravenel green book named/placed classes",
        "source": GREEN_BOOK_P3_URL,
        "range": {"max_t": max_t, "max_s": max_s},
        "checked_classes": rows,
        "mismatches": mismatches,
        "passed": not mismatches,
    }


def check_odd_low_degree(bin_dir: Path, timeout: float) -> dict:
    results = []
    for prime in (5, 7, 11):
        ours = grid_for(
            load_space("sphere-0"), prime, reduced=True, max_t=16, max_s=4,
            bin_dir=bin_dir, timeout=timeout,
        )
        s0 = {n: dim for (n, s), dim in ours.items() if s == 0}
        s1 = {n: dim for (n, s), dim in ours.items() if s == 1}
        expected_s1 = {0: 1}
        if 2 * prime - 2 <= 16:
            expected_s1[2 * prime - 3] = 1
        tower = all(ours.get((0, s), 0) == 1 for s in range(0, 5))
        passed = s0 == {0: 1} and s1 == expected_s1 and tower
        results.append(
            {
                "prime": prime,
                "s0": s0,
                "s1": s1,
                "expected_s1": expected_s1,
                "h0_tower_s0_to_4": tower,
                "passed": passed,
            }
        )
    return {
        "name": "low-degree odd-prime sphere structure (p=5,7,11)",
        "range": {"max_t": 16, "max_s": 4},
        "cases": results,
        "passed": all(case["passed"] for case in results),
    }


def check_adem_milnor(bin_dir: Path, timeout: float, require_odd: bool = False) -> dict:
    cases = []
    blocked = []
    for prime, max_t, max_s in ((3, 50, 11), (5, 16, 4), (7, 16, 4), (11, 16, 4)):
        space = load_space("sphere-0")
        adem = grid_for(
            space, prime, reduced=True, max_t=max_t, max_s=max_s,
            bin_dir=bin_dir, timeout=timeout,
        )
        try:
            milnor = grid_for(
                space, prime, reduced=True, max_t=max_t, max_s=max_s,
                bin_dir=bin_dir, timeout=timeout, algebra_notation="milnor",
            )
        except run_ext.RunnerError as error:
            if prime in (7, 11) and (
                "Index out of bounds" in str(error) or "panicked" in str(error)
            ):
                blocked.append(prime)
                cases.append(
                    {
                        "prime": prime,
                        "range": {"max_t": max_t, "max_s": max_s},
                        "adem_cells": len(adem),
                        "status": "blocked_upstream_milnor_bug",
                        "patch": "prototype/ext-rs/patches/sseq-milnor-odd-prime-q-degree-overflow.patch",
                        "error": str(error).splitlines()[0][:300],
                        "equal": None,
                    }
                )
                continue
            raise
        cases.append(
            {
                "prime": prime,
                "range": {"max_t": max_t, "max_s": max_s},
                "adem_cells": len(adem),
                "milnor_cells": len(milnor),
                "status": "compared",
                "equal": adem == milnor,
            }
        )
    mismatches = [case for case in cases if case.get("equal") is False]
    return {
        "name": "Adem and Milnor basis sphere computations agree",
        "cases": cases,
        "blocked_primes": blocked,
        "patch": "prototype/ext-rs/patches/sseq-milnor-odd-prime-q-degree-overflow.patch",
        "strict_odd_required": require_odd,
        "passed": not mismatches and (not require_odd or not blocked),
    }


def check_presets(bin_dir: Path, timeout: float, ext_rs_repo: Path) -> dict:
    modules = ext_rs_repo / "ext" / "steenrod_modules"
    adapted_sphere = grid_for(
        load_space("sphere-0"), 2, reduced=True, max_t=16, max_s=8,
        bin_dir=bin_dir, timeout=timeout,
    )
    preset_s2 = grid_from_json(
        modules / "S_2.json", max_t=16, max_s=8, bin_dir=bin_dir, timeout=timeout,
    )
    preset_c2 = grid_from_json(
        modules / "C2.json", max_t=17, max_s=8, bin_dir=bin_dir, timeout=timeout,
    )
    rp2_reduced = grid_for(
        load_space("real-projective-space-2"), 2, reduced=True, max_t=18, max_s=8,
        bin_dir=bin_dir, timeout=timeout,
    )
    shifted_c2 = {(n + 1, s): dim for (n, s), dim in preset_c2.items()}
    return {
        "name": "corpus adapter agrees with upstream preset modules S_2 and C2",
        "sources": {
            "S_2": str(modules / "S_2.json"),
            "C2": str(modules / "C2.json"),
        },
        "sphere_matches_preset_S_2": adapted_sphere == preset_s2,
        "rp2_reduced_matches_shifted_preset_C2": rp2_reduced == shifted_c2,
        "sphere_cells": len(adapted_sphere),
        "rp2_cells": len(rp2_reduced),
        "passed": adapted_sphere == preset_s2 and rp2_reduced == shifted_c2,
    }


def check_unit_splitting(bin_dir: Path, timeout: float) -> dict:
    cases = []
    sphere0 = load_space("sphere-0")
    for slug, prime, max_t in (
        ("real-projective-space-2", 2, 16),
        ("complex-projective-space-3", 3, 16),
    ):
        space = load_space(slug)
        max_s = 4
        full = grid_for(
            space, prime, reduced=False, max_t=max_t, max_s=max_s,
            bin_dir=bin_dir, timeout=timeout,
        )
        reduced = grid_for(
            space, prime, reduced=True, max_t=max_t, max_s=max_s,
            bin_dir=bin_dir, timeout=timeout,
        )
        sphere = grid_for(
            sphere0, prime, reduced=True, max_t=max_t, max_s=max_s,
            bin_dir=bin_dir, timeout=timeout,
        )
        expected = collections.Counter(sphere) + collections.Counter(reduced)
        expected = {key: dim for key, dim in expected.items() if dim}
        cases.append(
            {
                "space": slug,
                "prime": prime,
                "range": {"max_t": max_t, "max_s": max_s},
                "full_cells": len(full),
                "sphere_plus_reduced_cells": len(expected),
                "equal": full == expected,
            }
        )
    return {
        "name": "unit splitting: full unreduced stable Ext = sphere Ext + reduced Ext",
        "cases": cases,
        "passed": all(case["equal"] for case in cases),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bin-dir", type=Path, default=DEFAULT_BIN_DIR)
    parser.add_argument("--ext-rs-repo", type=Path, default=DEFAULT_EXT_RS_REPO)
    parser.add_argument("--seqsee-json", type=Path, default=None)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--timeout", type=float, default=120.0)
    parser.add_argument(
        "--require-odd-milnor",
        action="store_true",
        help="fail if the upstream p=7/p=11 Milnor panic is not fixed",
    )
    args = parser.parse_args(argv)

    if not args.bin_dir.is_dir():
        print(f"missing ext-rs binaries at {args.bin_dir}", file=sys.stderr)
        return 1
    try:
        seqsee_path = ensure_seqsee(args.seqsee_json)
    except Exception as error:  # noqa: BLE001 - surface network/read failure clearly
        print(f"could not load SeqSee JSON ({SEQSEE_URL}): {error}", file=sys.stderr)
        return 1

    checks = [
        check_seqsee_sphere2(args.bin_dir, args.timeout, seqsee_path),
        check_green_book_sphere3(args.bin_dir, args.timeout),
        check_odd_low_degree(args.bin_dir, args.timeout),
        check_adem_milnor(args.bin_dir, args.timeout, require_odd=args.require_odd_milnor),
        check_presets(args.bin_dir, args.timeout, args.ext_rs_repo),
        check_unit_splitting(args.bin_dir, args.timeout),
    ]
    report = {
        "generated_by": "prototype/ext-rs/verify_known.py",
        "upstream": {
            "repository": "https://github.com/SpectralSequences/sseq",
            "commit": "49b3f0b5341535d6b3b7709d309634491957ba6e",
            "bin_dir": str(args.bin_dir),
        },
        "sources": {
            "seqsee": SEQSEE_URL,
            "green_book_p3": GREEN_BOOK_P3_URL,
        },
        "checks": checks,
        "all_passed": all(check["passed"] for check in checks),
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    for check in checks:
        print(f"{'PASS' if check['passed'] else 'FAIL'}  {check['name']}")
    print(f"wrote {args.out}")
    return 0 if report["all_passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
