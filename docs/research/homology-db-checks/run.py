"""Run the record-level checks over a cohomology-tables records/ directory."""
from __future__ import annotations

import glob
import json
import os
import sys
import time
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ringcheck import (RingRecord, check_associativity, check_graded_commutativity,
                       check_hilbert, check_poincare, check_relations,
                       check_torsion_annihilation, det_int, mu_ranks, rank_mod,
                       signature, tensor_mu_ranks, betti)

RECORDS = sys.argv[1]
ONLY = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
COEFFS = ["Z", "Q", "F2", "F3", "F5", "F7", "F11"]

rings: dict[tuple[str, str], RingRecord] = {}
homs: dict[tuple[str, str], dict] = {}
steen: dict[tuple[str, int], dict] = {}
for f in sorted(glob.glob(os.path.join(RECORDS, "*.json"))):
    base = os.path.basename(f)
    d = json.load(open(f))
    if base.endswith(".steenrod.json"):
        if d.get("status") == "computed":
            steen[(d["space"], int(base.split(".F")[1].split(".")[0]))] = d
    elif ".homology." in base:
        homs[(d["space"], d["coefficients"])] = d
    else:
        X = RingRecord(d, f)
        rings[(X.space, X.R.name)] = X

spaces = sorted({s for s, _ in rings})
closed = {s: steen[(s, 2)]["manifold"]["closed"] for s in spaces if (s, 2) in steen}
print(f"{len(rings)} ring records, {len(homs)} homology records, {len(steen)} Steenrod records, "
      f"{len(spaces)} spaces, {sum(closed.values())} closed manifolds")

tally = defaultdict(Counter)
problems = defaultdict(list)


def note(check, ok, where, detail=None):
    tally[check]["pass" if ok else "fail"] += 1
    if not ok:
        problems[check].append((where, detail))


t0 = time.time()
# ---- ring-internal
for key, X in sorted(rings.items()):
    if ONLY and "ring" not in ONLY:
        break
    if not X.complete:
        tally["skipped: incomplete table"][X.R.name] += 1
        continue
    n, f = check_graded_commutativity(X)
    note("graded_commutativity", not f, key, f[:2])
    n, f = check_associativity(X, limit=3)
    note("associativity", not f, key, f[:2])
    if X.R.name == "Z":
        n, f = check_torsion_annihilation(X)
        note("torsion_annihilation", not f, key, f[:2])
    r = check_relations(X)
    if r is not None:
        note("relations_hold", not r[1], key, r[1][:3])
    h = check_hilbert(X)
    if h is not None:
        note("presentation_hilbert_function", not h, key, h[:3])
    if closed.get(X.space):
        pd = check_poincare(X)
        if pd is not None:
            note("poincare_duality_pairing", not pd, key, pd[:3])
print(f"ring-internal checks: {time.time() - t0:.1f}s", file=sys.stderr)

# ---- cross-record: Euler characteristic, UCT, group-level duality
fd = {"Z": "Z", "Q": "Q", "F2": "F_2", "F3": "F_3", "F5": "F_5", "F7": "F_7", "F11": "F_11"}
for s in spaces:
    hz = homs.get((s, "Z"))
    if hz is None:
        continue
    fv = hz["complex"]["f_vector"]
    chi_f = sum((-1) ** i * x for i, x in enumerate(fv))
    inv = {h["degree"]: [int(x) for x in h["invariant_factors"]] for h in hz["homology"]}
    D = hz["complex"]["dimension"]
    for c in COEFFS:
        X = rings.get((s, fd[c]))
        if X is None:
            continue
        b = betti(X) if c != "Z" else [sum(1 for o in X.orders.get(k, []) if o == 0) for k in range(X.dim + 1)]
        chi = sum((-1) ** k * v for k, v in enumerate(b))
        note("euler_char_vs_f_vector", chi == chi_f, (s, c), (chi, chi_f))
        if c in ("Z",):
            continue
        p = 0 if c == "Q" else int(c[1:])
        for k in range(D + 1):
            free = sum(1 for x in inv.get(k, []) if x == 0)
            tk = sum(1 for x in inv.get(k, []) if x and p and x % p == 0)
            tk1 = sum(1 for x in inv.get(k - 1, []) if x and p and x % p == 0)
            want = free + tk + tk1
            note("uct_cohomology_dims", b[k] == want, (s, c, k), (b[k], want))
    # integral cohomology from integral homology (UCT over Z)
    X = rings.get((s, "Z"))
    if X:
        for k in range(D + 1):
            free = sorted(x for x in inv.get(k, []) if x == 0)
            tors_prev = sorted(x for x in inv.get(k - 1, []) if x not in (0, 1))
            have = sorted(X.orders.get(k, []))
            want = sorted(free + tors_prev)
            note("uct_integral", have == want, (s, k), (have, want))

# ---- 4-manifolds: intersection form
expected_4 = {  # (b2, |signature|, even?) from the literature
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
        continue  # non-orientable
    free = [i for i in range(X.dimvec(2)) if X.orders[2][i] == 0]
    M = [[X.mul_basis(2, i, 2, j)[0] for j in free] for i in free]
    b2 = len(free)
    sym = all(M[i][j] == M[j][i] for i in range(b2) for j in range(b2))
    det = det_int(M) if b2 else 1
    pos, neg = signature(M) if b2 else (0, 0)
    sig = pos - neg
    even = all(M[i][i] % 2 == 0 for i in range(b2))
    note("intersection_form_symmetric_unimodular", sym and abs(det) == 1, s, (sym, det))
    w = steen.get((s, 2))
    if w:
        v2 = next(x for x in w["wu"] if x["degree"] == 2)["coefficients"]
        v2zero = all(c == "0" for c in v2)
        note("even_form_iff_wu_v2_zero (Z ring vs FpKernel)", even == v2zero, s, (even, v2))
    if even:
        note("rokhlin_sigma_0_mod_16", sig % 16 == 0, s, sig)
    # van der Blij: c.c = sigma mod 8 for a characteristic vector c
    if b2:
        diag = [M[i][i] % 2 for i in range(b2)]
        # solve M c = diag mod 2 by brute force over small b2, else Gaussian elimination mod 2
        import itertools
        A = [[M[i][j] % 2 for j in range(b2)] + [diag[i]] for i in range(b2)]
        # Gaussian elimination mod 2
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
        note("van_der_blij_cc_eq_sigma_mod_8", (cc - sig) % 8 == 0, s, (cc, sig))
    # Q ring: same |signature|
    Y = rings.get((s, "Q"))
    if Y and Y.complete and b2:
        MQ = [[Y.mul_basis(2, i, 2, j)[0] for j in range(Y.dimvec(2))] for i in range(Y.dimvec(2))]
        pq, nq = signature(MQ)
        note("signature_Z_vs_Q_records", {pq, nq} == {pos, neg}, s, ((pos, neg), (pq, nq)))
    if s in expected_4:
        eb2, esig, eeven = expected_4[s]
        note("literature_b2_signature_parity", (b2, abs(sig), even) == (eb2, esig, eeven), s,
             ((b2, abs(sig), even), expected_4[s]))

# ---- Kunneth: products in the catalogue
products = {
    "T^2": ("S^1", "S^1"), "T^3": ("T^2", "S^1"), "S^2xS^1": ("S^2", "S^1"),
    "S^3xS^1": ("S^3", "S^1"), "RP^2xS^1": ("RP^2", "S^1"), "KxS^1": ("Klein bottle", "S^1"),
    "S^2xS^2": ("S^2", "S^2"), "S^3xS^2": ("S^3", "S^2"),
    "S^2 x Poincare sphere": ("S^2", "Poincare sphere"),
    **{f"Sigma_{g} x S^1": (f"Sigma_{g}", "S^1") for g in range(2, 6)},
    **{f"N_{g} x S^1": (f"N_{g}", "S^1") for g in range(3, 7)},
}
for P, (A, B) in products.items():
    for c in ["Q", "F_2", "F_3", "F_5", "F_7", "F_11"]:
        XP, XA, XB = rings.get((P, c)), rings.get((A, c)), rings.get((B, c))
        if not (XP and XA and XB) or not (XP.complete and XA.complete and XB.complete):
            tally["kunneth (skipped)"]["missing"] += 1
            continue
        bA, bB, bP = betti(XA), betti(XB), betti(XP)
        conv = [sum(bA[i] * bB[n - i] for i in range(len(bA)) if 0 <= n - i < len(bB))
                for n in range(len(bA) + len(bB) - 1)]
        note("kunneth_betti", conv == bP[:len(conv)] and sum(bP[len(conv):]) == 0, (P, c), (bP, conv))
        note("kunneth_cup_rank_profile", tensor_mu_ranks(XA, XB) == mu_ranks(XP), (P, c),
             (mu_ranks(XP), tensor_mu_ranks(XA, XB)))

# ---- connected sums of closed n-manifolds: Betti numbers and cup ranks below the top
import re
def summands(name):
    m = re.fullmatch(r"\((S\^2xS\^1|S\^2twistS\^1)\)#(\d+)(?:#(RP\^3|L_3_1))?", name)
    if m:
        return [m.group(1)] * int(m.group(2)) + ([m.group(3)] if m.group(3) else [])
    alias = {"L_3_1": "L(3,1)", "-L_3_1": "L(3,1)", "RP^3": "RP^3", "-CP^2": "CP^2"}
    m = re.fullmatch(r"(S\^2xS\^1|S\^2twistS\^1)#(RP\^3|L_3_1)", name)
    if m:
        return [m.group(1), m.group(2)]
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
    for c in ["Q", "F_2", "F_3", "F_5", "F_7", "F_11"]:
        XS = rings.get((s, c))
        Xs = [rings.get((p, c)) for p in parts]
        if not XS or any(x is None for x in Xs):
            tally["connected_sum (skipped)"]["missing summand"] += 1
            continue
        n = XS.dim
        bs = [betti(x) for x in Xs]
        orient = all(b[n] == 1 for b in bs)
        exp = [1] + [sum(b[k] for b in bs) for k in range(1, n - 1)] + [None, 1 if orient else 0]
        chi = sum((-1) ** k * sum(b[k] for b in bs) for k in range(n + 1)) - (len(bs) - 1) * (1 + (-1) ** n)
        exp[n - 1] = 0
        exp[n - 1] = (-1) ** (n - 1) * (chi - sum((-1) ** k * exp[k] for k in range(n + 1) if k != n - 1))
        note("connected_sum_betti", betti(XS) == exp, (s, c), (betti(XS), exp))
        if orient and XS.complete and all(x.complete for x in Xs):
            mine = {k: v for k, v in mu_ranks(XS).items() if sum(k) < n}
            want = Counter()
            for x in Xs:
                for k, v in mu_ranks(x).items():
                    if sum(k) < n:
                        want[k] += v
            want = {k: v for k, v in want.items() if k in mine or v}
            mine = {k: v for k, v in mine.items() if v or k in want}
            note("connected_sum_cup_ranks_below_top", mine == want, (s, c), (mine, dict(want)))

print(f"all checks: {time.time() - t0:.1f}s", file=sys.stderr)
print()
for check in sorted(tally):
    print(f"{check:58s} {dict(tally[check])}")
print()
for check, items in problems.items():
    print(f"== {check}: {len(items)} failures")
    for where, detail in items[:8]:
        print("   ", where, str(detail)[:300])
