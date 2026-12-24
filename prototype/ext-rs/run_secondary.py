#!/usr/bin/env python3
"""Run the ext-rs `secondary` example and record its d2 observations.

The upstream `secondary` example computes d2 differentials in the Adams
spectral sequence from secondary Steenrod operations.  The pinned implementation
uses the Milnor basis and currently aborts at odd primes; this runner therefore
accepts only p = 2 modules and reports that limitation explicitly.

The output is a data artifact for local research only.  It never writes corpus,
D1, or production data.
"""
from __future__ import annotations

import argparse
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

import adapt_corpus
import run_ext

HERE = Path(__file__).resolve().parent
DEFAULT_BIN_DIR = Path("/tmp/sseq/ext/target/release/examples")
DEFAULT_EXT_RS_REPO = Path("/tmp/sseq")
DEFAULT_OUT = HERE / "results" / "d2-observations.json"

LINE_RE = re.compile(
    r"^d_2 x_\((?P<n>\d+),\s*(?P<s>\d+),\s*(?P<index>\d+)\) = \[(?P<vec>[^\]]*)\]$"
)


class SecondaryError(RuntimeError):
    pass


def parse_secondary(stdout: str, dims: dict[tuple[int, int], int]) -> list[dict]:
    observations = []
    for line in stdout.splitlines():
        line = line.strip()
        if not line:
            continue
        match = LINE_RE.match(line)
        if not match:
            raise SecondaryError(f"unexpected secondary output line: {line!r}")
        n = int(match.group("n"))
        s = int(match.group("s"))
        index = int(match.group("index"))
        raw_vec = match.group("vec").strip()
        coefficients = [int(part.strip()) for part in raw_vec.split(",") if part.strip()]
        if not coefficients:
            raise SecondaryError(f"empty differential vector in line: {line!r}")
        target_n, target_s = n - 1, s + 2
        source_dim = dims.get((n, s), 0)
        target_dim = dims.get((target_n, target_s), 0)
        if source_dim <= 0 or index >= source_dim:
            raise SecondaryError(
                f"source basis index {index} out of range for (n={n}, s={s}, dim={source_dim})"
            )
        if len(coefficients) != target_dim:
            raise SecondaryError(
                f"d2 target (n={target_n}, s={target_s}) has dim {target_dim}, "
                f"but vector length is {len(coefficients)} in {line!r}"
            )
        observations.append(
            {
                "source": {
                    "n": n,
                    "s": s,
                    "t": n + s,
                    "basis_index": index,
                    "dim": source_dim,
                },
                "target": {
                    "n": target_n,
                    "s": target_s,
                    "t": target_n + target_s,
                    "dim": target_dim,
                },
                "coefficients": coefficients,
                "nonzero": any(coefficients),
                "raw": line,
            }
        )
    for ordinal, observation in enumerate(observations):
        observation["id"] = f"obs-{ordinal:04d}"
    return observations


def load_module_from_space(space_slug: str, prime: int, reduced: bool, allow_derived: bool) -> tuple[dict, dict]:
    path = adapt_corpus.DEFAULT_CORPUS / f"{space_slug}.json"
    space = json.loads(path.read_text(encoding="utf-8"))
    module = adapt_corpus.build_module(space, prime, reduced=reduced, allow_derived=allow_derived)
    return space, module


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--module", type=Path, help="ext-rs module JSON path")
    source.add_argument("--space", help="corpus space slug, e.g. sphere-0")
    parser.add_argument("--prime", type=int, default=2, help="prime for --space (default: 2; only 2 is supported)")
    parser.add_argument("--reduced", action="store_true", help="remove the degree-zero unit for --space")
    parser.add_argument("--allow-derived", action="store_true", help="allow derived corpus records for --space")
    parser.add_argument("--label", default=None, help="object label for the observation file")
    parser.add_argument("--max-n", type=int, default=30)
    parser.add_argument("--max-s", type=int, default=7)
    parser.add_argument("--timeout", type=float, default=120.0)
    parser.add_argument("--bin-dir", type=Path, default=DEFAULT_BIN_DIR)
    parser.add_argument("--ext-rs-repo", type=Path, default=DEFAULT_EXT_RS_REPO)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    if args.prime != 2:
        print("ext-rs secondary is only implemented for p=2 (pinned upstream limitation)", file=sys.stderr)
        return 2
    binary = args.bin_dir / "secondary"
    if not binary.is_file():
        print(f"missing ext-rs secondary binary at {binary}", file=sys.stderr)
        return 1

    space = None
    if args.space:
        try:
            space, module = load_module_from_space(args.space, args.prime, args.reduced, args.allow_derived)
        except Exception as error:  # noqa: BLE001
            print(f"could not build module for {args.space}: {error}", file=sys.stderr)
            return 1
        module_name = args.label or space.get("slug") or args.space
        label = args.label or space.get("name") or args.space
    else:
        try:
            module = json.loads(args.module.read_text(encoding="utf-8"))
        except Exception as error:  # noqa: BLE001
            print(f"could not read module {args.module}: {error}", file=sys.stderr)
            return 1
        module_name = args.module.stem
        label = args.label or module.get("name") or module_name

    module_prime = module.get("p")
    if module_prime != 2:
        print(
            f"ext-rs secondary is only implemented for p=2 (module p={module_prime})",
            file=sys.stderr,
        )
        return 2

    # The secondary example asks for Max n and Max s and resolves through that
    # stem.  Resolve the same module to t <= max_n + max_s so every target cell
    # is available for dimension validation.
    dims: dict[tuple[int, int], int] = {}
    try:
        e2 = run_ext.run_module(
            module,
            "stable",
            args.max_s,
            args.max_n + args.max_s,
            None,
            args.bin_dir,
            args.timeout,
        )
        dims = {(cell["n"], cell["s"]): cell["dim"] for cell in e2["cells"]}
    except run_ext.RunnerError as error:
        print(f"could not compute E2 reference grid: {error}", file=sys.stderr)
        return 1

    with tempfile.TemporaryDirectory(prefix="homology-ext-rs-secondary-") as directory:
        module_path = Path(directory) / "module.json"
        module_path.write_text(json.dumps(module, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        completed = subprocess.run(
            [str(binary)],
            input=f"{module_path}\n\n{args.max_n}\n{args.max_s}\n",
            text=True,
            capture_output=True,
            timeout=args.timeout,
            check=False,
        )
    if completed.returncode != 0:
        detail = completed.stderr.strip() or completed.stdout.strip()
        print(f"secondary failed ({completed.returncode}): {detail}", file=sys.stderr)
        return 1
    try:
        observations = parse_secondary(completed.stdout, dims)
    except SecondaryError as error:
        print(f"could not parse secondary output: {error}", file=sys.stderr)
        return 1

    commit = None
    try:
        commit = subprocess.run(
            ["git", "-C", str(args.ext_rs_repo), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            check=False,
        ).stdout.strip() or None
    except OSError:
        pass

    payload = {
        "generated_by": "prototype/ext-rs/run_secondary.py",
        "engine": "ext-rs secondary example",
        "upstream": {
            "repository": "https://github.com/SpectralSequences/sseq",
            "commit": commit,
            "binaries": str(args.bin_dir),
            "note": "The pinned secondary example only supports p=2.",
        },
        "object": {
            "id": module_name,
            "label": label,
            "kind": "space" if space else "module",
            "space": space.get("slug") if space else None,
            "prime": 2,
            "module": {
                "name": module.get("name") or module_name,
                "min_degree": min(module.get("gens", {}).values()) if module.get("gens") else None,
                "reduced": bool(args.reduced) if space else None,
            },
        },
        "parameters": {"max_n": args.max_n, "max_s": args.max_s},
        "e2_parameters": {"max_t": args.max_n + args.max_s, "max_s": args.max_s},
        "e2_cells": e2["cells"],
        "observations": observations,
        "nonzero_count": sum(1 for item in observations if item["nonzero"]),
        "warning": (
            "Bounded d2 observations from the ext-rs secondary example. "
            "This is local research data; no D1 or production writes."
        ),
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(
        f"wrote {args.out} ({len(observations)} observations, "
        f"{payload['nonzero_count']} nonzero, max_n={args.max_n}, max_s={args.max_s})"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
