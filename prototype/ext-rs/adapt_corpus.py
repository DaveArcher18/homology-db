#!/usr/bin/env python3
"""Convert a p=2 corpus space's HF_2 cohomology module to ext-rs JSON.

The corpus stores the canonical homogeneous cohomology basis in
`theories.HF_2.cohomology.degrees` and the full `Sq^k` matrices in
`steenrod["2"]["operations"]`.  Each operation entry is

    ["Sq", k, source_degree, source_index, image_degree, coefficients]

where `source_index` is 1-based within the source degree and `coefficients`
are the target-degree coordinates, in the canonical target basis order.
Thus the coefficients are the column of the matrix for that source class.

ext-rs writes a finite-dimensional module using only the Steenrod algebra
generators `Sq^{2^n}`.  This adapter emits every such generator action on
every basis class, including explicit zero actions where the corpus proves a
zero (either by instability or a stored zero column).  Missing or uncomputed
slots are errors: they are never silently treated as zero.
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


class AdapterError(ValueError):
    pass


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise AdapterError(message)


def _check_completeness(
    space: dict,
    cohomology: dict,
    ranks: dict[int, int],
    max_degree: int,
) -> None:
    if cohomology.get("complete") is True:
        return

    coverage = space.get("coverage") or {}
    _require(
        coverage.get("kind") == "complete_finite_cw",
        "HF_2 cohomology is not marked complete and coverage is not complete_finite_cw; "
        "missing classes are not zero",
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
                f"degree {degree} has rank {rank} at or above upper_vanishing_starts_at {vanishes}",
            )


def load_basis(space: dict) -> tuple[dict[int, list[str]], dict[int, int], int]:
    hf2 = space.get("theories", {}).get("HF_2")
    _require(hf2 is not None, "space has no HF_2 cohomology theory")
    cohomology = hf2.get("cohomology", {})
    degrees = cohomology.get("degrees")
    _require(isinstance(degrees, list) and degrees, "HF_2 cohomology has no degrees")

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
        f"cohomology degrees are not contiguous from 0 to {max_degree}",
    )
    _check_completeness(space, cohomology, ranks, max_degree)
    return labels, ranks, max_degree

def parse_steenrod(
    space: dict,
    ranks: dict[int, int],
    max_degree: int,
) -> tuple[dict[tuple[int, int, int], str], dict[tuple[int, int, int], dict[int, tuple[int, ...]]]]:
    st = space.get("steenrod", {}).get("2")
    _require(st is not None, "space has no p=2 Steenrod record")
    _require(
        st.get("status") == "computed",
        f"p=2 Steenrod status is {st.get('status')!r}, not 'computed'",
    )

    slots: dict[tuple[int, int, int], str] = {}
    for slot in st.get("slots", []):
        _require(slot.get("op") == "Sq", f"unexpected p=2 slot op {slot.get('op')!r}")
        k = slot["k"]
        n = slot["degree"]
        m = slot["image_degree"]
        _require(isinstance(k, int) and k >= 1, f"bad Sq index {k!r}")
        _require(m == n + k, f"Sq^{k} slot degree {n} has image degree {m}")
        _require(0 <= n <= max_degree and m <= max_degree, f"slot ({k}, {n}) outside range")
        status = slot.get("status")
        _require(
            status in ("computed", "zero_by_degree"),
            f"Sq^{k} on degree {n}: status {status!r} is not computed",
        )
        if status == "zero_by_degree":
            _require(k > n, f"Sq^{k} on degree {n} marked zero_by_degree but k <= n")
        key = (k, n, m)
        _require(key not in slots, f"duplicate slot {key}")
        slots[key] = status

    for k in range(1, max_degree + 1):
        for n in range(0, max_degree - k + 1):
            _require(
                (k, n, n + k) in slots,
                f"missing Sq^{k} slot from degree {n} to {n + k}",
            )

    operations: dict[tuple[int, int, int], dict[int, tuple[int, ...]]] = {}
    for entry in st.get("operations", []):
        _require(
            isinstance(entry, list) and len(entry) == 6,
            f"malformed operation entry {entry!r}",
        )
        op, k, n, source_index, m, coefficients = entry
        _require(op == "Sq", f"unexpected p=2 operation {op!r}")
        _require(m == n + k, f"operation Sq^{k} degree {n} has image degree {m}")
        key = (k, n, m)
        _require(key in slots, f"operation {entry!r} has no slot")
        _require(
            slots[key] == "computed",
            f"operation {entry!r} belongs to a {slots[key]} slot",
        )
        _require(
            1 <= source_index <= ranks[n],
            f"operation {entry!r}: source index {source_index} out of range 1..{ranks[n]}",
        )
        _require(
            isinstance(coefficients, list)
            and len(coefficients) == ranks.get(m, 0),
            f"operation {entry!r}: expected {ranks.get(m, 0)} target coefficients",
        )
        for value in coefficients:
            _require(
                value in ("0", "1"),
                f"operation {entry!r}: coefficient {value!r} is not in F_2",
            )
        columns = operations.setdefault(key, {})
        _require(
            source_index not in columns,
            f"duplicate operation entry for Sq^{k}, degree {n}, index {source_index}",
        )
        columns[source_index] = tuple(int(x) for x in coefficients)

    # Completeness: computed slots with nonzero source have a stored column for
    # every source basis class.  Zero-by-degree slots must not carry fake data.
    for (k, n, m), status in slots.items():
        columns = operations.get((k, n, m), {})
        if status == "zero_by_degree":
            _require(
                not columns,
                f"zero_by_degree slot Sq^{k} on degree {n} unexpectedly has operations",
            )
            continue
        if ranks[n] == 0:
            _require(
                not columns,
                f"Sq^{k} on zero-dimensional source degree {n} unexpectedly has operations",
            )
            continue
        for source_index in range(1, ranks[n] + 1):
            _require(
                source_index in columns,
                f"missing stored Sq^{k} on degree {n}, index {source_index}",
            )
    return slots, operations


class ModuleMatrices:
    """Read stored Sq^k matrices as target-by-source column lists."""

    def __init__(
        self,
        ranks: dict[int, int],
        slots: dict[tuple[int, int, int], str],
        operations: dict[tuple[int, int, int], dict[int, tuple[int, ...]]],
    ) -> None:
        self.ranks = ranks
        self.slots = slots
        self.operations = operations

    def matrix(self, k: int, n: int) -> tuple[int, int, list[tuple[int, ...]]]:
        m = n + k
        key = (k, n, m)
        status = self.slots.get(key)
        if status is None:
            raise AdapterError(f"no slot for Sq^{k} from degree {n} to {m}")
        target = self.ranks[m]
        source = self.ranks[n]
        if status == "zero_by_degree":
            columns = [(0,) * target for _ in range(source)]
        else:
            stored = self.operations.get(key, {})
            columns = [stored.get(i, (0,) * target) for i in range(1, source + 1)]
        for column in columns:
            _require(len(column) == target, f"wrong matrix column length for Sq^{k} at {n}")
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
                        ) % 2
        columns = [tuple(rows[r][c] for r in range(target)) for c in range(source)]
        return target, source, columns


def validate_orientation(space: dict, matrices: ModuleMatrices, max_degree: int) -> None:
    """Check Adem relations on the stored matrices in target-row orientation."""
    for n in range(0, max_degree + 1):
        if n + 2 <= max_degree:
            _, _, columns = matrices.multiply(
                matrices.matrix(1, n + 1), matrices.matrix(1, n)
            )
            _require(
                all(all(value == 0 for value in column) for column in columns),
                f"Adem relation Sq^1 Sq^1 = 0 fails on degree {n} of {space.get('slug')}",
            )
        if n + 4 <= max_degree:
            lhs = matrices.multiply(matrices.matrix(2, n + 2), matrices.matrix(2, n))
            rhs = matrices.multiply(matrices.matrix(3, n + 1), matrices.matrix(1, n))
            _require(
                lhs == rhs,
                f"Adem relation Sq^2 Sq^2 = Sq^3 Sq^1 fails on degree {n} of {space.get('slug')}",
            )


def build_module(space: dict) -> dict:
    labels, ranks, max_degree = load_basis(space)
    slots, operations = parse_steenrod(space, ranks, max_degree)
    validate_orientation(space, ModuleMatrices(ranks, slots, operations), max_degree)

    generator_degrees = []
    generator = 1
    while generator <= max_degree:
        generator_degrees.append(generator)
        generator *= 2

    gens: dict[str, int] = {}
    for degree in range(max_degree + 1):
        for label in labels[degree]:
            gens[label] = degree

    actions: list[str] = []
    for k in generator_degrees:
        for n in range(0, max_degree - k + 1):
            m = n + k
            key = (k, n, m)
            status = slots[key]
            for source_index, source_label in enumerate(labels[n], start=1):
                if status == "zero_by_degree":
                    coefficients = (0,) * ranks[m]
                else:
                    coefficients = operations[key][source_index]
                terms = []
                for target_index, coefficient in enumerate(coefficients, start=1):
                    if coefficient:
                        terms.append(labels[m][target_index - 1])
                rhs = " + ".join(terms) if terms else "0"
                actions.append(f"Sq{k} {source_label} = {rhs}")

    name = space.get("name") or space.get("slug") or "corpus-space"
    return {
        "p": 2,
        "type": "finite dimensional module",
        "name": f"{name} (HF_2 cohomology)",
        "gens": gens,
        "actions": actions,
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "spaces",
        nargs="+",
        help="corpus space JSON files, or slugs relative to --corpus-root",
    )
    parser.add_argument(
        "--corpus-root",
        type=Path,
        default=DEFAULT_CORPUS,
        help=f"corpus spaces directory (default: {DEFAULT_CORPUS})",
    )
    parser.add_argument(
        "--out-dir",
        type=Path,
        default=None,
        help="write <slug>.json here; otherwise print the module JSON",
    )
    args = parser.parse_args(argv)

    if args.out_dir is not None:
        args.out_dir.mkdir(parents=True, exist_ok=True)

    for spec in args.spaces:
        path = Path(spec)
        if not path.exists():
            path = args.corpus_root / f"{spec}.json"
        try:
            with path.open(encoding="utf-8") as handle:
                space = json.load(handle)
            module = build_module(space)
        except (OSError, json.JSONDecodeError, AdapterError) as error:
            print(f"{spec}: {error}", file=sys.stderr)
            return 1

        if args.out_dir is None:
            json.dump(module, sys.stdout, indent=2, ensure_ascii=False)
            sys.stdout.write("\n")
        else:
            out_path = args.out_dir / f"{path.stem}.json"
            with out_path.open("w", encoding="utf-8") as handle:
                json.dump(module, handle, indent=2, ensure_ascii=False)
                handle.write("\n")
            print(f"wrote {out_path} ({len(module['gens'])} gens, {len(module['actions'])} actions)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
