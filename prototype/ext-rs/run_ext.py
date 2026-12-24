#!/usr/bin/env python3
"""Run ext-rs on corpus modules at p=2,3,5,7,11 in stable or unstable mode.

This is a prototype driver for the spectral-sequence preview.  It writes the
generated module JSON to a temporary directory, invokes the upstream `resolve`
or `resolve_unstable` example binary, and records the parsed characters with
their (s, n, t) coordinates.  It never writes D1 or production data.

The upstream binaries are built separately from the pinned sseq checkout, for
example:

    cargo build --release --example resolve --example resolve_unstable

Set `EXT_RS_BIN_DIR` to the directory containing those binaries, for example
`/tmp/sseq/ext/target/release/examples`.
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

import adapt_corpus

DEFAULT_BIN_DIR = Path("/tmp/sseq/ext/target/release/examples")
DEFAULT_OUT = Path(__file__).resolve().parent / "results" / "selected-spaces.json"
SYMBOL_DIM = {
    " ": 0,
    "·": 1,
    ":": 2,
    "∴": 3,
    "⁘": 4,
    "⁙": 5,
    "⠿": 6,
    "⡿": 7,
    "⣿": 8,
    "9": 9,
}


class RunnerError(RuntimeError):
    pass


def module_min_degree(module: dict) -> int:
    if not module["gens"]:
        raise RunnerError("module has no basis classes")
    return min(module["gens"].values())


def parse_grid(stdout: str, min_degree: int, mode: str, max_s: int) -> dict:
    """Parse ext-rs graded_dimension_string cells.

    Rows are printed from the highest computed s downwards.  Leading all-zero
    rows are omitted by ext-rs, so a printed line with row index i corresponds
    to s = line_count - 1 - i.  Each cell occupies a character followed by a
    space.  Coordinates follow ext-rs's convention t = min_degree + s + k and
    n = t - s = min_degree + k.
    """
    lines = stdout.splitlines()
    while lines and lines[-1] == "":
        lines.pop()
    cells = []
    large = []
    row_count = len(lines)
    for index, line in enumerate(lines):
        if len(line) % 2 != 0:
            raise RunnerError(f"unexpected grid line width {len(line)}: {line!r}")
        s = row_count - 1 - index
        for k in range(0, len(line), 2):
            symbol = line[k]
            dim = SYMBOL_DIM.get(symbol)
            if dim is None:
                if symbol != "*":
                    raise RunnerError(f"unknown grid symbol {symbol!r}")
                t = min_degree + s + k // 2
                large.append({"s": s, "n": t - s, "t": t, "symbol": symbol, "dim": None})
                continue
            if dim == 0:
                continue
            t = min_degree + s + k // 2
            cells.append({"s": s, "n": t - s, "t": t, "dim": dim, "symbol": symbol})
    cells.sort(key=lambda cell: (cell["s"], cell["n"]))
    large.sort(key=lambda cell: (cell["s"], cell["n"]))
    return {
        "mode": mode,
        "min_degree": min_degree,
        "requested_max_s": max_s,
        "row_count": row_count,
        "cells": cells,
        "large_cells": large,
    }


def run_module(
    module: dict,
    mode: str,
    max_s: int,
    max_t: int | None,
    max_n: int | None,
    bin_dir: Path,
    timeout: float,
) -> dict:
    if mode not in ("stable", "unstable"):
        raise RunnerError(f"unknown mode {mode!r}")
    binary = bin_dir / ("resolve" if mode == "stable" else "resolve_unstable")
    if not binary.is_file():
        raise RunnerError(
            f"missing ext-rs binary {binary}; build examples or set EXT_RS_BIN_DIR"
        )
    if mode == "stable" and max_t is None:
        raise RunnerError("stable run needs --max-t")
    if mode == "unstable" and max_n is None:
        raise RunnerError("unstable run needs --max-n")
    limit = max_t if mode == "stable" else max_n
    min_degree = module_min_degree(module)
    with tempfile.TemporaryDirectory(prefix="homology-ext-rs-") as directory:
        module_path = Path(directory) / "module.json"
        module_path.write_text(json.dumps(module, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        stdin = f"{module_path}\n\n{limit}\n{max_s}\n"
        completed = subprocess.run(
            [str(binary)],
            input=stdin,
            text=True,
            capture_output=True,
            timeout=timeout,
            check=False,
        )
    if completed.returncode != 0:
        raise RunnerError(
            f"{binary.name} failed ({completed.returncode}) for {module.get('name')}: "
            f"{completed.stderr.strip() or completed.stdout.strip()}"
        )
    grid = parse_grid(completed.stdout, min_degree, mode, max_s)
    return {
        "mode": mode,
        "parameters": (
            {"max_t": max_t, "max_s": max_s}
            if mode == "stable"
            else {"max_n": max_n, "max_s": max_s}
        ),
        **grid,
        "raw": completed.stdout,
    }


def provenance(space: dict, prime: int) -> dict:
    record = space.get("steenrod", {}).get(str(prime), {})
    coverage = space.get("coverage") or {}
    return {
        "status": record.get("status"),
        "engine": (record.get("computation") or {}).get("engine"),
        "coverage": coverage.get("kind"),
        "computed_through_degree": coverage.get("computed_through_degree"),
        "upper_vanishing_starts_at": coverage.get("upper_vanishing_starts_at"),
    }


def betti(space: dict, prime: int) -> dict[str, int]:
    degrees = space["theories"][f"HF_{prime}"]["cohomology"]["degrees"]
    return {str(entry["degree"]): entry["rank"] for entry in degrees if entry["rank"]}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spaces", nargs="+", help="corpus slugs or explicit JSON paths")
    parser.add_argument("--corpus-root", type=Path, default=adapt_corpus.DEFAULT_CORPUS)
    parser.add_argument("--prime", default="2", help="prime, comma list, or all (default: 2)")
    parser.add_argument("--mode", choices=("stable", "unstable", "both"), default="both")
    parser.add_argument("--max-t", type=int, default=12, help="stable maximum t (default: 12)")
    parser.add_argument("--max-n", type=int, default=12, help="unstable maximum stem n (default: 12)")
    parser.add_argument("--max-s", type=int, default=4, help="maximum Adams filtration s (default: 4)")
    parser.add_argument("--timeout", type=float, default=120.0, help="per-computation timeout in seconds")
    parser.add_argument("--allow-derived", action="store_true", help="allow derived projective Steenrod records")
    parser.add_argument("--bin-dir", type=Path, default=None, help="directory with ext-rs resolve binaries")
    parser.add_argument("--ext-rs-repo", type=Path, default=Path(os.environ.get("EXT_RS_REPO", "/tmp/sseq")))
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args(argv)

    bin_dir = args.bin_dir or Path(os.environ.get("EXT_RS_BIN_DIR", DEFAULT_BIN_DIR))
    if args.prime == "all":
        primes = list(adapt_corpus.PRIMES)
    else:
        try:
            primes = [int(part) for part in args.prime.split(",")]
        except ValueError:
            print(f"bad --prime value {args.prime!r}", file=sys.stderr)
            return 1
    if not primes or any(prime not in adapt_corpus.PRIMES for prime in primes):
        print(f"unsupported --prime value {args.prime!r}", file=sys.stderr)
        return 1

    ext_rs_commit = None
    try:
        ext_rs_commit = subprocess.run(
            ["git", "-C", str(args.ext_rs_repo), "rev-parse", "HEAD"],
            capture_output=True,
            text=True,
            check=False,
        ).stdout.strip() or None
    except OSError:
        pass

    records = []
    for spec in args.spaces:
        space_spec, separator, prime_text = spec.rpartition(":")
        if separator:
            try:
                space_primes = [int(prime_text)]
            except ValueError:
                print(f"bad space prime selector {spec!r}", file=sys.stderr)
                return 1
        else:
            space_spec = spec
            space_primes = primes
        path = Path(space_spec)
        if not path.exists():
            path = args.corpus_root / f"{space_spec}.json"
        with path.open(encoding="utf-8") as handle:
            space = json.load(handle)
        for prime in space_primes:
            if prime not in adapt_corpus.PRIMES:
                print(f"unsupported prime {prime} in {spec!r}", file=sys.stderr)
                return 1
            record = {
                "space": space.get("slug") or path.stem,
                "name": space.get("name") or path.stem,
                "prime": prime,
                "provenance": provenance(space, prime),
                "betti": betti(space, prime),
            }
            if args.mode in ("stable", "both"):
                module = adapt_corpus.build_module(space, prime, reduced=False, allow_derived=args.allow_derived)
                record["stable"] = run_module(module, "stable", args.max_s, args.max_t, None, bin_dir, args.timeout)
            if args.mode in ("unstable", "both"):
                reduced = adapt_corpus.build_module(space, prime, reduced=True, allow_derived=args.allow_derived)
                record["unstable"] = run_module(reduced, "unstable", args.max_s, None, args.max_n, bin_dir, args.timeout)
            records.append(record)
            modes = [mode for mode in ("stable", "unstable") if mode in record]
            counts = ", ".join(f"{mode}={len(record[mode]['cells'])}" for mode in modes)
            print(f"{record['space']} p={prime}: {counts}")

    payload = {
        "generated_by": "prototype/ext-rs/run_ext.py",
        "upstream": {
            "repository": "https://github.com/SpectralSequences/sseq",
            "commit": ext_rs_commit,
            "binaries": str(bin_dir),
        },
        "warning": (
            "Bounded Adams E2 computations for local preview. No D1 writes or production "
            "changes are in this file; optional d2 observations can be attached separately "
            "by update_preview_d2.py."
        ),
        "records": records,
    }
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {args.out} ({len(records)} records)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
