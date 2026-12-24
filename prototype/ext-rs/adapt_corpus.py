#!/usr/bin/env python3
"""Convert a corpus space's mod-p cohomology module to ext-rs JSON.

The corpus stores the canonical homogeneous cohomology basis in
`theories.HF_p.cohomology.degrees` and the Steenrod action in
`steenrod[p]`: `Sq^k` matrices at p=2, and `beta` plus `P^k` matrices at odd
primes.  Each operation entry is

    [op, k, source_degree, source_index, image_degree, coefficients]

where `source_index` is 1-based within the source degree and `coefficients`
are the target-degree coordinates in the canonical target basis order.

`ext-rs` writes a finite-dimensional module using only the Steenrod algebra
generators: `Sq^{2^n}` at p=2 and `b`, `P^{p^n}` at odd primes.  This adapter
emits every such generator action on every basis class within the recorded
degree range, including explicit zero actions where the corpus proves a zero
(either by instability or a stored zero column).  Missing or uncomputed slots
are errors: they are never silently treated as zero.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CORPUS = REPO_ROOT / "corpus" / "cohomology-tables-v1" / "spaces"
SAFE_LABEL = re.compile(r"[A-Za-z0-9_.]+")
PRIMES = (2, 3, 5, 7, 11)


class AdapterError(ValueError):
    pass


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise AdapterError(message)


def _image_degree(op: str, k: int | None, n: int, prime: int) -> int:
    if op == "Sq":
        return n + int(k)
    if op == "beta":
        return n + 1
    if op == "P":
        return n + 2 * int(k) * (prime - 1)
    raise AdapterError(f"unknown Steenrod operation {op!r}")


def _expected_keys(prime: int, max_degree: int) -> list[tuple[str, int | None, int]]:
    keys: list[tuple[str, int | None, int]] = []
    if prime == 2:
        for k in range(1, max_degree + 1):
            keys.extend(("Sq", k, n) for n in range(max_degree - k + 1))
        return keys
    keys.extend(("beta", None, n) for n in range(max_degree))
    k = 1
    while 2 * k * (prime - 1) <= max_degree:
        span = 2 * k * (prime - 1)
        keys.extend(("P", k, n) for n in range(max_degree - span + 1))
        k += 1
    return keys


def _check_completeness(
    space: dict,
    cohomology: dict,
    ranks: dict[int, int],
    max_degree: int,
    prime: int,
) -> None:
    if cohomology.get("complete") is True:
        return
    coverage = space.get("coverage") or {}
    _require(
        coverage.get("kind") == "complete_finite_cw",
        f"HF_{prime} cohomology is not marked complete and coverage is not "
        "complete_finite_cw; missing classes are not zero",
    )
    through = coverage.get("computed_through_degree")
    vanishes = coverage.get("upper_vanishing_starts_at")
    _require(
        isinstance(through, int) and through >= max_degree,
        f"complete_finite_cw coverage runs only through {through!r}, "
        f"below recorded degree {max_degree}",
    )
    _require(
        isinstance(vanishes, int) and vanishes <= max_degree + 1,
        f"upper_vanishing_starts_at {vanishes!r} does not prove vanishing above "
        f"recorded degree {max_degree}",
    )
    for degree, rank in ranks.items():
        if degree >= vanishes:
            _require(
                rank == 0,
                f"degree {degree} has rank {rank} at or above "
                f"upper_vanishing_starts_at {vanishes}",
            )


def load_raw_basis(space: dict, prime: int) -> tuple[dict[int, list[str]], dict[int, int], int]:
    theory = space.get("theories", {}).get(f"HF_{prime}")
    _require(theory is not None, f"space has no HF_{prime} cohomology theory")
    cohomology = theory.get("cohomology", {})
    degrees = cohomology.get("degrees")
    _require(isinstance(degrees, list) and degrees, f"HF_{prime} cohomology has no degrees")

    labels: dict[int, list[str]] = {}
    ranks: dict[int, int] = {}
    all_labels: set[str] = set()
    for entry in degrees:
        degree = entry["degree"]
        classes = entry["classes"]
        _require(degree not in labels, f"duplicate cohomology degree {degree}")
        _require(
            entry.get("rank") == len(classes),
            f"degree {degree}: rank {entry.get('rank')} != {len(classes)} labels",
        )
        for label in classes:
            _require(
                isinstance(label, str)
                and label != "0"
                and SAFE_LABEL.fullmatch(label) is not None,
                f"degree {degree}: unusable basis label {label!r}",
            )
            _require(label not in all_labels, f"duplicate basis label {label!r}")
            all_labels.add(label)
        labels[degree] = list(classes)
        ranks[degree] = len(classes)

    max_degree = max(labels)
    _require(
        sorted(labels) == list(range(max_degree + 1)),
        f"HF_{prime} cohomology degrees are not contiguous from 0 to {max_degree}",
    )
    _check_completeness(space, cohomology, ranks, max_degree, prime)
    return labels, ranks, max_degree


def parse_raw_steenrod(
    space: dict,
    prime: int,
    ranks: dict[int, int],
    max_degree: int,
    allow_derived: bool,
) -> tuple[
    dict[tuple[str, int | None, int], str],
    dict[tuple[str, int | None, int], dict[int, tuple[int, ...]]],
]:
    record = space.get("steenrod", {}).get(str(prime))
    _require(record is not None, f"space has no p={prime} Steenrod record")
    status = record.get("status")
    allowed = ("computed", "derived") if allow_derived else ("computed",)
    _require(
        status in allowed,
        f"p={prime} Steenrod status is {status!r}, expected {' or '.join(allowed)}",
    )

    expected = set(_expected_keys(prime, max_degree))
    slots: dict[tuple[str, int | None, int], str] = {}
    for slot in record.get("slots", []):
        op = slot.get("op")
        k = slot.get("k")
        n = slot.get("degree")
        m = slot.get("image_degree")
        key = (op, k, n)
        _require(key not in slots, f"duplicate slot {key}")
        _require(key in expected, f"unexpected p={prime} slot {key}")
        _require(m == _image_degree(op, k, n, prime), f"slot {key} has wrong image degree {m}")
        slot_status = slot.get("status")
        _require(
            slot_status in ("computed", "zero_by_degree"),
            f"slot {key}: status {slot_status!r} is not computed or zero_by_degree",
        )
        if slot_status == "zero_by_degree":
            if prime == 2:
                _require(op == "Sq" and k > n, f"Sq^{k} on degree {n} marked zero_by_degree")
            else:
                _require(
                    op == "P" and 2 * int(k) > n,
                    f"{op}^{k} on degree {n} marked zero_by_degree",
                )
        slots[key] = slot_status

    for key in expected:
        _require(key in slots, f"missing p={prime} slot {key}")

    operations: dict[tuple[str, int | None, int], dict[int, tuple[int, ...]]] = {}
    for entry in record.get("operations", []):
        _require(
            isinstance(entry, list) and len(entry) == 6,
            f"malformed operation entry {entry!r}",
        )
        op, k, n, source_index, m, coefficients = entry
        key = (op, k, n)
        _require(key in slots, f"operation {entry!r} has no slot")
        _require(
            slots[key] == "computed",
            f"operation {entry!r} belongs to a {slots[key]} slot",
        )
        _require(m == _image_degree(op, k, n, prime), f"operation {key} has wrong image degree")
        _require(
            1 <= source_index <= ranks.get(n, 0),
            f"operation {entry!r}: source index {source_index} out of range "
            f"1..{ranks.get(n, 0)}",
        )
        target_rank = ranks.get(m, 0)
        _require(
            isinstance(coefficients, list) and len(coefficients) == target_rank,
            f"operation {entry!r}: expected {target_rank} target coefficients",
        )
        values: list[int] = []
        for value in coefficients:
            _require(
                isinstance(value, str) and value.isdigit(),
                f"operation {entry!r}: coefficient {value!r} is not a p={prime} coordinate",
            )
            parsed = int(value)
            _require(
                0 <= parsed < prime,
                f"operation {entry!r}: coefficient {value!r} is not in F_{prime}",
            )
            values.append(parsed)
        columns = operations.setdefault(key, {})
        _require(
            source_index not in columns,
            f"duplicate operation entry for {op}, k={k}, degree {n}, index {source_index}",
        )
        columns[source_index] = tuple(values)

    for key, slot_status in slots.items():
        op, k, n = key
        m = _image_degree(op, k, n, prime)
        columns = operations.get(key, {})
        if slot_status == "zero_by_degree":
            _require(not columns, f"zero_by_degree slot {key} unexpectedly has operations")
            continue
        if ranks.get(n, 0) == 0:
            _require(not columns, f"slot {key} on zero-dimensional source unexpectedly has operations")
            continue
        for source_index in range(1, ranks[n] + 1):
            _require(
                source_index in columns,
                f"missing stored {op} (k={k}) on degree {n}, index {source_index}",
            )
        for column in columns.values():
            _require(len(column) == ranks.get(m, 0), f"wrong matrix column length for {key}")
    return slots, operations


def reduce_basis(
    labels: dict[int, list[str]],
    ranks: dict[int, int],
    slots: dict[tuple[str, int | None, int], str],
    operations: dict[tuple[str, int | None, int], dict[int, tuple[int, ...]]],
    prime: int,
    max_degree: int,
    reduced: bool,
) -> tuple[
    dict[int, list[str]],
    dict[int, int],
    dict[tuple[str, int | None, int], dict[int, tuple[int, ...]]],
]:
    if not reduced:
        return labels, ranks, operations
    _require(
        0 in labels and ranks[0] >= 1,
        "cannot remove the degree-0 unit: space has no degree-0 basis class",
    )
    if ranks[0] == 1:
        suffix = "HF_2" if prime == 2 else f"HF_{prime}"
        _require(labels[0][0] == "1", f"degree-0 unit in {suffix} is not labelled 1")
    new_labels = {degree: list(classes) for degree, classes in labels.items()}
    new_ranks = dict(ranks)
    new_labels[0] = new_labels[0][1:]
    new_ranks[0] -= 1

    def source_map(degree: int, old_index: int) -> int | None:
        if degree != 0:
            return old_index
        return None if old_index == 1 else old_index - 1

    new_operations: dict[tuple[str, int | None, int], dict[int, tuple[int, ...]]] = {}
    for key, columns in operations.items():
        op, k, n = key
        m = _image_degree(op, k, n, prime)
        mapped: dict[int, tuple[int, ...]] = {}
        for old_index, vector in columns.items():
            index = source_map(n, old_index)
            if index is None:
                continue
            if m == 0:
                vector = vector[1:]
            mapped[index] = vector
        new_operations[key] = mapped
    return new_labels, new_ranks, new_operations


class ModuleMatrices:
    """Read stored Steenrod matrices as target-by-source column lists."""

    def __init__(self, prime, ranks, slots, operations, max_degree: int) -> None:
        self.prime = prime
        self.ranks = ranks
        self.slots = slots
        self.operations = operations
        self.max_degree = max_degree

    def image_degree(self, op: str, k: int | None, n: int) -> int:
        return _image_degree(op, k, n, self.prime)

    def matrix(self, op: str, k: int | None, n: int) -> tuple[int, int, list[tuple[int, ...]]]:
        m = self.image_degree(op, k, n)
        key = (op, k, n)
        status = self.slots.get(key)
        if status is None:
            raise AdapterError(f"no slot for {op} (k={k}) from degree {n} to {m}")
        target = self.ranks.get(m, 0)
        source = self.ranks.get(n, 0)
        if status == "zero_by_degree":
            columns = [(0,) * target for _ in range(source)]
        else:
            stored = self.operations.get(key, {})
            columns = [stored.get(i, (0,) * target) for i in range(1, source + 1)]
        for column in columns:
            _require(len(column) == target, f"wrong matrix column length for {key}")
        return target, source, columns

    def multiply(self, left, right):
        target, middle, left_columns = left
        right_target, source, right_columns = right
        _require(middle == right_target, "matrix product dimension mismatch")
        rows = [[0] * source for _ in range(target)]
        for j in range(middle):
            for column_index in range(source):
                coefficient = right_columns[column_index][j]
                if coefficient:
                    for row in range(target):
                        rows[row][column_index] = (
                            rows[row][column_index]
                            + left_columns[j][row] * coefficient
                        ) % self.prime
        columns = [tuple(rows[r][c] for r in range(target)) for c in range(source)]
        return target, source, columns


def _zero(matrix) -> bool:
    _, _, columns = matrix
    return all(all(value == 0 for value in column) for column in columns)


def validate_orientation(space: dict, matrices: ModuleMatrices, prime: int, max_degree: int) -> None:
    """Check basic Steenrod algebra relations on the stored matrices."""
    slug = space.get("slug")
    if prime == 2:
        for n in range(max_degree + 1):
            if n + 2 <= max_degree:
                _require(
                    _zero(matrices.multiply(matrices.matrix("Sq", 1, n + 1), matrices.matrix("Sq", 1, n))),
                    f"Adem relation Sq^1 Sq^1 = 0 fails on degree {n} of {slug}",
                )
            if n + 4 <= max_degree:
                lhs = matrices.multiply(matrices.matrix("Sq", 2, n + 2), matrices.matrix("Sq", 2, n))
                rhs = matrices.multiply(matrices.matrix("Sq", 3, n + 1), matrices.matrix("Sq", 1, n))
                _require(lhs == rhs, f"Adem relation Sq^2 Sq^2 = Sq^3 Sq^1 fails on degree {n} of {slug}")
        return
    span1 = 2 * (prime - 1)
    for n in range(max_degree + 1):
        if n + 2 <= max_degree:
            _require(
                _zero(matrices.multiply(matrices.matrix("beta", None, n + 1), matrices.matrix("beta", None, n))),
                f"beta^2 = 0 fails on degree {n} of {slug} at p={prime}",
            )
        if n + 2 * span1 <= max_degree:
            lhs = matrices.multiply(matrices.matrix("P", 1, n + span1), matrices.matrix("P", 1, n))
            target, source, columns = matrices.matrix("P", 2, n)
            rhs = (
                target,
                source,
                [tuple((2 * value) % prime for value in column) for column in columns],
            )
            _require(lhs == rhs, f"Adem relation P^1 P^1 = 2 P^2 fails on degree {n} of {slug} at p={prime}")


def _format_action(op: str, k: int | None, source: str, targets: list[str], coefficients: tuple[int, ...], prime: int) -> str:
    terms: list[str] = []
    for target, coefficient in zip(targets, coefficients):
        value = coefficient % prime
        if value:
            terms.append(target if value == 1 else f"{value} {target}")
    rhs = " + ".join(terms) if terms else "0"
    name = f"Sq{k}" if op == "Sq" else ("b" if op == "beta" else f"P{k}")
    return f"{name} {source} = {rhs}"


def _generator_specs(prime: int, max_degree: int) -> list[tuple[str, int | None, int]]:
    specs: list[tuple[str, int | None, int]] = []
    if prime == 2:
        k = 1
        while k <= max_degree:
            specs.append(("Sq", k, k))
            k *= 2
        return specs
    specs.append(("beta", None, 1))
    k = 1
    while 2 * k * (prime - 1) <= max_degree:
        specs.append(("P", k, 2 * k * (prime - 1)))
        k *= prime
    return specs


def build_module(
    space: dict,
    prime: int = 2,
    reduced: bool = False,
    allow_derived: bool = False,
) -> dict:
    _require(prime in PRIMES, f"unsupported prime {prime}; supported: {', '.join(map(str, PRIMES))}")
    labels, ranks, max_degree = load_raw_basis(space, prime)
    slots, operations = parse_raw_steenrod(space, prime, ranks, max_degree, allow_derived)
    labels, ranks, operations = reduce_basis(labels, ranks, slots, operations, prime, max_degree, reduced)
    validate_orientation(space, ModuleMatrices(prime, ranks, slots, operations, max_degree), prime, max_degree)

    gens: dict[str, int] = {}
    for degree in range(max_degree + 1):
        for label in labels.get(degree, []):
            gens[label] = degree
    _require(bool(gens), "module has no basis classes after reduction")

    actions: list[str] = []
    for op, k, span in _generator_specs(prime, max_degree):
        for n in range(max_degree - span + 1):
            source_labels = labels.get(n, [])
            if not source_labels:
                continue
            m = n + span
            target_labels = labels.get(m, [])
            key = (op, k, n)
            status = slots[key]
            if status == "zero_by_degree":
                columns = [(0,) * len(target_labels) for _ in source_labels]
            else:
                stored = operations.get(key, {})
                columns = [stored.get(i, (0,) * len(target_labels)) for i in range(1, len(source_labels) + 1)]
            for source_label, coefficients in zip(source_labels, columns):
                actions.append(_format_action(op, k, source_label, target_labels, coefficients, prime))

    name = space.get("name") or space.get("slug") or "corpus-space"
    suffix = f"HF_{prime} cohomology" + (" (reduced)" if reduced else "")
    module = {
        "p": prime,
        "type": "finite dimensional module",
        "name": f"{name} ({suffix})",
        "gens": gens,
        "actions": actions,
    }
    if prime != 2:
        module["algebra"] = {"notation": "adem"}
    return module


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("spaces", nargs="+", help="corpus space JSON files, or slugs relative to --corpus-root")
    parser.add_argument("--corpus-root", type=Path, default=DEFAULT_CORPUS)
    parser.add_argument("--out-dir", type=Path, default=None, help="write module JSON here")
    parser.add_argument("--prime", default="2", help="2, 3, 5, 7, 11, or all (default: 2)")
    parser.add_argument("--reduced", action="store_true", help="remove the degree-0 unit class for unstable modules")
    parser.add_argument("--allow-derived", action="store_true", help="also accept derived projective Steenrod records")
    args = parser.parse_args(argv)

    if args.prime == "all":
        primes = list(PRIMES)
    else:
        try:
            primes = [int(part) for part in args.prime.split(",")]
        except ValueError:
            print(f"bad --prime value {args.prime!r}", file=sys.stderr)
            return 1
    if not primes or any(p not in PRIMES for p in primes):
        print(f"unsupported --prime value {args.prime!r}", file=sys.stderr)
        return 1
    if args.out_dir is not None:
        args.out_dir.mkdir(parents=True, exist_ok=True)

    results: list[dict] = []
    for spec in args.spaces:
        path = Path(spec)
        if not path.exists():
            path = args.corpus_root / f"{spec}.json"
        try:
            with path.open(encoding="utf-8") as handle:
                space = json.load(handle)
            for prime in primes:
                module = build_module(space, prime, args.reduced, args.allow_derived)
                results.append(module)
                if args.out_dir is None:
                    continue
                suffix = "" if prime == 2 and not args.reduced else f"-p{prime}" + ("-reduced" if args.reduced else "")
                out_path = args.out_dir / f"{path.stem}{suffix}.json"
                with out_path.open("w", encoding="utf-8") as handle:
                    json.dump(module, handle, indent=2, ensure_ascii=False)
                    handle.write("\n")
                print(f"wrote {out_path} ({len(module['gens'])} gens, {len(module['actions'])} actions)")
        except (OSError, json.JSONDecodeError, AdapterError) as error:
            print(f"{spec}: {error}", file=sys.stderr)
            return 1
    if args.out_dir is None:
        if len(results) == 1:
            json.dump(results[0], sys.stdout, indent=2, ensure_ascii=False)
        else:
            json.dump(results, sys.stdout, indent=2, ensure_ascii=False)
        sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
