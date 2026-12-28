"""Tests for the v1 Adams spectral sequence proof-log checker."""

from __future__ import annotations

import copy
import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PROOF_LOG_PATH = ROOT / "prototype/ext-rs/proof_log.py"
RESULTS = ROOT / "prototype/ext-rs/results"
SPHERE_PROOF = RESULTS / "d2-sphere-proof.json"
RP2_PROOF = RESULTS / "d2-rp2-proof.json"
BAD_NATURALITY = ROOT / "prototype/ext-rs/fixtures/d2-rp2-bad-naturality.json"


def load_checker():
    spec = importlib.util.spec_from_file_location("proof_log", PROOF_LOG_PATH)
    module = importlib.util.module_from_spec(spec)
    assert spec.loader is not None
    spec.loader.exec_module(module)
    return module


checker = load_checker()


def base_log() -> dict:
    cells = [
        {"n": 1, "s": 0, "t": 1, "dim": 1},
        {"n": 2, "s": 0, "t": 2, "dim": 1},
        {"n": 3, "s": 0, "t": 3, "dim": 1},
        {"n": 0, "s": 2, "t": 2, "dim": 1},
        {"n": 1, "s": 2, "t": 3, "dim": 1},
        {"n": 2, "s": 2, "t": 4, "dim": 2},
    ]

    def obj(oid: str) -> dict:
        return {
            "id": oid,
            "kind": "module",
            "label": f"test module {oid}",
            "prime": 2,
            "module": {"name": oid, "min_degree": 0, "reduced": None},
            "parameters": {"max_n": 3, "max_s": 2, "e2_max_t": 5, "e2_max_s": 2},
            "e2_cells": copy.deepcopy(cells),
        }

    return {
        "schema": "homology-db/adams-proof-log/v1",
        "generated_by": "tests/test_proof_log.py",
        "objects": [obj("A"), obj("B")],
        "maps": [],
        "products": [],
        "cofibers": [],
        "mahowald_certificates": [],
        "observations": [],
        "literature": [],
        "claims": [],
        "steps": [],
    }


def claim(cid: str, obj: str, source: tuple[int, int, int], target: tuple[int, int, int], coeffs: list[int], status: str) -> dict:
    sn, ss, si = source
    tn, ts, td = target
    return {
        "id": cid,
        "kind": "differential",
        "page": 2,
        "object": obj,
        "source": {"n": sn, "s": ss, "t": sn + ss, "basis_index": si, "dim": 1},
        "target": {"n": tn, "s": ts, "t": tn + ts, "dim": td, "coefficients": coeffs},
        "status": status,
    }


def observation(oid: str, obj: str, source: tuple[int, int, int, int], target: tuple[int, int, int], coeffs: list[int]) -> dict:
    sn, ss, st, si = source
    tn, ts, td = target
    return {
        "id": oid,
        "object": obj,
        "source": {"n": sn, "s": ss, "t": st, "basis_index": si, "dim": 1},
        "target": {"n": tn, "s": ts, "t": tn + ts, "dim": td},
        "coefficients": coeffs,
        "nonzero": any(coeffs),
        "raw": f"test d_2 x_({sn}, {ss}, {si}) = {coeffs}",
    }


def observation_step(sid: str, cid: str, obj: str, obs_id: str, c: dict) -> dict:
    return {
        "id": sid,
        "claim": cid,
        "depth": 0,
        "reason": "observation",
        "page": 2,
        "object": obj,
        "source": copy.deepcopy(c["source"]),
        "target": copy.deepcopy(c["target"]),
        "premises": {"observation": obs_id},
        "status": "verified",
        "info": "test observation",
    }


def require_failure(test: unittest.TestCase, log: dict, fragment: str) -> None:
    with test.assertRaises(checker.ProofError) as caught:
        checker.verify(log)
    test.assertIn(fragment, str(caught.exception))


class ProofLogArtifactTests(unittest.TestCase):
    def test_sphere_and_rp2_proofs_pass(self) -> None:
        for path in (SPHERE_PROOF, RP2_PROOF):
            summary = checker.verify(json.loads(path.read_text(encoding="utf-8")))
            self.assertGreaterEqual(summary["proved"], 1)

    def test_deliberately_bad_naturality_fixture_fails(self) -> None:
        bad = json.loads(BAD_NATURALITY.read_text(encoding="utf-8"))
        require_failure(self, bad, "naturality: target.coefficients mismatch")

    def test_literature_only_claim_is_not_promoted(self) -> None:
        log = json.loads(SPHERE_PROOF.read_text(encoding="utf-8"))
        log["steps"] = [step for step in log["steps"] if step["reason"] != "observation"]
        require_failure(self, log, "no verified machine step")

    def test_missing_premises_are_rejected(self) -> None:
        log = json.loads(RP2_PROOF.read_text(encoding="utf-8"))
        naturality = next(step for step in log["steps"] if step["reason"] == "naturality")
        del naturality["premises"]["map"]
        require_failure(self, log, "missing premise map")

        log = json.loads(SPHERE_PROOF.read_text(encoding="utf-8"))
        observation_step_record = next(step for step in log["steps"] if step["reason"] == "observation")
        del observation_step_record["premises"]["observation"]
        require_failure(self, log, "missing premise observation")

        log = json.loads(SPHERE_PROOF.read_text(encoding="utf-8"))
        literature_step = next(step for step in log["steps"] if step["reason"] == "literature")
        del literature_step["premises"]["literature"]
        require_failure(self, log, "missing premise literature")


class ProofLogRuleTests(unittest.TestCase):
    def test_leibniz_checks_product_records_and_rejects_mismatch(self) -> None:
        log = base_log()
        c_dx = claim("c-dx", "A", (1, 0, 0), (0, 2, 1), [1], "computed")
        c_dy = claim("c-dy", "A", (2, 0, 0), (1, 2, 1), [1], "computed")
        c_dxy = claim("c-dxy", "A", (3, 0, 0), (2, 2, 2), [1, 1], "proved")
        log["observations"] = [
            observation("obs-x", "A", (1, 0, 1, 0), (0, 2, 1), [1]),
            observation("obs-y", "A", (2, 0, 2, 0), (1, 2, 1), [1]),
        ]
        log["claims"] = [c_dx, c_dy, c_dxy]
        log["products"] = [
            {
                "id": "prod-xy",
                "object": "A",
                "left": {"n": 1, "s": 0, "basis_index": 0},
                "right": {"n": 2, "s": 0, "basis_index": 0},
                "result": {"n": 3, "s": 0, "coefficients": [1]},
                "provenance": {"method": "test product", "source": "unit test"},
            },
            {
                "id": "prod-dx-y",
                "object": "A",
                "left": {"n": 0, "s": 2, "basis_index": 0},
                "right": {"n": 2, "s": 0, "basis_index": 0},
                "result": {"n": 2, "s": 2, "coefficients": [1, 0]},
                "provenance": {"method": "test product", "source": "unit test"},
            },
            {
                "id": "prod-x-dy",
                "object": "A",
                "left": {"n": 1, "s": 0, "basis_index": 0},
                "right": {"n": 1, "s": 2, "basis_index": 0},
                "result": {"n": 2, "s": 2, "coefficients": [0, 1]},
                "provenance": {"method": "test product", "source": "unit test"},
            },
        ]
        log["steps"] = [
            observation_step("step-dx", "c-dx", "A", "obs-x", c_dx),
            observation_step("step-dy", "c-dy", "A", "obs-y", c_dy),
            {
                "id": "step-dxy",
                "claim": "c-dxy",
                "depth": 1,
                "reason": "leibniz",
                "page": 2,
                "object": "A",
                "source": copy.deepcopy(c_dxy["source"]),
                "target": copy.deepcopy(c_dxy["target"]),
                "premises": {
                    "left_claim": "c-dx",
                    "right_claim": "c-dy",
                    "source_product": "prod-xy",
                    "left_term": "prod-dx-y",
                    "right_term": "prod-x-dy",
                },
                "status": "verified",
                "info": "test Leibniz",
            },
        ]
        checker.verify(log)
        log["products"][1]["result"]["coefficients"] = [0, 0]
        require_failure(self, log, "Leibniz result vector mismatch")
        missing = copy.deepcopy(log)
        missing["products"][1]["result"]["coefficients"] = [1, 0]
        del missing["steps"][-1]["premises"]["source_product"]
        require_failure(self, missing, "missing premise source_product")

    def test_cofiber_and_mahowald_require_registered_evidence(self) -> None:
        log = base_log()
        c_a = claim("c-a", "A", (1, 0, 0), (0, 2, 1), [1], "computed")
        c_b = claim("c-b", "B", (1, 0, 0), (0, 2, 1), [1], "proved")
        log["observations"] = [observation("obs-a", "A", (1, 0, 1, 0), (0, 2, 1), [1])]
        log["claims"] = [c_a, c_b]
        log["maps"] = [
            {
                "id": "map-ab",
                "name": "identity test map A to B",
                "source": "A",
                "target": "B",
                "prime": 2,
                "page": 2,
                "kind": "cofiber_map",
                "provenance": {"method": "test map", "source": "unit test"},
                "action": [
                    {
                        "source_bidegree": {"n": 1, "s": 0},
                        "target_bidegree": {"n": 1, "s": 0},
                        "matrix": [[1]],
                    },
                    {
                        "source_bidegree": {"n": 0, "s": 2},
                        "target_bidegree": {"n": 0, "s": 2},
                        "matrix": [[1]],
                    },
                ],
            }
        ]
        log["cofibers"] = [
            {
                "id": "cof-ab",
                "name": "test cofiber A -> B",
                "maps": ["map-ab"],
                "provenance": {"method": "test cofiber", "source": "unit test"},
            }
        ]
        log["mahowald_certificates"] = [
            {
                "id": "cert-ab",
                "cofiber": "cof-ab",
                "map": "map-ab",
                "conditions": [{"kind": "map_isomorphism", "bidegree": {"n": 1, "s": 0}}],
                "provenance": {"method": "test certificate", "source": "unit test"},
            }
        ]
        base_steps = [observation_step("step-a", "c-a", "A", "obs-a", c_a)]
        cofiber_step = {
            "id": "step-b-cofiber",
            "claim": "c-b",
            "depth": 1,
            "reason": "cofiber",
            "page": 2,
            "object": "B",
            "source": copy.deepcopy(c_b["source"]),
            "target": copy.deepcopy(c_b["target"]),
            "premises": {"cofiber": "cof-ab", "map": "map-ab", "differential": "c-a"},
            "status": "verified",
            "info": "test cofiber propagation",
        }
        log["steps"] = base_steps + [cofiber_step]
        checker.verify(log)

        bad_cofiber = copy.deepcopy(log)
        bad_cofiber["steps"][-1]["premises"]["map"] = "missing-map"
        require_failure(self, bad_cofiber, "unknown map 'missing-map'")
        missing_cofiber = copy.deepcopy(log)
        del missing_cofiber["steps"][-1]["premises"]["cofiber"]
        require_failure(self, missing_cofiber, "missing premise cofiber")

        mahowald_step = {
            "id": "step-b-mahowald",
            "claim": "c-b",
            "depth": 1,
            "reason": "mahowald",
            "page": 2,
            "object": "B",
            "source": copy.deepcopy(c_b["source"]),
            "target": copy.deepcopy(c_b["target"]),
            "premises": {"certificate": "cert-ab", "differential": "c-a"},
            "status": "verified",
            "info": "test Mahowald-conditioned propagation",
        }
        mahowald_log = copy.deepcopy(log)
        mahowald_log["steps"] = base_steps + [mahowald_step]
        checker.verify(mahowald_log)

        bad_mahowald = copy.deepcopy(mahowald_log)
        bad_mahowald["mahowald_certificates"][0]["conditions"] = [
            {"kind": "map_injective", "bidegree": {"n": 2, "s": 2}}
        ]
        require_failure(self, bad_mahowald, "map has no action at (2, 2)")

        del mahowald_log["steps"][-1]["premises"]["certificate"]
        require_failure(self, mahowald_log, "missing premise certificate")


if __name__ == "__main__":
    unittest.main()
