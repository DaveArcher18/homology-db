"""Independent checks on homotopy-v1.1 records, from homology records and theorems only.

1. mod-C Hurewicz (Serre), per prime p and for Q, on simply connected entries:
   if H~_i(X; F_p) = 0 for i < m then pi_i(X) has no p-torsion for i < m, and
   pi_m (x) Z_(p) = H_m (x) Z_(p). Rationally the same with Q.
   Consequence used most: a p-locally acyclic X has no p-torsion in any pi_n.
2. Rational ranks for simply connected closed 4-manifolds with b = b_2 >= 2:
   H_*(Omega M; Q) has Poincare series 1/(1 - b t + t^2), and PBW
   (U L = Lambda(L_odd) (x) S(L_even)) gives rank pi_{n+1} (x) Q = dim L_n.

    python3 -I homotopy_checks.py <homotopy-records-dir> <homology-records-dir>
"""
from __future__ import annotations

import glob
import json
import os
import sys
from collections import Counter, defaultdict
from math import comb

HREC, HOM = sys.argv[1], sys.argv[2]

homology = {}
for f in glob.glob(os.path.join(HOM, "*.homology.Z.json")):
    d = json.load(open(f))
    homology[d["space"]] = {h["degree"]: [int(x) for x in h["invariant_factors"]] for h in d["homology"]}


def red_hom(space, k, p):
    """dim H~_k(X; F_p) (p = 0 for Q) from integral homology."""
    inv = homology[space]
    free = sum(1 for x in inv.get(k, []) if x == 0) - (1 if k == 0 else 0)
    if p == 0:
        return free
    t = sum(1 for x in inv.get(k, []) if x and x % p == 0)
    t1 = sum(1 for x in inv.get(k - 1, []) if x and x % p == 0)
    return free + t + t1


def vp(n, p):
    v = 0
    while n % p == 0:
        n //= p
        v += 1
    return v


def plocal(group, p):
    """(free rank, sorted p-primary torsion orders) of an abelian group record."""
    if p == 0:
        return group["free_rank"], []
    return group["free_rank"], sorted(p ** vp(int(m), p) for m in group["torsion"] if int(m) % p == 0)


def lie_ranks(b, nmax):
    """dim L_n, n = 1..nmax, for U L with Poincare series 1/(1 - b t + t^2)."""
    P = [0] * (nmax + 1)
    P[0] = 1
    for n in range(1, nmax + 1):
        P[n] = b * P[n - 1] - (P[n - 2] if n >= 2 else 0)
    r = [0] * (nmax + 1)
    for n in range(1, nmax + 1):
        # series of prod over k < n of the PBW factors, truncated at degree n
        S = [0] * (nmax + 1)
        S[0] = 1
        for k in range(1, n):
            # multiply by (1 + t^k)^r (exterior) or (1 - t^k)^(-r) (symmetric), truncated
            R = r[k]
            if R == 0:
                continue
            F = [0] * (nmax + 1)
            for j in range(0, nmax // k + 1):
                F[j * k] = comb(R, j) if k % 2 else comb(R + j - 1, j)
            S = [sum(S[i] * F[d - i] for i in range(d + 1)) for d in range(nmax + 1)]
        r[n] = P[n] - S[n]
    return r


tally = defaultdict(Counter)
fails = defaultdict(list)
for f in sorted(glob.glob(os.path.join(HREC, "*.homotopy.json"))):
    d = json.load(open(f))
    s = d["space"]
    if s not in homology or d.get("pi1", {}).get("outcome") != "trivial" or len(d["components"]) != 1:
        continue
    degs = d["components"][0]["degrees"]
    groups = {int(k): v["group"] for k, v in degs.items() if v.get("group") is not None}
    if not groups:
        continue
    D = d["complex"]["dimension"]
    # 1. mod-C Hurewicz, p in {0, 2, 3, 5, 7, 11, 13}
    for p in [0, 2, 3, 5, 7, 11, 13]:
        m = next((i for i in range(1, D + 1) if red_hom(s, i, p)), None)
        for n, g in groups.items():
            fr, tors = plocal(g, p)
            if m is None or n < m:
                ok = (fr == 0) if p == 0 else (not tors)
                tally["modC_vanishing_below_connectivity"]["pass" if ok else "fail"] += 1
                if not ok:
                    fails["modC"].append((s, p, n, g))
            elif n == m:
                inv = homology[s][m]
                hfree = sum(1 for x in inv if x == 0)
                htors = sorted(p ** vp(x, p) for x in inv if x and p and x % p == 0)
                ok = fr == hfree and (p == 0 or tors == htors)
                tally["modC_hurewicz_at_connectivity"]["pass" if ok else "fail"] += 1
                if not ok:
                    fails["modC_hurewicz"].append((s, p, n, g, inv))
    # 2. rational ranks of simply connected closed 4-manifolds, b2 >= 2
    if D == 4 and homology[s].get(4) == [0] and homology[s].get(1, [0]) == [] or (D == 4 and homology[s].get(4) == [0] and not any(homology[s].get(1, []))):
        b = sum(1 for x in homology[s].get(2, []) if x == 0)
        if b >= 2:
            r = lie_ranks(b, 16)
            for n, g in groups.items():
                ok = g["free_rank"] == r[n - 1]
                tally["rational_rank_4manifold"]["pass" if ok else "fail"] += 1
                if not ok:
                    fails["rational"].append((s, n, g["free_rank"], r[n - 1]))
            tally["rational_rank_4manifold (spaces)"][s] += 0

for k, v in tally.items():
    print(f"{k:45s} {dict(v)}")
for k, v in fails.items():
    print("==", k, len(v), v[:6])
print("lie ranks b=3:", lie_ranks(3, 6)[1:], " b=22:", lie_ranks(22, 3)[1:])
