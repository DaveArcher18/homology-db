"""Linking-form check on lens spaces at p = 5.

<x . beta x, [L]> in F_p^x, modulo (+-squares), is a homotopy invariant of L. For
L(n, q) with 5 | n it must lie in the class of (n/5) * q (the 5-primary linking
form is (n/5)^2 q / n = (n/5) q / 5 up to sign and squares). At p = 5, -1 is a
square, so the orientation sign does not matter. The top class here is
represented on a single facet with coefficient 1, so <x3, [L]> = +-1.

    python3 -I lens_check.py <records-dir>
"""
import glob
import json
import os
import sys

R = sys.argv[1]
p = 5
squares = {pow(a, 2, p) for a in range(1, p)}
ok = True
for f in sorted(x for x in glob.glob(os.path.join(R, "L_*.F5.json")) if ".homology." not in x):
    d = json.load(open(f))
    m = __import__("re").fullmatch(r"L\((\d+),(\d+)\)", d["space"])
    if not m or int(m.group(1)) % p:
        continue
    n, q = int(m.group(1)), int(m.group(2))
    s = json.load(open(f.replace(".json", ".steenrod.json")))
    coh = {c["degree"]: c for c in d["cohomology"]}
    rep3 = coh[3]["cocycle_representatives"][0]
    assert len(rep3) == 1 and rep3[0]["coefficient"] == "1", "top class not on one facet"
    c = int(next(x for x in d["structure_constants"]
                 if x["a"]["degree"] == 1 and x["b"]["degree"] == 2)["coefficients"][0])
    b = int(next(o for o in s["operations"] if o["op"] == "beta" and o["a"]["degree"] == 1)["coefficients"][0])
    val = b * c % p
    expect = (n // p) * q % p
    agree = (val in squares) == (expect in squares)
    ok &= agree
    print(f"{d['space']}: beta x1 = {b} x2, x1 x2 = {c} x3, <x1 beta x1,[L]> = +-{val}; "
          f"expected class of {expect}: {'square' if expect in squares else 'non-square'} -> {'pass' if agree else 'FAIL'}")
print("all pass" if ok else "FAILURES")
