#!/usr/bin/env python3
"""Validate and replay an Adams spectral sequence proof log.

v1 keeps observations, literature, maps, products, cofiber sequences and
Mahowald certificates as explicit premises.  It checks the four derived rule
types (`leibniz`, `naturality`, `cofiber`, `mahowald`) as well as direct
`observation` and `literature` steps.  A literature-only claim is never
reported as proved.

The checker is deliberately finite and conservative:

- observation steps validate the recorded ext-rs d2 vector against the E2 grid;
- naturality and cofiber steps apply an explicit E2 map matrix and compare the
  mapped differential with the claim;
- leibniz steps combine explicit product records in characteristic two;
- mahowald steps require a cofiber map plus explicit, checked conditions
  (map rank or zero, or a verified zero differential), then propagate by the map.

The cofiber and Mahowald rules do not claim to reproduce the full Generalized
Leibniz or Generalized Mahowald theorems.  They check the exact finite data
recorded in the proof log and reject missing or mismatched premises.
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

SCHEMA = "homology-db/adams-proof-log/v1"
REASONS = {
    "observation",
    "literature",
    "leibniz",
    "naturality",
    "cofiber",
    "mahowald",
}
RULE_REASONS = {"leibniz", "naturality", "cofiber", "mahowald"}
MAP_KINDS = {
    "unit_summand_inclusion",
    "module_map",
    "spectrum_map",
    "cofiber_map",
    "cofiber_boundary",
}
COFIBER_MAP_KINDS = {"cofiber_map", "cofiber_boundary"}
CLAIM_STATUSES = {"proved", "computed", "literature"}
STEP_STATUSES = {"verified", "literature"}
MAHOWALD_CONDITIONS = {
    "map_zero",
    "map_injective",
    "map_surjective",
    "map_isomorphism",
    "differential_zero",
}


class ProofError(ValueError):
    pass


def require(condition: bool, message: str) -> None:
    if not condition:
        raise ProofError(message)


def as_int(value, name: str) -> int:
    require(
        isinstance(value, int) and not isinstance(value, bool),
        f"{name} must be an integer",
    )
    return value


def as_nonneg_int(value, name: str) -> int:
    number = as_int(value, name)
    require(number >= 0, f"{name} must be non-negative")
    return number


def as_nonempty_str(value, name: str) -> str:
    require(isinstance(value, str) and value.strip() != "", f"{name} must be a non-empty string")
    return value


def as_coeff(value, prime: int, name: str) -> int:
    number = as_int(value, name)
    require(0 <= number < prime, f"{name} must be reduced modulo {prime}")
    return number


def require_string_list(value, name: str) -> list[str]:
    require(isinstance(value, list) and value, f"{name} must be a non-empty list")
    for index, item in enumerate(value):
        as_nonempty_str(item, f"{name}[{index}]")
    return value


def parse_bidegree(value, name: str) -> tuple[int, int]:
    require(isinstance(value, dict), f"{name} must be an object")
    n = as_int(value.get("n"), f"{name}.n")
    s = as_nonneg_int(value.get("s"), f"{name}.s")
    return n, s


def parse_object(entry: dict) -> dict:
    require(isinstance(entry, dict), "object entry must be an object")
    oid = as_nonempty_str(entry.get("id"), "object.id")
    kind = entry.get("kind")
    require(kind in ("spectrum", "space", "module"), f"{oid}: invalid object kind {kind!r}")
    label = as_nonempty_str(entry.get("label"), f"{oid}: label")
    prime = as_int(entry.get("prime"), f"{oid}: prime")
    require(prime >= 2, f"{oid}: prime must be at least 2")
    module = entry.get("module")
    require(isinstance(module, dict), f"{oid}: module must be an object")
    as_nonempty_str(module.get("name"), f"{oid}: module.name")
    require(
        module.get("min_degree") is None
        or (isinstance(module.get("min_degree"), int) and not isinstance(module.get("min_degree"), bool)),
        f"{oid}: module.min_degree must be an integer or null",
    )
    require(
        module.get("reduced") is None or isinstance(module.get("reduced"), bool),
        f"{oid}: module.reduced must be a boolean or null",
    )
    params = entry.get("parameters")
    require(isinstance(params, dict), f"{oid}: parameters must be an object")
    for key in ("max_n", "max_s", "e2_max_t", "e2_max_s"):
        as_nonneg_int(params.get(key), f"{oid}: parameters.{key}")
    cells = entry.get("e2_cells")
    require(isinstance(cells, list), f"{oid}: e2_cells must be a list")
    dims: dict[tuple[int, int], int] = {}
    for cell in cells:
        require(isinstance(cell, dict), f"{oid}: E2 cell must be an object")
        n = as_int(cell.get("n"), f"{oid}: E2 cell n")
        s = as_nonneg_int(cell.get("s"), f"{oid}: E2 cell s")
        t = as_int(cell.get("t"), f"{oid}: E2 cell t")
        dim = as_int(cell.get("dim"), f"{oid}: E2 cell dim")
        require(t == n + s, f"{oid}: E2 cell ({n}, {s}) has t != n + s")
        require(dim >= 1, f"{oid}: E2 cell ({n}, {s}) has non-positive dim")
        require((n, s) not in dims, f"{oid}: duplicate E2 cell ({n}, {s})")
        dims[(n, s)] = dim
    return {
        "id": oid,
        "kind": kind,
        "label": label,
        "prime": prime,
        "module": module,
        "parameters": params,
        "dims": dims,
        "meta": entry,
    }


def parse_objects(log: dict) -> dict[str, dict]:
    entries = log.get("objects")
    require(isinstance(entries, list) and entries, "objects must be a non-empty list")
    objects: dict[str, dict] = {}
    for entry in entries:
        parsed = parse_object(entry)
        oid = parsed["id"]
        require(oid not in objects, f"duplicate object id {oid}")
        objects[oid] = parsed
    return objects


def check_class_ref(ref, obj: dict, name: str) -> tuple[int, int, int]:
    require(isinstance(ref, dict), f"{name} must be an object")
    n = as_int(ref.get("n"), f"{name}.n")
    s = as_nonneg_int(ref.get("s"), f"{name}.s")
    basis_index = as_nonneg_int(ref.get("basis_index"), f"{name}.basis_index")
    source_dim = obj["dims"].get((n, s), 0)
    require(
        0 <= basis_index < source_dim,
        f"{name}: basis index {basis_index} outside {obj['id']} E2 dim {source_dim} at ({n}, {s})",
    )
    return n, s, basis_index


def check_vector_ref(ref, obj: dict, name: str) -> tuple[int, int, list[int]]:
    require(isinstance(ref, dict), f"{name} must be an object")
    n = as_int(ref.get("n"), f"{name}.n")
    s = as_nonneg_int(ref.get("s"), f"{name}.s")
    coefficients = ref.get("coefficients")
    require(isinstance(coefficients, list), f"{name}.coefficients must be a list")
    target_dim = obj["dims"].get((n, s), 0)
    require(
        len(coefficients) == target_dim,
        f"{name}: vector length {len(coefficients)} does not match E2 dim {target_dim} at ({n}, {s})",
    )
    prime = obj["prime"]
    values = [as_coeff(value, prime, f"{name}.coefficients[{i}]") for i, value in enumerate(coefficients)]
    return n, s, values


def check_statement(statement: dict, obj: dict, name: str, source: bool) -> None:
    require(isinstance(statement, dict), f"{name} must be an object")
    n = as_int(statement.get("n"), f"{name}.n")
    s = as_nonneg_int(statement.get("s"), f"{name}.s")
    t = as_int(statement.get("t"), f"{name}.t")
    require(t == n + s, f"{name}: t must equal n + s")
    dim = as_int(statement.get("dim"), f"{name}.dim")
    expected_dim = obj["dims"].get((n, s), 0)
    require(dim == expected_dim, f"{name}: dim {dim} does not match E2 dim {expected_dim} at ({n}, {s})")
    if source:
        basis_index = as_nonneg_int(statement.get("basis_index"), f"{name}.basis_index")
        require(0 <= basis_index < dim, f"{name}: basis index outside source dim {dim}")
    else:
        coefficients = statement.get("coefficients")
        require(isinstance(coefficients, list), f"{name}.coefficients must be a list")
        require(len(coefficients) == dim, f"{name}: target vector length does not match target dim {dim}")
        for i, value in enumerate(coefficients):
            as_coeff(value, obj["prime"], f"{name}.coefficients[{i}]")
    if statement.get("class_label") is not None:
        as_nonempty_str(statement["class_label"], f"{name}.class_label")


def check_differential_statement(source: dict, target: dict, obj: dict, name: str) -> None:
    check_statement(source, obj, f"{name}.source", source=True)
    check_statement(target, obj, f"{name}.target", source=False)
    sn, ss = source["n"], source["s"]
    tn, ts = target["n"], target["s"]
    require(tn == sn - 1 and ts == ss + 2, f"{name}: d2 must shift (n, s) -> (n - 1, s + 2)")


def statements_match(a: dict, b: dict, name: str) -> None:
    required = {
        "source": ("n", "s", "t", "basis_index", "dim"),
        "target": ("n", "s", "t", "dim", "coefficients"),
    }
    for section, fields in required.items():
        require(section in a and section in b, f"{name}: missing {section}")
        for field in fields:
            require(
                a[section].get(field) == b[section].get(field),
                f"{name}: {section}.{field} mismatch",
            )
        require(
            a[section].get("class_label") == b[section].get("class_label"),
            f"{name}: {section}.class_label mismatch",
        )


def check_observation(obs: dict, objects: dict[str, dict]) -> None:
    require(isinstance(obs, dict), "observation must be an object")
    oid = as_nonempty_str(obs.get("id"), "observation.id")
    obj_id = as_nonempty_str(obs.get("object"), f"{oid}: object")
    require(obj_id in objects, f"{oid}: unknown object {obj_id!r}")
    obj = objects[obj_id]
    source = obs.get("source")
    target = obs.get("target")
    require(isinstance(source, dict) and isinstance(target, dict), f"{oid}: source and target are required")
    sn = as_int(source.get("n"), f"{oid}: source.n")
    ss = as_nonneg_int(source.get("s"), f"{oid}: source.s")
    st = as_int(source.get("t"), f"{oid}: source.t")
    ti = as_nonneg_int(source.get("basis_index"), f"{oid}: source.basis_index")
    tn = as_int(target.get("n"), f"{oid}: target.n")
    ts = as_nonneg_int(target.get("s"), f"{oid}: target.s")
    tt = as_int(target.get("t"), f"{oid}: target.t")
    require(st == sn + ss, f"{oid}: source t must equal n + s")
    require(tt == tn + ts, f"{oid}: target t must equal n + s")
    require(tn == sn - 1 and ts == ss + 2, f"{oid}: d2 must shift (n, s) -> (n - 1, s + 2)")
    source_dim = obj["dims"].get((sn, ss), 0)
    target_dim = obj["dims"].get((tn, ts), 0)
    require(source.get("dim") == source_dim, f"{oid}: source dim does not match E2 ({source_dim})")
    require(target.get("dim") == target_dim, f"{oid}: target dim does not match E2 ({target_dim})")
    require(0 <= ti < source_dim, f"{oid}: basis index {ti} outside source dim {source_dim}")
    coefficients = obs.get("coefficients")
    require(isinstance(coefficients, list), f"{oid}: coefficients must be a list")
    require(len(coefficients) == target_dim, f"{oid}: target vector length does not match target dim {target_dim}")
    values = [as_coeff(value, obj["prime"], f"{oid}: coefficient") for value in coefficients]
    require(obs.get("nonzero") == any(values), f"{oid}: nonzero flag disagrees with coefficients")
    require(isinstance(obs.get("raw"), str) and obs["raw"], f"{oid}: missing raw output")


def check_literature(item: dict, objects: dict[str, dict]) -> None:
    require(isinstance(item, dict), "literature record must be an object")
    lid = as_nonempty_str(item.get("id"), "literature.id")
    obj_id = as_nonempty_str(item.get("object"), f"{lid}: object")
    require(obj_id in objects, f"{lid}: unknown object {obj_id!r}")
    require(item.get("page") == 2, f"{lid}: v1 replays page 2 only")
    source = item.get("source_bidegree")
    target = item.get("target_bidegree")
    sn, ss = parse_bidegree(source, f"{lid}.source_bidegree")
    tn, ts = parse_bidegree(target, f"{lid}.target_bidegree")
    require(tn == sn - 1 and ts == ss + 2, f"{lid}: literature d2 bidegree shift mismatch")
    for field in ("source", "url", "section", "source_class", "target_class", "range"):
        as_nonempty_str(item.get(field), f"{lid}: {field}")


def check_provenance(value, name: str) -> None:
    require(isinstance(value, dict), f"{name} must be an object")
    as_nonempty_str(value.get("method"), f"{name}.method")
    as_nonempty_str(value.get("source"), f"{name}.source")
    if value.get("note") is not None:
        as_nonempty_str(value["note"], f"{name}.note")


def parse_maps(log: dict, objects: dict[str, dict]) -> dict[str, dict]:
    entries = log.get("maps")
    require(isinstance(entries, list), "maps must be a list")
    maps: dict[str, dict] = {}
    for entry in entries:
        require(isinstance(entry, dict), "map entry must be an object")
        mid = as_nonempty_str(entry.get("id"), "map.id")
        require(mid not in maps, f"duplicate map id {mid}")
        as_nonempty_str(entry.get("name"), f"{mid}: name")
        source_id = as_nonempty_str(entry.get("source"), f"{mid}: source")
        target_id = as_nonempty_str(entry.get("target"), f"{mid}: target")
        require(source_id in objects, f"{mid}: unknown source object {source_id!r}")
        require(target_id in objects, f"{mid}: unknown target object {target_id!r}")
        source_obj = objects[source_id]
        target_obj = objects[target_id]
        prime = as_int(entry.get("prime"), f"{mid}: prime")
        require(prime == source_obj["prime"] == target_obj["prime"], f"{mid}: prime must match both objects")
        require(entry.get("page") == 2, f"{mid}: v1 supports page 2 maps only")
        kind = entry.get("kind")
        require(kind in MAP_KINDS, f"{mid}: invalid map kind {kind!r}")
        check_provenance(entry.get("provenance"), f"{mid}.provenance")
        actions_list = entry.get("action")
        require(isinstance(actions_list, list) and actions_list, f"{mid}: action must be a non-empty list")
        actions: dict[tuple[int, int], tuple[int, int, list[list[int]]]] = {}
        shift: tuple[int, int] | None = None
        for index, action in enumerate(actions_list):
            require(isinstance(action, dict), f"{mid}.action[{index}] must be an object")
            sb = parse_bidegree(action.get("source_bidegree"), f"{mid}.action[{index}].source_bidegree")
            tb = parse_bidegree(action.get("target_bidegree"), f"{mid}.action[{index}].target_bidegree")
            require(sb not in actions, f"{mid}: duplicate action for source bidegree {sb}")
            source_dim = source_obj["dims"].get(sb, 0)
            target_dim = target_obj["dims"].get(tb, 0)
            require(source_dim > 0, f"{mid}: source bidegree {sb} is not present in {source_id}")
            require(target_dim > 0, f"{mid}: target bidegree {tb} is not present in {target_id}")
            matrix = action.get("matrix")
            require(
                isinstance(matrix, list) and len(matrix) == target_dim,
                f"{mid}: action {index} matrix must have {target_dim} rows (target dim)",
            )
            parsed_matrix: list[list[int]] = []
            for row_index, row in enumerate(matrix):
                require(
                    isinstance(row, list) and len(row) == source_dim,
                    f"{mid}: action {index} row {row_index} must have {source_dim} columns (source dim)",
                )
                parsed_matrix.append(
                    [
                        as_coeff(value, prime, f"{mid}: action {index} entry")
                        for value in row
                    ]
                )
            current_shift = (tb[0] - sb[0], tb[1] - sb[1])
            if shift is None:
                shift = current_shift
            else:
                require(current_shift == shift, f"{mid}: all action entries must have the same bidegree shift")
            actions[sb] = (tb[0], tb[1], parsed_matrix)
        maps[mid] = {
            "id": mid,
            "meta": entry,
            "source": source_obj,
            "target": target_obj,
            "prime": prime,
            "actions": actions,
        }
    return maps


def parse_products(log: dict, objects: dict[str, dict]) -> dict[str, dict]:
    entries = log.get("products")
    require(isinstance(entries, list), "products must be a list")
    products: dict[str, dict] = {}
    for entry in entries:
        require(isinstance(entry, dict), "product entry must be an object")
        pid = as_nonempty_str(entry.get("id"), "product.id")
        require(pid not in products, f"duplicate product id {pid}")
        obj_id = as_nonempty_str(entry.get("object"), f"{pid}: object")
        require(obj_id in objects, f"{pid}: unknown object {obj_id!r}")
        obj = objects[obj_id]
        left = check_class_ref(entry.get("left"), obj, f"{pid}.left")
        right = check_class_ref(entry.get("right"), obj, f"{pid}.right")
        n, s, coefficients = check_vector_ref(entry.get("result"), obj, f"{pid}.result")
        require(
            n == left[0] + right[0] and s == left[1] + right[1],
            f"{pid}: product result bidegree must equal the sum of factor bidegrees",
        )
        check_provenance(entry.get("provenance"), f"{pid}.provenance")
        products[pid] = {
            "id": pid,
            "object": obj_id,
            "left": {"n": left[0], "s": left[1], "basis_index": left[2]},
            "right": {"n": right[0], "s": right[1], "basis_index": right[2]},
            "result": {"n": n, "s": s, "coefficients": coefficients},
            "provenance": entry["provenance"],
        }
    return products


def parse_cofibers(log: dict, maps: dict[str, dict]) -> dict[str, dict]:
    entries = log.get("cofibers")
    require(isinstance(entries, list), "cofibers must be a list")
    cofibers: dict[str, dict] = {}
    for entry in entries:
        require(isinstance(entry, dict), "cofiber entry must be an object")
        cid = as_nonempty_str(entry.get("id"), "cofiber.id")
        require(cid not in cofibers, f"duplicate cofiber id {cid}")
        as_nonempty_str(entry.get("name"), f"{cid}: name")
        map_ids = require_string_list(entry.get("maps"), f"{cid}.maps")
        for map_id in map_ids:
            require(map_id in maps, f"{cid}: unknown map {map_id!r}")
        check_provenance(entry.get("provenance"), f"{cid}.provenance")
        cofibers[cid] = {
            "id": cid,
            "meta": entry,
            "maps": list(map_ids),
        }
    return cofibers


def parse_mahowald_certificates(log: dict, maps: dict[str, dict], cofibers: dict[str, dict]) -> dict[str, dict]:
    entries = log.get("mahowald_certificates")
    require(isinstance(entries, list), "mahowald_certificates must be a list")
    certificates: dict[str, dict] = {}
    for entry in entries:
        require(isinstance(entry, dict), "Mahowald certificate must be an object")
        mid = as_nonempty_str(entry.get("id"), "mahowald_certificate.id")
        require(mid not in certificates, f"duplicate Mahowald certificate id {mid}")
        cid = as_nonempty_str(entry.get("cofiber"), f"{mid}: cofiber")
        map_id = as_nonempty_str(entry.get("map"), f"{mid}: map")
        require(cid in cofibers, f"{mid}: unknown cofiber {cid!r}")
        require(map_id in maps, f"{mid}: unknown map {map_id!r}")
        require(map_id in cofibers[cid]["maps"], f"{mid}: map {map_id!r} is not in cofiber {cid}")
        require(
            maps[map_id]["meta"]["kind"] in COFIBER_MAP_KINDS,
            f"{mid}: map {map_id!r} must have a cofiber map kind",
        )
        conditions = entry.get("conditions")
        require(isinstance(conditions, list) and conditions, f"{mid}: conditions must be a non-empty list")
        for index, condition in enumerate(conditions):
            require(isinstance(condition, dict), f"{mid}.conditions[{index}] must be an object")
            kind = condition.get("kind")
            require(kind in MAHOWALD_CONDITIONS, f"{mid}.conditions[{index}]: unsupported condition {kind!r}")
            if kind == "differential_zero":
                as_nonempty_str(condition.get("claim"), f"{mid}.conditions[{index}].claim")
            else:
                parse_bidegree(condition.get("bidegree"), f"{mid}.conditions[{index}].bidegree")
        check_provenance(entry.get("provenance"), f"{mid}.provenance")
        certificates[mid] = {
            "id": mid,
            "cofiber": cid,
            "map": map_id,
            "conditions": conditions,
            "provenance": entry["provenance"],
            "meta": entry,
        }
    return certificates


def parse_claims(log: dict, objects: dict[str, dict]) -> dict[str, dict]:
    entries = log.get("claims")
    require(isinstance(entries, list), "claims must be a list")
    claims: dict[str, dict] = {}
    for claim in entries:
        require(isinstance(claim, dict), "claim must be an object")
        cid = as_nonempty_str(claim.get("id"), "claim.id")
        require(cid not in claims, f"duplicate claim id {cid}")
        require(claim.get("kind") == "differential", f"{cid}: only differential claims are supported")
        require(claim.get("page") == 2, f"{cid}: v1 supports page 2 differentials only")
        obj_id = as_nonempty_str(claim.get("object"), f"{cid}: object")
        require(obj_id in objects, f"{cid}: unknown object {obj_id!r}")
        obj = objects[obj_id]
        check_differential_statement(claim.get("source"), claim.get("target"), obj, cid)
        require(claim.get("status") in CLAIM_STATUSES, f"{cid}: invalid status {claim.get('status')!r}")
        claims[cid] = claim
    return claims


def parse_steps(log: dict, claims: dict[str, dict], objects: dict[str, dict]) -> dict[str, list[dict]]:
    entries = log.get("steps")
    require(isinstance(entries, list), "steps must be a list")
    step_ids: set[str] = set()
    steps_by_claim: dict[str, list[dict]] = {}
    for step in entries:
        require(isinstance(step, dict), "step must be an object")
        sid = as_nonempty_str(step.get("id"), "step.id")
        require(sid not in step_ids, f"duplicate step id {sid}")
        step_ids.add(sid)
        cid = as_nonempty_str(step.get("claim"), f"{sid}: claim")
        require(cid in claims, f"{sid}: unknown claim {cid!r}")
        claim = claims[cid]
        require(step.get("object") == claim["object"], f"{sid}: object mismatch with claim {cid}")
        require(as_nonneg_int(step.get("depth"), f"{sid}: depth") >= 0, f"{sid}: invalid depth")
        require(step.get("reason") in REASONS, f"{sid}: invalid reason {step.get('reason')!r}")
        require(step.get("page") == 2, f"{sid}: v1 replays page 2 only")
        require(step.get("status") in STEP_STATUSES, f"{sid}: invalid status {step.get('status')!r}")
        require(isinstance(step.get("premises"), dict), f"{sid}: premises must be an object")
        as_nonempty_str(step.get("info"), f"{sid}: info")
        steps_by_claim.setdefault(cid, []).append(step)
    return steps_by_claim


def matrix_vector(matrix: list[list[int]], vector: list[int], prime: int, name: str) -> list[int]:
    require(bool(matrix), f"{name}: empty matrix")
    width = len(matrix[0])
    require(len(vector) == width, f"{name}: vector length {len(vector)} does not match matrix width {width}")
    result = []
    for row in matrix:
        require(len(row) == width, f"{name}: ragged matrix")
        result.append(sum(a * b for a, b in zip(row, vector)) % prime)
    return result


def matrix_column(matrix: list[list[int]], index: int) -> list[int]:
    return [row[index] for row in matrix]


def matrix_rank(matrix: list[list[int]], prime: int) -> int:
    if not matrix:
        return 0
    rows = [list(row) for row in matrix]
    width = len(rows[0])
    rank = 0
    for column in range(width):
        pivot = None
        for row in range(rank, len(rows)):
            if rows[row][column] % prime:
                pivot = row
                break
        if pivot is None:
            continue
        rows[rank], rows[pivot] = rows[pivot], rows[rank]
        inverse = pow(rows[rank][column] % prime, -1, prime)
        rows[rank] = [(value * inverse) % prime for value in rows[rank]]
        for row in range(len(rows)):
            if row == rank:
                continue
            factor = rows[row][column] % prime
            if factor:
                rows[row] = [
                    (a - factor * b) % prime for a, b in zip(rows[row], rows[rank])
                ]
        rank += 1
        if rank == len(rows):
            break
    return rank


def single_unit_index(vector: list[int], prime: int, name: str) -> int:
    nonzero = [(index, value) for index, value in enumerate(vector) if value % prime]
    require(len(nonzero) == 1, f"{name}: expected a single basis class, got {vector}")
    index, value = nonzero[0]
    require(value % prime == 1, f"{name}: expected unit coefficient, got {value}")
    return index


def unit_vector(length: int, index: int) -> list[int]:
    result = [0] * length
    result[index] = 1
    return result


def apply_map_to_differential(map_record: dict, premise_claim: dict, objects: dict[str, dict]) -> dict:
    meta = map_record["meta"]
    mid = meta["id"]
    source_obj = map_record["source"]
    target_obj = map_record["target"]
    require(
        premise_claim["object"] == source_obj["id"],
        f"{mid}: source claim object {premise_claim['object']!r} does not match map source {source_obj['id']!r}",
    )
    prime = map_record["prime"]
    actions = map_record["actions"]
    source = premise_claim["source"]
    target = premise_claim["target"]
    source_bidegree = (source["n"], source["s"])
    target_bidegree = (target["n"], target["s"])
    require(source_bidegree in actions, f"{mid}: missing map action at {source_bidegree}")
    require(target_bidegree in actions, f"{mid}: missing map action at {target_bidegree}")

    mapped_sn, mapped_ss, source_matrix = actions[source_bidegree]
    column = matrix_column(source_matrix, source["basis_index"])
    mapped_index = single_unit_index(column, prime, f"{mid} source action")
    mapped_source_dim = target_obj["dims"].get((mapped_sn, mapped_ss), 0)
    require(mapped_index < mapped_source_dim, f"{mid}: mapped basis index outside target dim")

    mapped_tn, mapped_ts, target_matrix = actions[target_bidegree]
    mapped_coefficients = matrix_vector(target_matrix, target["coefficients"], prime, f"{mid} target action")
    mapped_target_dim = target_obj["dims"].get((mapped_tn, mapped_ts), 0)

    return {
        "source": {
            "n": mapped_sn,
            "s": mapped_ss,
            "t": mapped_sn + mapped_ss,
            "basis_index": mapped_index,
            "dim": mapped_source_dim,
        },
        "target": {
            "n": mapped_tn,
            "s": mapped_ts,
            "t": mapped_tn + mapped_ts,
            "dim": mapped_target_dim,
            "coefficients": mapped_coefficients,
        },
    }


def compare_mapped(mapped: dict, step: dict, context: str) -> None:
    for section in ("source", "target"):
        for field, value in mapped[section].items():
            require(
                step[section].get(field) == value,
                f"{context}: {section}.{field} mismatch (mapped {value!r}, step {step[section].get(field)!r})",
            )


def check_observation_step(step: dict, claim: dict, premises: dict, observations: dict[str, dict], objects: dict[str, dict]) -> str:
    require("observation" in premises, f"{step['id']}: missing premise observation")
    oid = as_nonempty_str(premises["observation"], f"{step['id']}: premises.observation")
    require(oid in observations, f"{step['id']}: unknown observation {oid!r}")
    obs = observations[oid]
    require(obs["object"] == step["object"], f"{step['id']}: observation object mismatch")
    source = obs["source"]
    target = obs["target"]
    require(
        source["n"] == step["source"]["n"]
        and source["s"] == step["source"]["s"]
        and source["t"] == step["source"]["t"]
        and source["basis_index"] == step["source"]["basis_index"]
        and source["dim"] == step["source"]["dim"],
        f"{step['id']}: observation source does not match step",
    )
    require(
        target["n"] == step["target"]["n"]
        and target["s"] == step["target"]["s"]
        and target["t"] == step["target"]["t"]
        and target["dim"] == step["target"]["dim"]
        and obs["coefficients"] == step["target"]["coefficients"],
        f"{step['id']}: observation target does not match step",
    )
    require(step["status"] == "verified", f"{step['id']}: observation step must be verified")
    return "observation"


def check_literature_step(step: dict, claim: dict, premises: dict, literature: dict[str, dict]) -> str:
    require("literature" in premises, f"{step['id']}: missing premise literature")
    lid = as_nonempty_str(premises["literature"], f"{step['id']}: premises.literature")
    require(lid in literature, f"{step['id']}: unknown literature record {lid!r}")
    item = literature[lid]
    require(item["object"] == step["object"], f"{step['id']}: literature object mismatch")
    require(
        item["source_bidegree"]["n"] == step["source"]["n"]
        and item["source_bidegree"]["s"] == step["source"]["s"],
        f"{step['id']}: literature source bidegree mismatch",
    )
    require(
        item["target_bidegree"]["n"] == step["target"]["n"]
        and item["target_bidegree"]["s"] == step["target"]["s"],
        f"{step['id']}: literature target bidegree mismatch",
    )
    if step["source"].get("class_label") is not None:
        require(
            step["source"]["class_label"] == item["source_class"],
            f"{step['id']}: literature source class label mismatch",
        )
    if step["target"].get("class_label") is not None:
        require(
            step["target"]["class_label"] == item["target_class"],
            f"{step['id']}: literature target class label mismatch",
        )
    require(step["status"] == "literature", f"{step['id']}: literature step must have status 'literature'")
    return "literature"


def product_lookup(
    products: dict[str, dict],
    pid: str,
    object_id: str,
    left_ref: dict,
    right_ref: dict,
    context: str,
) -> dict:
    require(isinstance(pid, str) and pid, f"{context}: missing product id")
    require(pid in products, f"{context}: unknown product {pid!r}")
    product = products[pid]
    require(product["object"] == object_id, f"{context}: product {pid} object mismatch")
    require(product["left"] == left_ref, f"{context}: product {pid} left factor mismatch")
    require(product["right"] == right_ref, f"{context}: product {pid} right factor mismatch")
    return product


def scaled_vector(vector: list[int], scale: int, prime: int) -> list[int]:
    return [(scale * value) % prime for value in vector]


def zero_vector(objects: dict[str, dict], object_id: str, n: int, s: int, name: str) -> list[int]:
    dim = objects[object_id]["dims"].get((n, s), 0)
    require(dim > 0, f"{name}: target bidegree ({n}, {s}) has no E2 cell")
    return [0] * dim


def check_leibniz_step(
    step: dict,
    claim: dict,
    premises: dict,
    claims: dict[str, dict],
    products: dict[str, dict],
    objects: dict[str, dict],
    ensure_claim,
    stack: set[str],
) -> str:
    for key in ("left_claim", "right_claim", "source_product"):
        require(key in premises, f"{step['id']}: missing premise {key}")
        as_nonempty_str(premises[key], f"{step['id']}: premises.{key}")
    obj = objects[step["object"]]
    prime = obj["prime"]
    require(prime == 2, f"{step['id']}: v1 Leibniz sign convention is implemented for p=2 only")
    left_id = premises["left_claim"]
    right_id = premises["right_claim"]
    for pid, label in ((left_id, "left_claim"), (right_id, "right_claim")):
        require(pid in claims, f"{step['id']}: unknown {label} {pid!r}")
        status = ensure_claim(pid, stack)
        require(status != "literature", f"{step['id']}: {label} {pid} is literature-only")
        require(claims[pid]["object"] == step["object"], f"{step['id']}: {label} object mismatch")
    left_claim = claims[left_id]
    right_claim = claims[right_id]
    x = {
        "n": left_claim["source"]["n"],
        "s": left_claim["source"]["s"],
        "basis_index": left_claim["source"]["basis_index"],
    }
    y = {
        "n": right_claim["source"]["n"],
        "s": right_claim["source"]["s"],
        "basis_index": right_claim["source"]["basis_index"],
    }
    source_product = product_lookup(
        products,
        premises["source_product"],
        step["object"],
        x,
        y,
        f"{step['id']} source_product",
    )
    coefficient_vector = source_product["result"]["coefficients"]
    expected_source_vector = unit_vector(step["source"]["dim"], step["source"]["basis_index"])
    require(
        source_product["result"]["n"] == step["source"]["n"]
        and source_product["result"]["s"] == step["source"]["s"]
        and coefficient_vector == expected_source_vector,
        f"{step['id']}: source product does not equal the claimed source class",
    )

    dx_target = left_claim["target"]
    dy_target = right_claim["target"]

    def term_for(premise_key: str, derivative_claim: dict, other_class: dict, is_left: bool) -> tuple[int, int, list[int]]:
        vector = derivative_claim["target"]["coefficients"]
        nonzero = [(i, value) for i, value in enumerate(vector) if value % prime]
        if not nonzero:
            n = derivative_claim["target"]["n"] + other_class["n"]
            s = derivative_claim["target"]["s"] + other_class["s"]
            return n, s, zero_vector(objects, step["object"], n, s, step["id"])
        require(len(nonzero) == 1, f"{step['id']}: Leibniz v1 requires a single basis class for {premise_key}")
        require(premise_key in premises, f"{step['id']}: missing premise {premise_key}")
        as_nonempty_str(premises[premise_key], f"{step['id']}: premises.{premise_key}")
        index, scale = nonzero[0]
        derivative_ref = {
            "n": derivative_claim["target"]["n"],
            "s": derivative_claim["target"]["s"],
            "basis_index": index,
        }
        left_ref, right_ref = (derivative_ref, other_class) if is_left else (other_class, derivative_ref)
        product = product_lookup(
            products,
            premises[premise_key],
            step["object"],
            left_ref,
            right_ref,
            f"{step['id']} {premise_key}",
        )
        return (
            product["result"]["n"],
            product["result"]["s"],
            scaled_vector(product["result"]["coefficients"], scale, prime),
        )

    left_term = term_for("left_term", left_claim, y, True)
    right_term = term_for("right_term", right_claim, x, False)
    require(left_term[0] == right_term[0] and left_term[1] == right_term[1], f"{step['id']}: Leibniz terms have different bidegrees")
    require(
        left_term[0] == step["target"]["n"] and left_term[1] == step["target"]["s"],
        f"{step['id']}: Leibniz result bidegree mismatch",
    )
    total = [(a + b) % prime for a, b in zip(left_term[2], right_term[2])]
    require(total == step["target"]["coefficients"], f"{step['id']}: Leibniz result vector mismatch")
    require(step["status"] == "verified", f"{step['id']}: Leibniz step must be verified")
    return "verified"


def check_naturality_like(
    step: dict,
    claim: dict,
    map_id: str,
    differential_id: str,
    claims: dict[str, dict],
    maps: dict[str, dict],
    objects: dict[str, dict],
    ensure_claim,
    stack: set[str],
    rule_name: str,
) -> str:
    require(map_id in maps, f"{step['id']}: unknown map {map_id!r}")
    require(differential_id in claims, f"{step['id']}: unknown differential premise {differential_id!r}")
    map_record = maps[map_id]
    require(
        map_record["meta"]["target"] == step["object"],
        f"{step['id']}: map target {map_record['meta']['target']!r} != step object {step['object']!r}",
    )
    premise_status = ensure_claim(differential_id, stack)
    require(premise_status != "literature", f"{step['id']}: differential premise {differential_id} is literature-only")
    mapped = apply_map_to_differential(map_record, claims[differential_id], objects)
    compare_mapped(mapped, step, f"{step['id']} {rule_name}")
    require(step["status"] == "verified", f"{step['id']}: {rule_name} step must be verified")
    return "verified"


def check_cofiber_condition(condition: dict, cert: dict, maps: dict[str, dict], claims: dict[str, dict], ensure_claim, stack: set[str]) -> None:
    kind = condition["kind"]
    map_record = maps[cert["map"]]
    if kind == "differential_zero":
        cid = condition["claim"]
        require(cid in claims, f"{cert['id']}: unknown condition claim {cid!r}")
        status = ensure_claim(cid, stack)
        require(status != "literature", f"{cert['id']}: zero differential claim {cid} is literature-only")
        require(
            all(value == 0 for value in claims[cid]["target"]["coefficients"]),
            f"{cert['id']}: condition claim {cid} does not have zero target",
        )
        return
    bidegree = parse_bidegree(condition["bidegree"], f"{cert['id']}.condition.bidegree")
    require(bidegree in map_record["actions"], f"{cert['id']}: map has no action at {bidegree}")
    _, _, matrix = map_record["actions"][bidegree]
    prime = map_record["prime"]
    rank = matrix_rank(matrix, prime)
    rows = len(matrix)
    columns = len(matrix[0])
    if kind == "map_zero":
        require(all(value % prime == 0 for row in matrix for value in row), f"{cert['id']}: map is not zero at {bidegree}")
    elif kind == "map_injective":
        require(rank == columns, f"{cert['id']}: map is not injective at {bidegree}")
    elif kind == "map_surjective":
        require(rank == rows, f"{cert['id']}: map is not surjective at {bidegree}")
    elif kind == "map_isomorphism":
        require(rank == rows == columns, f"{cert['id']}: map is not an isomorphism at {bidegree}")


def verify(log: dict) -> dict:
    require(isinstance(log, dict), "proof log must be a JSON object")
    require(log.get("schema") == SCHEMA, f"unsupported schema {log.get('schema')!r}")
    as_nonempty_str(log.get("generated_by"), "generated_by")
    objects = parse_objects(log)
    maps = parse_maps(log, objects)
    products = parse_products(log, objects)
    cofibers = parse_cofibers(log, maps)
    certificates = parse_mahowald_certificates(log, maps, cofibers)

    observations: dict[str, dict] = {}
    for obs in log.get("observations", []):
        check_observation(obs, objects)
        oid = obs["id"]
        require(oid not in observations, f"duplicate observation id {oid}")
        observations[oid] = obs
    literature: dict[str, dict] = {}
    for item in log.get("literature", []):
        check_literature(item, objects)
        lid = item["id"]
        require(lid not in literature, f"duplicate literature id {lid}")
        literature[lid] = item
    claims = parse_claims(log, objects)
    steps_by_claim = parse_steps(log, claims, objects)
    cache: dict[str, str] = {}

    def ensure_claim(cid: str, stack: set[str]) -> str:
        if cid in cache:
            return cache[cid]
        require(cid not in stack, f"cyclic premise dependency at {cid}")
        new_stack = set(stack)
        new_stack.add(cid)
        claim = claims[cid]
        claim_steps = steps_by_claim.get(cid, [])
        require(claim_steps, f"{cid}: claim has no proof step")
        counts = {"observation": 0, "literature": 0, "rule": 0}
        for step in claim_steps:
            statements_match(claim, step, f"{cid} / {step['id']}")
            premises = step["premises"]
            reason = step["reason"]
            if reason == "observation":
                check_observation_step(step, claim, premises, observations, objects)
                counts["observation"] += 1
            elif reason == "literature":
                check_literature_step(step, claim, premises, literature)
                counts["literature"] += 1
            elif reason == "leibniz":
                check_leibniz_step(step, claim, premises, claims, products, objects, ensure_claim, new_stack)
                counts["rule"] += 1
            elif reason == "naturality":
                require("map" in premises, f"{step['id']}: missing premise map")
                require("differential" in premises, f"{step['id']}: missing premise differential")
                check_naturality_like(
                    step,
                    claim,
                    as_nonempty_str(premises["map"], f"{step['id']}: premises.map"),
                    as_nonempty_str(premises["differential"], f"{step['id']}: premises.differential"),
                    claims,
                    maps,
                    objects,
                    ensure_claim,
                    new_stack,
                    "naturality",
                )
                counts["rule"] += 1
            elif reason == "cofiber":
                for key in ("cofiber", "map", "differential"):
                    require(key in premises, f"{step['id']}: missing premise {key}")
                cofiber_id = as_nonempty_str(premises["cofiber"], f"{step['id']}: premises.cofiber")
                map_id = as_nonempty_str(premises["map"], f"{step['id']}: premises.map")
                require(cofiber_id in cofibers, f"{step['id']}: unknown cofiber {cofiber_id!r}")
                require(map_id in maps, f"{step['id']}: unknown map {map_id!r}")
                require(map_id in cofibers[cofiber_id]["maps"], f"{step['id']}: map {map_id!r} is not in cofiber {cofiber_id}")
                require(
                    maps[map_id]["meta"]["kind"] in COFIBER_MAP_KINDS,
                    f"{step['id']}: map {map_id!r} must be a cofiber map",
                )
                check_naturality_like(
                    step,
                    claim,
                    map_id,
                    as_nonempty_str(premises["differential"], f"{step['id']}: premises.differential"),
                    claims,
                    maps,
                    objects,
                    ensure_claim,
                    new_stack,
                    "cofiber",
                )
                counts["rule"] += 1
            elif reason == "mahowald":
                for key in ("certificate", "differential"):
                    require(key in premises, f"{step['id']}: missing premise {key}")
                cert_id = as_nonempty_str(premises["certificate"], f"{step['id']}: premises.certificate")
                require(cert_id in certificates, f"{step['id']}: unknown Mahowald certificate {cert_id!r}")
                cert = certificates[cert_id]
                require(cert["conditions"], f"{cert_id}: Mahowald certificate requires conditions")
                for condition in cert["conditions"]:
                    check_cofiber_condition(condition, cert, maps, claims, ensure_claim, new_stack)
                check_naturality_like(
                    step,
                    claim,
                    cert["map"],
                    as_nonempty_str(premises["differential"], f"{step['id']}: premises.differential"),
                    claims,
                    maps,
                    objects,
                    ensure_claim,
                    new_stack,
                    "mahowald",
                )
                counts["rule"] += 1
            else:
                raise ProofError(f"{step['id']}: unsupported reason {reason!r}")

        verified = counts["observation"] + counts["rule"]
        if verified == 0:
            require(
                claim["status"] == "literature",
                f"{cid}: claim has no verified machine step but status is {claim['status']!r}",
            )
            result = "literature"
        else:
            require(
                claim["status"] in ("proved", "computed"),
                f"{cid}: claim has verified steps but status is {claim['status']!r}",
            )
            if claim["status"] == "computed":
                require(counts["rule"] == 0, f"{cid}: computed claim cannot rely on derived rule steps")
            result = claim["status"]
        cache[cid] = result
        return result

    statuses = {cid: ensure_claim(cid, set()) for cid in claims}
    return {
        "claims": len(claims),
        "proved": sum(1 for status in statuses.values() if status == "proved"),
        "computed": sum(1 for status in statuses.values() if status == "computed"),
        "literature_claims": sum(1 for status in statuses.values() if status == "literature"),
        "observations": len(observations),
        "nonzero_observations": sum(1 for obs in observations.values() if obs["nonzero"]),
        "literature_records": len(literature),
        "maps": len(maps),
        "products": len(products),
        "cofibers": len(cofibers),
        "mahowald_certificates": len(certificates),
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
        f"({summary['proved']} proved, {summary['computed']} computed, "
        f"{summary['literature_claims']} literature), "
        f"{summary['observations']} observations ({summary['nonzero_observations']} nonzero), "
        f"{summary['literature_records']} literature records, "
        f"{summary['maps']} maps, {summary['products']} products, "
        f"{summary['cofibers']} cofibers, {summary['mahowald_certificates']} Mahowald certificates, "
        f"{summary['steps']} steps"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
