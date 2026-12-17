#!/usr/bin/env python3
"""Ring, homology-record and ring-internal consistency checks for the corpus.

Ported from docs/research/homology-db-checks/ringcheck.py to run on the projected
corpus JSON without numpy. Not a CLI; record_checks.py orchestrates it.
"""
from __future__ import annotations

import itertools
import re
from collections import defaultdict
from fractions import Fraction

BIG = 2_147_483_647


class Ring:
    """Coefficient arithmetic: 'Z' with per-basis orders, 'Q', or F_p."""

    def __init__(self, name: str):
        self.name = name
        if name == "Z":
            self.p = None
        elif name == "Q":
            self.p = 0
        else:
            self.p = int(name.split("_")[1])

    def parse(self, value):
        if self.name == "Q":
            return Fraction(str(value).replace("//", "/"))
        number = int(value)
        return number % self.p if self.p else number

    def reduce(self, vec, orders):
        if self.name == "Z":
            return tuple(v % o if o else v for v, o in zip(vec, orders))
        return tuple(vec) if self.name == "Q" else tuple(v % self.p for v in vec)

    def rank_prime(self):
        return BIG if self.name == "Q" else self.p

    def to_mod(self, value, q):
        if isinstance(value, Fraction):
            return (value.numerator % q) * pow(value.denominator % q, -1, q) % q
        return int(value) % q


def rank_mod(rows, q):
    """Rank of an integer matrix modulo a prime q."""
    if not rows or not rows[0]:
        return 0
    m = [[int(x) % q for x in row] for row in rows]
    nrows, ncols = len(m), len(m[0])
    rank = 0
    for col in range(ncols):
        pivot = next((i for i in range(rank, nrows) if m[i][col]), None)
        if pivot is None:
            continue
        m[rank], m[pivot] = m[pivot], m[rank]
        inv = pow(m[rank][col], -1, q)
        m[rank] = [(x * inv) % q for x in m[rank]]
        for i in range(rank + 1, nrows):
            factor = m[i][col]
            if factor:
                m[i] = [(a - factor * b) % q for a, b in zip(m[i], m[rank])]
        rank += 1
        if rank == nrows:
            break
    return rank


def det_int(mat):
    """Exact integer determinant (Bareiss)."""
    n = len(mat)
    if n == 0:
        return 1
    a = [list(map(int, row)) for row in mat]
    sign, prev = 1, 1
    for k in range(n - 1):
        if a[k][k] == 0:
            for i in range(k + 1, n):
                if a[i][k]:
                    a[k], a[i] = a[i], a[k]
                    sign = -sign
                    break
            else:
                return 0
        for i in range(k + 1, n):
            for j in range(k + 1, n):
                a[i][j] = (a[i][j] * a[k][k] - a[i][k] * a[k][j]) // prev
        prev = a[k][k]
    return sign * a[n - 1][n - 1]


def signature(mat):
    """Signature of a symmetric rational matrix, exactly."""
    a = [[Fraction(x) for x in row] for row in mat]
    n = len(a)
    pos = neg = 0
    idx = list(range(n))
    while idx:
        pivot = next((i for i in idx if a[i][i] != 0), None)
        if pivot is None:
            pair = next(((i, j) for i in idx for j in idx if i < j and a[i][j] != 0), None)
            if pair is None:
                break
            i, j = pair
            for k in range(n):
                a[i][k] += a[j][k]
            for k in range(n):
                a[k][i] += a[k][j]
            continue
        d = a[pivot][pivot]
        pos += d > 0
        neg += d < 0
        rest = [i for i in idx if i != pivot]
        for i in rest:
            f = a[i][pivot] / d
            for j in rest:
                a[i][j] -= f * a[pivot][j]
        idx = rest
    return pos, neg


class RingRecord:
    def __init__(self, space, coefficient, dimension, complete, cohomology, products,
                 generators=None, relations=None):
        self.space = space
        self.R = Ring(coefficient)
        self.dim = dimension
        self.complete = complete
        self.orders = {}
        self.labels = {}
        for entry in cohomology:
            degree = entry["degree"]
            labels = entry.get("classes") or []
            self.labels[degree] = labels
            if self.R.name == "Z":
                orders = [int(x) for x in (entry.get("torsion") or [])] + [0] * (entry.get("rank") or 0)
                if len(orders) != len(labels):
                    raise ValueError(f"{space} {coefficient} degree {degree}: {len(orders)} orders for {len(labels)} labels")
            else:
                orders = [0] * len(labels)
            self.orders[degree] = orders
        self.top = max((k for k, v in self.orders.items() if v), default=0)
        self.table = {}
        for a_degree, a_index, b_degree, b_index, coefficients in products:
            self.table[(a_degree, a_index - 1, b_degree, b_index - 1)] = tuple(self.R.parse(x) for x in coefficients)
        self.gens = generators
        self.rels = relations

    def dimvec(self, k):
        return len(self.orders.get(k, []))

    def zero(self, k):
        return tuple(0 for _ in range(self.dimvec(k)))

    def mul_basis(self, a, i, b, j):
        k = a + b
        if self.dimvec(k) == 0:
            return ()
        return self.table.get((a, i, b, j), self.zero(k))

    def mul(self, a, u, b, v):
        k = a + b
        n = self.dimvec(k)
        if n == 0:
            return ()
        acc = [0] * n
        for i, x in enumerate(u):
            if not x:
                continue
            for j, y in enumerate(v):
                if not y:
                    continue
                w = self.mul_basis(a, i, b, j)
                for t, z in enumerate(w):
                    if z:
                        acc[t] += x * y * z
        return self.R.reduce(acc, self.orders[k])

    def unit_vec(self, k, i):
        return tuple(1 if t == i else 0 for t in range(self.dimvec(k)))

    def basis(self):
        for k in sorted(self.orders):
            for i in range(self.dimvec(k)):
                yield k, i


def check_associativity(X, limit=None):
    fails, n = [], 0
    B = [b for b in X.basis() if b[0] > 0]
    for (a, i), (b, j), (c, k) in itertools.product(B, B, B):
        if a + b + c > X.top or X.dimvec(a + b + c) == 0:
            continue
        n += 1
        left = X.mul(a + b, X.mul_basis(a, i, b, j), c, X.unit_vec(c, k)) if X.dimvec(a + b) else X.zero(a + b + c)
        right = X.mul(a, X.unit_vec(a, i), b + c, X.mul_basis(b, j, c, k)) if X.dimvec(b + c) else X.zero(a + b + c)
        if X.R.reduce(left, X.orders[a + b + c]) != X.R.reduce(right, X.orders[a + b + c]):
            fails.append(((a, i), (b, j), (c, k), left, right))
            if limit and len(fails) >= limit:
                break
    return n, fails


def check_torsion_annihilation(X):
    """Z only: if e has order m, then m*(e*f) = 0 and m*(f*e) = 0."""
    if X.R.name != "Z":
        return 0, []
    fails, n = [], 0
    for (a, i) in X.basis():
        m = X.orders[a][i]
        if not m:
            continue
        for (b, j) in X.basis():
            if a + b > X.top or X.dimvec(a + b) == 0:
                continue
            for w in (X.mul_basis(a, i, b, j), X.mul_basis(b, j, a, i)):
                n += 1
                reduced = X.R.reduce([m * z for z in w], X.orders[a + b])
                if any(reduced):
                    fails.append(((a, i), (b, j), w))
    return n, fails


def check_graded_commutativity(X):
    fails, n = [], 0
    for (a, i), (b, j) in itertools.product(list(X.basis()), repeat=2):
        if a + b > X.top or X.dimvec(a + b) == 0:
            continue
        n += 1
        sign = -1 if (a * b) % 2 else 1
        ab = X.mul_basis(a, i, b, j)
        ba = X.R.reduce([sign * z for z in X.mul_basis(b, j, a, i)], X.orders[a + b])
        if X.R.reduce(ab, X.orders[a + b]) != ba:
            fails.append(((a, i), (b, j)))
    return n, fails


def top_pairing(X, k, free_only=False):
    """Matrix of H^k x H^(D-k) -> H^D when H^D is one-dimensional."""
    D = X.dim
    if X.dimvec(D) != 1:
        return None
    rows_idx = [i for i in range(X.dimvec(k)) if not (free_only and X.orders[k][i])]
    cols_idx = [j for j in range(X.dimvec(D - k)) if not (free_only and X.orders[D - k][j])]
    return [[X.mul_basis(k, i, D - k, j)[0] for j in cols_idx] for i in rows_idx]


def check_poincare(X):
    """Closed manifold, H^D one-dimensional: every pairing H^k x H^(D-k) -> H^D is perfect."""
    D = X.dim
    if X.dimvec(D) != 1:
        return None
    if X.R.name == "Z" and X.orders[D][0] != 0:
        return None
    out = []
    for k in range(0, D + 1):
        M = top_pairing(X, k, free_only=(X.R.name == "Z"))
        r = len(M)
        c = len(M[0]) if M else len([j for j in range(X.dimvec(D - k)) if not (X.R.name == "Z" and X.orders[D - k][j])])
        if r != c:
            out.append((k, "not square", r, c))
            continue
        if r == 0:
            continue
        if X.R.name == "Z":
            dt = det_int(M)
            if abs(dt) != 1:
                out.append((k, "det", dt))
        else:
            q = X.R.rank_prime()
            rk = rank_mod([[X.R.to_mod(x, q) for x in row] for row in M], q)
            if rk != r:
                out.append((k, "rank", rk, r))
    return out


def parse_poly(text):
    """'2*x1^2*x2 - x3' -> [(coef, [(label, exponent), ...]), ...]."""
    text = text.replace(" ", "").replace("//", "/")
    out = []
    for term in re.findall(r"[+-]?[^+-]+", text):
        sign = -1 if term.startswith("-") else 1
        term = term.lstrip("+-")
        coef, mono = Fraction(1), []
        for factor in term.split("*"):
            if re.fullmatch(r"[0-9]+(/[0-9]+)?", factor):
                coef *= Fraction(factor)
            elif "^" in factor:
                label, exponent = factor.split("^")
                mono.append((label, int(exponent)))
            else:
                mono.append((factor, 1))
        out.append((sign * coef, mono))
    return out


def eval_poly(X, poly, gen_pos):
    """Evaluate a polynomial in the generators through the multiplication table."""
    total, deg = None, None
    for coef, mono in poly:
        cur_deg, cur = 0, X.unit_vec(0, 0)
        for label, exponent in mono:
            gd, gi = gen_pos[label]
            for _ in range(exponent):
                if X.dimvec(cur_deg + gd) == 0:
                    cur_deg += gd
                    cur = ()
                    break
                cur = X.mul(cur_deg, cur, gd, X.unit_vec(gd, gi))
                cur_deg += gd
        if deg is None:
            deg = cur_deg
            total = [0] * X.dimvec(deg)
        if deg != cur_deg:
            return deg, "inhomogeneous"
        if X.R.name == "Q":
            c = coef
        else:
            if coef.denominator != 1:
                return deg, "fraction"
            c = int(coef)
        for t, z in enumerate(cur):
            total[t] += c * z
    if deg is None or X.dimvec(deg) == 0:
        return deg, ()
    return deg, X.R.reduce(total, X.orders[deg])


def check_relations(X):
    if X.rels is None:
        return None
    gen_pos = {}
    for g in X.gens:
        k = g["degree"]
        gen_pos[g["label"]] = (k, X.labels[k].index(g["label"]))
    fails = []
    for relation in X.rels:
        deg, val = eval_poly(X, parse_poly(relation), gen_pos)
        if isinstance(val, str) or any(val):
            fails.append((relation, val))
    return len(X.rels), fails


def gc_monomials(gens_deg, d, char):
    """Exponent vectors of degree d in the free graded-commutative algebra."""
    n = len(gens_deg)
    out = []

    def rec(i, rem, cur):
        if i == n:
            if rem == 0:
                out.append(tuple(cur))
            return
        g = gens_deg[i]
        maxe = rem // g
        if g % 2 and char != 2:
            maxe = min(maxe, 1)
        for e in range(maxe + 1):
            cur.append(e)
            rec(i + 1, rem - e * g, cur)
            cur.pop()

    rec(0, d, [])
    return out


def gc_mul(m1, m2, gens_deg, char):
    sign = 1
    if char != 2:
        odd1 = [i for i, e in enumerate(m1) if e and gens_deg[i] % 2]
        odd2 = [i for i, e in enumerate(m2) if e and gens_deg[i] % 2]
        for j in odd2:
            if j in odd1:
                return 0, None
            if sum(1 for i in odd1 if i > j) % 2:
                sign = -sign
    return sign, tuple(a + b for a, b in zip(m1, m2))


def check_hilbert(X):
    """Dimension of the free graded-commutative algebra modulo relations equals stored dims."""
    if X.rels is None or X.R.name == "Z":
        return None
    char = X.R.p if X.R.p else 0
    q = X.R.rank_prime()
    gdeg = [g["degree"] for g in X.gens]
    labels = [g["label"] for g in X.gens]
    pos = {label: i for i, label in enumerate(labels)}
    rels = []
    for relation in X.rels:
        poly, rdeg = {}, None
        for coef, mono in parse_poly(relation):
            e = [0] * len(gdeg)
            sign = 1
            seq = []
            for label, k in mono:
                seq += [pos[label]] * k
            seq2 = list(seq)
            for a in range(len(seq2)):
                for b in range(len(seq2) - 1 - a):
                    if seq2[b] > seq2[b + 1]:
                        if char != 2 and gdeg[seq2[b]] % 2 and gdeg[seq2[b + 1]] % 2:
                            sign = -sign
                        seq2[b], seq2[b + 1] = seq2[b + 1], seq2[b]
            for i in seq2:
                e[i] += 1
            zero = char != 2 and any(e[i] > 1 and gdeg[i] % 2 for i in range(len(e)))
            rdeg = sum(ei * g for ei, g in zip(e, gdeg))
            if zero:
                continue
            key = tuple(e)
            c = X.R.to_mod(sign * coef, q) if X.R.name == "Q" else (sign * int(coef)) % q
            poly[key] = (poly.get(key, 0) + c) % q
        rels.append((rdeg, poly))
    maxg = max(gdeg) if gdeg else 0
    mism = []
    for d in range(0, X.top + maxg + 1):
        mons = gc_monomials(gdeg, d, char)
        idx = {m: i for i, m in enumerate(mons)}
        rows = []
        for rdeg, poly in rels:
            if rdeg is None or rdeg > d:
                continue
            for m in gc_monomials(gdeg, d - rdeg, char):
                row = [0] * len(mons)
                nz = False
                for key, c in poly.items():
                    s, prod = gc_mul(m, key, gdeg, char)
                    if s == 0:
                        continue
                    row[idx[prod]] = (row[idx[prod]] + s * c) % q
                    nz = True
                if nz:
                    rows.append(row)
        rk = rank_mod(rows, q) if rows and mons else 0
        qdim = len(mons) - rk
        want = X.dimvec(d) if d <= X.top else 0
        if qdim != want:
            mism.append((d, qdim, want))
    return mism


def mu_ranks(X):
    q = X.R.rank_prime()
    out = {}
    for a in range(1, X.top + 1):
        for b in range(a, X.top + 1 - a):
            if not (X.dimvec(a) and X.dimvec(b) and X.dimvec(a + b)):
                continue
            rows = [[X.R.to_mod(z, q) for z in X.mul_basis(a, i, b, j)]
                    for i in range(X.dimvec(a)) for j in range(X.dimvec(b))]
            out[(a, b)] = rank_mod(rows, q)
    return out


def betti(X):
    return [X.dimvec(k) for k in range(X.dim + 1)]


def tensor_mu_ranks(X, Y):
    q = X.R.rank_prime()
    top = X.top + Y.top
    basis = defaultdict(list)
    for (a, i) in X.basis():
        for (b, j) in Y.basis():
            basis[a + b].append(((a, i), (b, j)))
    pos = {n: {e: t for t, e in enumerate(v)} for n, v in basis.items()}

    def mul(e1, e2):
        (a1, i1), (b1, j1) = e1
        (a2, i2), (b2, j2) = e2
        n = a1 + b1 + a2 + b2
        vec = [0] * len(basis[n])
        if not vec:
            return vec
        s = -1 if (b1 * a2) % 2 else 1
        xa = X.mul_basis(a1, i1, a2, i2) if X.dimvec(a1 + a2) else ()
        yb = Y.mul_basis(b1, j1, b2, j2) if Y.dimvec(b1 + b2) else ()
        for t, x in enumerate(xa):
            if not x:
                continue
            for u, y in enumerate(yb):
                if not y:
                    continue
                vec[pos[n][((a1 + a2, t), (b1 + b2, u))]] += s * x * y
        return vec

    out = {}
    for a in range(1, top + 1):
        for b in range(a, top + 1 - a):
            if not (basis.get(a) and basis.get(b) and basis.get(a + b)):
                continue
            rows = [[X.R.to_mod(z, q) for z in mul(e1, e2)] for e1 in basis[a] for e2 in basis[b]]
            out[(a, b)] = rank_mod(rows, q)
    return out
