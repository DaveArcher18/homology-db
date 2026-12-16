"""Forgery (data-mutation) analysis of cup-product structure constants.

For every complete ring record, every unordered pair of positive-degree basis
classes {x, y} with H^(|x|+|y|) != 0, and every coordinate t of the product:
change the t-th coefficient of x*y by +1 (and of y*x by the graded sign), then ask
which ring-internal checks fail. Graded commutativity is kept true by
construction, so it cannot be the catcher. Guards evaluated:

  associativity            every record
  poincare_duality_pairing closed manifolds with H^D one-dimensional
  torsion_annihilation     Z records

    python3 -I forge.py <records-dir> [max_basis]   (24: about 50 s)
"""
from __future__ import annotations

import glob
import json
import os
import sys
import time
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ringcheck import (RingRecord, check_associativity, check_poincare,
                       check_torsion_annihilation)

RECORDS = sys.argv[1]


def local_assoc_fails(X, touched):
    B = [(k, i) for k in sorted(X.orders) if k > 0 for i in range(X.dimvec(k))]
    for x in B:
        for y in B:
            for z in B:
                if x not in touched and y not in touched and z not in touched:
                    continue
                (a, i), (b, j), (c, k) = x, y, z
                if a + b + c > X.top or X.dimvec(a + b + c) == 0:
                    continue
                left = X.mul(a + b, X.mul_basis(a, i, b, j), c, X.unit_vec(c, k)) if X.dimvec(a + b) else X.zero(a + b + c)
                right = X.mul(a, X.unit_vec(a, i), b + c, X.mul_basis(b, j, c, k)) if X.dimvec(b + c) else X.zero(a + b + c)
                o = X.orders[a + b + c]
                if X.R.reduce(left, o) != X.R.reduce(right, o):
                    return True
    return False
MAXB = int(sys.argv[2]) if len(sys.argv) > 2 else 45

closed = {}
for f in glob.glob(os.path.join(RECORDS, "*.F2.steenrod.json")):
    d = json.load(open(f))
    if d.get("status") == "computed":
        closed[d["space"]] = d["manifold"]["closed"]

stats = defaultdict(Counter)       # coefficient ring -> outcome counts
by_guard = defaultdict(Counter)    # coefficient ring -> guard -> caught count
unguarded_examples = defaultdict(list)
per_space_unguarded = Counter()
t0 = time.time()
for f in sorted(glob.glob(os.path.join(RECORDS, "*.json"))):
    b = os.path.basename(f)
    if ".steenrod." in b or ".homology." in b:
        continue
    d = json.load(open(f))
    X = RingRecord(d, f)
    if not X.complete:
        continue
    nb = sum(X.dimvec(k) for k in X.orders)
    if nb > MAXB:
        stats[X.R.name]["records skipped (basis > %d)" % MAXB] += 1
        continue
    is_closed = closed.get(X.space, False)
    pos = [(k, i) for k in sorted(X.orders) if k > 0 for i in range(X.dimvec(k))]
    for ia, (a, i) in enumerate(pos):
        for (bdeg, j) in pos[ia:]:
            n = a + bdeg
            if n > X.top or X.dimvec(n) == 0:
                continue
            for t in range(X.dimvec(n)):
                if X.R.name == "Z" and X.orders[n][t] == 1:
                    continue
                old_ab = X.table.get((a, i, bdeg, j))
                old_ba = X.table.get((bdeg, j, a, i))
                base_ab = list(old_ab) if old_ab else [0] * X.dimvec(n)
                base_ab[t] += 1
                base_ab = X.R.reduce(base_ab, X.orders[n])
                s = -1 if (a * bdeg) % 2 else 1
                base_ba = X.R.reduce([s * z for z in base_ab], X.orders[n])
                if old_ab is not None and base_ab == X.R.reduce(old_ab, X.orders[n]):
                    continue  # forgery is a no-op (e.g. order-1 target)
                X.table[(a, i, bdeg, j)] = base_ab
                X.table[(bdeg, j, a, i)] = base_ba
                caught = []
                if (a, i) == (bdeg, j) and (a % 2) and X.R.reduce([2 * z for z in X.table[(a, i, a, i)]], X.orders[n]) != X.zero(n):
                    caught.append("graded_commutativity")
                if local_assoc_fails(X, {(a, i), (bdeg, j)}):
                    caught.append("associativity")
                if is_closed and n == X.dim:
                    pd = check_poincare(X)
                    if pd:
                        caught.append("poincare_duality_pairing")
                if X.R.name == "Z":
                    bad = False
                    for (dd, ii) in ((a, i), (bdeg, j)):
                        m = X.orders[dd][ii]
                        if m and any(X.R.reduce([m * z for z in base_ab], X.orders[n])):
                            bad = True
                    if bad:
                        caught.append("torsion_annihilation")
                # restore
                if old_ab is None:
                    X.table.pop((a, i, bdeg, j), None)
                else:
                    X.table[(a, i, bdeg, j)] = old_ab
                if old_ba is None:
                    X.table.pop((bdeg, j, a, i), None)
                else:
                    X.table[(bdeg, j, a, i)] = old_ba
                stats[X.R.name]["forgeries"] += 1
                if caught:
                    stats[X.R.name]["caught"] += 1
                    for g in caught:
                        by_guard[X.R.name][g] += 1
                    if len(caught) == 1:
                        by_guard[X.R.name]["only " + caught[0]] += 1
                else:
                    stats[X.R.name]["unguarded"] += 1
                    per_space_unguarded[(X.space, X.R.name)] += 1
                    if len(unguarded_examples[X.R.name]) < 6:
                        unguarded_examples[X.R.name].append(
                            (X.space, (a, X.labels[a][i]), (bdeg, X.labels[bdeg][j]), X.labels[n][t]))
print(f"{time.time() - t0:.0f}s", file=sys.stderr)
for R in ["Z", "Q", "F_2", "F_3", "F_5", "F_7", "F_11"]:
    print(R, dict(stats[R]), dict(by_guard[R]))
print()
for R, ex in unguarded_examples.items():
    print(R, "unguarded e.g.", ex[:4])
print()
tot = Counter()
for (s, R), v in per_space_unguarded.items():
    tot[s] += v
print("spaces with most unguarded forgeries:", tot.most_common(12))
print("spaces with any unguarded forgery:", len(tot))
