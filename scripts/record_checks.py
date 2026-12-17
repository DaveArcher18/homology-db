#!/usr/bin/env python3
"""Record-level consistency checks over the computed corpus.

    python3 scripts/record_checks.py [--corpus PATH]

These are checks on the stored JSON records (rings, homology, Steenrod and
homotopy), not recomputations from a complex. They run on every import and in
CI, on the 198 spaces computed by cohomology-tables; the 14 derived projective
spaces are covered by the projective-rule test instead.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from math import comb
from pathlib import Path

from ring_checks import (RingRecord, betti, check_associativity, check_graded_commutativity,
                         check_hilbert, check_poincare, check_relations,
                         check_torsion_annihilation, det_int, mu_ranks, signature,
                         tensor_mu_ranks)

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CORPUS = ROOT / "corpus" / "cohomology-tables-v1"
THEORY_COEFFICIENTS = {
    "HZ": "Z", "HQ": "Q", "HF_2": "F_2", "HF_3": "F_3",
    "HF_5": "F_5", "HF_7": "F_7", "HF_11": "F_11",
}
COEFFICIENTS = ["Z", "Q", "F_2", "F_3", "F_5", "F_7", "F_11"]
CHECK_NAMES = (
    "graded_commutativity", "associativity", "torsion_annihilation",
    "relations_hold", "presentation_hilbert_function", "poincare_duality_pairing",
    "euler_char_vs_f_vector", "uct_cohomology_dims", "uct_integral",
    "kunneth_betti", "kunneth_cup_rank_profile", "connected_sum_betti",
    "connected_sum_cup_ranks_below_top", "intersection_form_symmetric_unimodular",
    "even_form_iff_wu_v2_zero (Z ring vs FpKernel)", "rokhlin_sigma_0_mod_16",
    "van_der_blij_cc_eq_sigma_mod_8", "signature_Z_vs_Q_records",
    "literature_b2_signature_parity", "lens_linking_form_p5",
    "modC_vanishing_below_connectivity", "modC_hurewicz_at_connectivity",
    "rational_rank_4manifold",
)


class Report:
    def __init__(self):
        self.tally = defaultdict(Counter)
        self.problems = defaultdict(list)
        self.skipped = Counter()
        self.registry_errors = []

    def note(self, check, ok, where, detail=None):
        self.tally[check]["pass" if ok else "fail"] += 1
        if not ok:
            self.problems[check].append((where, detail))

    def failure_lines(self):
        lines = list(self.registry_errors)
        for check in sorted(self.problems):
            items = self.problems[check]
            lines.append(f"record check {check}: {len(items)} failure(s)")
            for where, detail in items[:8]:
                lines.append(f"  {check} {where}: {str(detail)[:300]}")
        return lines


def _red_hom(inv, k, p):
    free = sum(1 for x in inv.get(k, []) if x == 0) - (1 if k == 0 else 0)
    if p == 0:
        return free
    t = sum(1 for x in inv.get(k, []) if x and x % p == 0)
    t1 = sum(1 for x in inv.get(k - 1, []) if x and x % p == 0)
    return free + t + t1


def _vp(n, p):
    v = 0
    while n % p == 0:
        n //= p
        v += 1
    return v


def _plocal(group, p):
    if p == 0:
        return group["free_rank"], []
    return group["free_rank"], sorted(p ** _vp(int(m), p) for m in group["torsion"] if int(m) % p == 0)


def _lie_ranks(b, nmax):
    P = [0] * (nmax + 1)
    P[0] = 1
    for n in range(1, nmax + 1):
        P[n] = b * P[n - 1] - (P[n - 2] if n >= 2 else 0)
    r = [0] * (nmax + 1)
    for n in range(1, nmax + 1):
        S = [0] * (nmax + 1)
        S[0] = 1
        for k in range(1, n):
            R = r[k]
            if R == 0:
                continue
            F = [0] * (nmax + 1)
            for j in range(0, nmax // k + 1):
                F[j * k] = comb(R, j) if k % 2 else comb(R + j - 1, j)
            S = [sum(S[i] * F[d - i] for i in range(d + 1)) for d in range(nmax + 1)]
        r[n] = P[n] - S[n]
    return r


def check_lens_linking(report, rings, steenrod):
    """p=5 lens linking form: <x1 beta x1, [L]> in the square class of (n/5) q."""
    p = 5
    squares = {pow(a, 2, p) for a in range(1, p)}
    for (space, coeff), X in sorted(rings.items()):
        if coeff != "F_5":
            continue
        match = re.fullmatch(r"L\((\d+),(\d+)\)", space)
        if not match or int(match.group(1)) % p:
            continue
        n, q = int(match.group(1)), int(match.group(2))
        record = steenrod.get((space, 5))
        if record is None:
            continue
        beta = next((o for o in record.get("operations", []) if o[0] == "beta" and o[2] == 1), None)
        product = X.mul_basis(1, 0, 2, 0)
        if beta is None or not product:
            continue
        val = (int(beta[5][0]) * int(product[0])) % p
        expect = ((n // p) * q) % p
        report.note("lens_linking_form_p5", (val in squares) == (expect in squares), (space, n, q), (val, expect))


def check_homotopy(report, documents, homology):
    for doc in documents:
        block = doc.get("homotopy")
        if not block:
            continue
        space = doc.get("slug")
        if space not in homology or block.get("pi1", {}).get("outcome") != "trivial" or len(block.get("components") or []) != 1:
            continue
        degrees = block["components"][0].get("degrees") or {}
        groups = {int(k): v["group"] for k, v in degrees.items() if v.get("group") is not None}
        if not groups:
            continue
        D = doc.get("dimension")
        if D is None:
            continue
        for p in [0, 2, 3, 5, 7, 11, 13]:
            m = next((i for i in range(1, D + 1) if _red_hom(homology[space], i, p)), None)
            for n, group in groups.items():
                if n < 1:
                    continue
                fr, tors = _plocal(group, p)
                if m is None or n < m:
                    ok = (fr == 0) if p == 0 else (not tors)
                    report.note("modC_vanishing_below_connectivity", ok, (space, p, n), group)
                elif n == m:
                    inv = homology[space][m]
                    hfree = sum(1 for x in inv if x == 0)
                    htors = sorted(p ** _vp(x, p) for x in inv if x and p and x % p == 0)
                    ok = fr == hfree and (p == 0 or tors == htors)
                    report.note("modC_hurewicz_at_connectivity", ok, (space, p, n), (group, inv))
        if D == 4 and homology[space].get(4) == [0] and (
            homology[space].get(1, [0]) == [] or not any(homology[space].get(1, []))
        ):
            b = sum(1 for x in homology[space].get(2, []) if x == 0)
            if b >= 2:
                ranks = _lie_ranks(b, 16)
                for n, group in groups.items():
                    if n < 1:
                        continue
                    ok = group["free_rank"] == ranks[n - 1]
                    report.note("rational_rank_4manifold", ok, (space, n), (group["free_rank"], ranks[n - 1]))


def check_documents(documents, failures=None, require_all=False):
    """Run all record checks on corpus documents and return a Report."""
    report = Report()
    computed = [doc for doc in documents if doc.get("catalogue_source") != "derived:projective"]
    rings, homs, steenrod = {}, {}, {}
    for doc in computed:
        space = doc["upstream"]["label"]
        cx = doc.get("upstream", {}).get("complex") or {}
        dimension = cx.get("dimension") or doc.get("dimension")
        f_vector = cx.get("f_vector") or []
        for theory_id, section in doc.get("theories", {}).items():
            coeff = THEORY_COEFFICIENTS.get(theory_id)
            if coeff is None:
                continue
            ring = section.get("ring") or {}
            presentation = ring.get("presentation")
            has_presentation = presentation is not None and bool(ring.get("algebra_generators") or ring.get("relations"))
            rings[(space, coeff)] = RingRecord(
                space, coeff, dimension, (section.get("cohomology") or {}).get("complete"),
                (section.get("cohomology") or {}).get("degrees") or [],
                ring.get("products") or [],
                ring.get("algebra_generators") if has_presentation else None,
                ring.get("relations") if has_presentation else None,
            )
            if theory_id == "HZ":
                homs[space] = {
                    "complex": {"dimension": dimension, "f_vector": f_vector},
                    "homology": [
                        {"degree": e["degree"], "invariant_factors": [0] * (e.get("rank") or 0) + [int(x) for x in (e.get("torsion") or [])]}
                        for e in ((section.get("homology") or {}).get("degrees") or [])
                    ],
                }
        for prime, record in (doc.get("steenrod") or {}).items():
            steenrod[(space, int(prime))] = record

    spaces = sorted({space for space, _ in rings})
    closed = {s: steenrod[(s, 2)].get("closed_manifold") for s in spaces if (s, 2) in steenrod}

    for (space, coeff), X in sorted(rings.items()):
        if not X.complete:
            report.skipped[coeff] += 1
            continue
        n, fails = check_graded_commutativity(X)
        report.note("graded_commutativity", not fails, (space, coeff), fails[:2])
        n, fails = check_associativity(X, limit=3)
        report.note("associativity", not fails, (space, coeff), fails[:2])
        if X.R.name == "Z":
            n, fails = check_torsion_annihilation(X)
            report.note("torsion_annihilation", not fails, (space, coeff), fails[:2])
        relations = check_relations(X)
        if relations is not None:
            report.note("relations_hold", not relations[1], (space, coeff), relations[1][:3])
        hilbert = check_hilbert(X)
        if hilbert is not None:
            report.note("presentation_hilbert_function", not hilbert, (space, coeff), hilbert[:3])
        if closed.get(space):
            poincare = check_poincare(X)
            if poincare is not None:
                report.note("poincare_duality_pairing", not poincare, (space, coeff), poincare[:3])

    for s in spaces:
        hz = homs.get(s)
        if hz is None:
            continue
        chi_f = sum((-1) ** i * x for i, x in enumerate(hz["complex"]["f_vector"]))
        inv = {h["degree"]: h["invariant_factors"] for h in hz["homology"]}
        D = hz["complex"]["dimension"]
        for c in COEFFICIENTS:
            X = rings.get((s, c))
            if X is None:
                continue
            b = betti(X) if c != "Z" else [sum(1 for o in X.orders.get(k, []) if o == 0) for k in range(X.dim + 1)]
            chi = sum((-1) ** k * v for k, v in enumerate(b))
            report.note("euler_char_vs_f_vector", chi == chi_f, (s, c), (chi, chi_f))
            if c == "Z":
                continue
            p = 0 if c == "Q" else int(c.split("_")[1])
            for k in range(D + 1):
                free = sum(1 for x in inv.get(k, []) if x == 0)
                tk = sum(1 for x in inv.get(k, []) if x and p and x % p == 0)
                tk1 = sum(1 for x in inv.get(k - 1, []) if x and p and x % p == 0)
                want = free + tk + tk1
                report.note("uct_cohomology_dims", b[k] == want, (s, c, k), (b[k], want))
        X = rings.get((s, "Z"))
        if X:
            for k in range(D + 1):
                free = sorted(x for x in inv.get(k, []) if x == 0)
                tors_prev = sorted(x for x in inv.get(k - 1, []) if x not in (0, 1))
                have = sorted(X.orders.get(k, []))
                want = sorted(free + tors_prev)
                report.note("uct_integral", have == want, (s, k), (have, want))

    expected_4 = {
        "CP^2": (1, 1, False), "S^2xS^2": (2, 0, True), "CP^2#CP^2": (2, 2, False),
        "CP^2#-CP^2": (2, 0, False), "CP^2#(S^2xS^2)": (3, 1, False),
        "(S^2xS^2)#(S^2xS^2)": (4, 0, True), "K3": (22, 16, True),
        "S^3xS^1": (0, 0, True), "S^4": (0, 0, True),
    }
    for s in spaces:
        X = rings.get((s, "Z"))
        if not X or X.dim != 4 or not closed.get(s) or not X.complete:
            continue
        if X.dimvec(4) != 1 or X.orders[4][0] != 0:
            continue
        free = [i for i in range(X.dimvec(2)) if X.orders[2][i] == 0]
        M = [[X.mul_basis(2, i, 2, j)[0] for j in free] for i in free]
        b2 = len(free)
        sym = all(M[i][j] == M[j][i] for i in range(b2) for j in range(b2))
        det = det_int(M) if b2 else 1
        pos, neg = signature(M) if b2 else (0, 0)
        sig = pos - neg
        even = all(M[i][i] % 2 == 0 for i in range(b2))
        report.note("intersection_form_symmetric_unimodular", sym and abs(det) == 1, s, (sym, det))
        w = steenrod.get((s, 2))
        if w:
            v2 = next(x for x in w["wu"] if x["degree"] == 2)["coefficients"]
            report.note("even_form_iff_wu_v2_zero (Z ring vs FpKernel)", even == all(c == "0" for c in v2), s, (even, v2))
        if even:
            report.note("rokhlin_sigma_0_mod_16", sig % 16 == 0, s, sig)
        if b2:
            diag = [M[i][i] % 2 for i in range(b2)]
            A = [[M[i][j] % 2 for j in range(b2)] + [diag[i]] for i in range(b2)]
            rows, r, piv = [row[:] for row in A], 0, []
            for col in range(b2):
                pr = next((i for i in range(r, b2) if rows[i][col]), None)
                if pr is None:
                    continue
                rows[r], rows[pr] = rows[pr], rows[r]
                for i in range(b2):
                    if i != r and rows[i][col]:
                        rows[i] = [(x + y) % 2 for x, y in zip(rows[i], rows[r])]
                piv.append(col)
                r += 1
            c = [0] * b2
            for i, col in enumerate(piv):
                c[col] = rows[i][b2]
            cc = sum(c[i] * M[i][j] * c[j] for i in range(b2) for j in range(b2))
            report.note("van_der_blij_cc_eq_sigma_mod_8", (cc - sig) % 8 == 0, s, (cc, sig))
        Y = rings.get((s, "Q"))
        if Y and Y.complete and b2:
            MQ = [[Y.mul_basis(2, i, 2, j)[0] for j in range(Y.dimvec(2))] for i in range(Y.dimvec(2))]
            pq, nq = signature(MQ)
            report.note("signature_Z_vs_Q_records", {pq, nq} == {pos, neg}, s, ((pos, neg), (pq, nq)))
        if s in expected_4:
            eb2, esig, eeven = expected_4[s]
            report.note("literature_b2_signature_parity", (b2, abs(sig), even) == (eb2, esig, eeven), s,
                        ((b2, abs(sig), even), expected_4[s]))

    products = {
        "T^2": ("S^1", "S^1"), "T^3": ("T^2", "S^1"), "S^2xS^1": ("S^2", "S^1"),
        "S^3xS^1": ("S^3", "S^1"), "RP^2xS^1": ("RP^2", "S^1"), "KxS^1": ("Klein bottle", "S^1"),
        "S^2xS^2": ("S^2", "S^2"), "S^3xS^2": ("S^3", "S^2"),
        "S^2 x Poincare sphere": ("S^2", "Poincare sphere"),
        **{f"Sigma_{g} x S^1": (f"Sigma_{g}", "S^1") for g in range(2, 6)},
        **{f"N_{g} x S^1": (f"N_{g}", "S^1") for g in range(3, 7)},
    }
    for P, (A, B) in products.items():
        for c in COEFFICIENTS[1:]:
            XP, XA, XB = rings.get((P, c)), rings.get((A, c)), rings.get((B, c))
            if not (XP and XA and XB) or not (XP.complete and XA.complete and XB.complete):
                continue
            bA, bB, bP = betti(XA), betti(XB), betti(XP)
            conv = [sum(bA[i] * bB[n - i] for i in range(len(bA)) if 0 <= n - i < len(bB))
                    for n in range(len(bA) + len(bB) - 1)]
            report.note("kunneth_betti", conv == bP[:len(conv)] and sum(bP[len(conv):]) == 0, (P, c), (bP, conv))
            report.note("kunneth_cup_rank_profile", tensor_mu_ranks(XA, XB) == mu_ranks(XP), (P, c),
                        (mu_ranks(XP), tensor_mu_ranks(XA, XB)))

    def summands(name):
        match = re.fullmatch(r"\((S\^2xS\^1|S\^2twistS\^1)\)#(\d+)(?:#(RP\^3|L_3_1))?", name)
        if match:
            return [match.group(1)] * int(match.group(2)) + ([match.group(3)] if match.group(3) else [])
        match = re.fullmatch(r"(S\^2xS\^1|S\^2twistS\^1)#(RP\^3|L_3_1)", name)
        if match:
            return [match.group(1), match.group(2)]
        for a, b in [("RP^3", "RP^3"), ("L_3_1", "L_3_1"), ("L_3_1", "-L_3_1"), ("CP^2", "CP^2"),
                     ("CP^2", "-CP^2"), ("CP^2", "(S^2xS^2)"), ("(S^2xS^2)", "(S^2xS^2)"), ("RP^4", "K3")]:
            if name == f"{a}#{b}":
                return [a, b]
        if name == "RP^4#11(S^2xS^2)":
            return ["RP^4"] + ["S^2xS^2"] * 11
        return None

    canon = {"L_3_1": "L(3,1)", "-L_3_1": "L(3,1)", "-CP^2": "CP^2", "(S^2xS^2)": "S^2xS^2"}
    for s in spaces:
        parts = summands(s)
        if not parts:
            continue
        parts = [canon.get(p, p) for p in parts]
        for c in COEFFICIENTS[1:]:
            XS = rings.get((s, c))
            Xs = [rings.get((p, c)) for p in parts]
            if not XS or any(x is None for x in Xs):
                continue
            n = XS.dim
            bs = [betti(x) for x in Xs]
            orient = all(b[n] == 1 for b in bs)
            exp = [1] + [sum(b[k] for b in bs) for k in range(1, n - 1)] + [None, 1 if orient else 0]
            chi = sum((-1) ** k * sum(b[k] for b in bs) for k in range(n + 1)) - (len(bs) - 1) * (1 + (-1) ** n)
            exp[n - 1] = 0
            exp[n - 1] = (-1) ** (n - 1) * (chi - sum((-1) ** k * exp[k] for k in range(n + 1) if k != n - 1))
            report.note("connected_sum_betti", betti(XS) == exp, (s, c), (betti(XS), exp))
            if orient and XS.complete and all(x.complete for x in Xs):
                mine = {k: v for k, v in mu_ranks(XS).items() if sum(k) < n}
                want = Counter()
                for x in Xs:
                    for k, v in mu_ranks(x).items():
                        if sum(k) < n:
                            want[k] += v
                want = {k: v for k, v in want.items() if k in mine or v}
                mine = {k: v for k, v in mine.items() if v or k in want}
                report.note("connected_sum_cup_ranks_below_top", mine == want, (s, c), (mine, dict(want)))

    check_lens_linking(report, rings, steenrod)
    homology = {}
    for doc in documents:
        degrees = ((doc.get("theories", {}).get("HZ") or {}).get("homology") or {}).get("degrees") or []
        if degrees:
            homology[doc.get("slug")] = {
                e["degree"]: [0] * (e.get("rank") or 0) + [int(x) for x in (e.get("torsion") or [])]
                for e in degrees
            }
    check_homotopy(report, documents, homology)
    unknown = sorted(set(report.tally) - set(CHECK_NAMES))
    if unknown:
        report.registry_errors.append(f"record check registry: unknown check(s) {unknown}")
    if require_all:
        missing = sorted(set(CHECK_NAMES) - set(report.tally))
        if missing:
            report.registry_errors.append(f"record check registry: missing check(s) {missing}")
    if failures is not None:
        failures.extend(report.failure_lines())
    return report


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--corpus", type=Path, default=DEFAULT_CORPUS)
    args = parser.parse_args(argv)
    documents = [json.loads(path.read_text(encoding="utf-8"))
                 for path in sorted((args.corpus / "spaces").glob("*.json"))]
    report = check_documents(documents, require_all=True)
    total_pass = total_fail = 0
    for check in sorted(report.tally):
        counts = report.tally[check]
        total_pass += counts.get("pass", 0)
        total_fail += counts.get("fail", 0)
        print(f"{check}: {counts.get('pass', 0)} pass, {counts.get('fail', 0)} fail")
    if report.skipped:
        print("skipped incomplete tables: " + ", ".join(f"{k}={v}" for k, v in sorted(report.skipped.items())))
    if total_fail or report.registry_errors:
        for line in report.failure_lines():
            print(line, file=sys.stderr)
        print(f"record checks: FAIL ({total_fail} failures, {len(report.registry_errors)} registry errors)", file=sys.stderr)
        return 1
    print(f"record checks: {total_pass} passes across {len(report.tally)} checks")
    return 0


if __name__ == "__main__":
    sys.exit(main())
