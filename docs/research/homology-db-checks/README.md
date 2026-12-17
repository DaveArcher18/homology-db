# Record-level checks for cohomology-tables / homology-db

Implemented as the import/CI gate in `scripts/ring_checks.py` and
`scripts/record_checks.py`; see `docs/architecture/record-checks.md` for the
authoritative list, scope and limits. The research commands below remain as
originally written.

Pure Python 3 plus numpy. Reads only the JSON records: no facets, OSCAR, FpKernel or Teocalli.

    R=path/to/cohomology-tables/records          # main at 4b3f807
    H=path/to/homotopy-v1.1/records              # branch homotopy-v1.1 at 5c0da40

    python3 -I run.py $R                  # 18 consistency checks, about 35 s
    python3 -I lens_check.py $R           # linking form of L(5,1), L(5,2), L(10,1), L(10,3) at p = 5
    python3 -I homotopy_checks.py $H $R   # mod-C Hurewicz and 4-manifold rational ranks
    python3 -I forge.py $R 24             # forgery analysis of cup products, records with <= 24 classes

`ringcheck.py` holds the shared record reader and the ring checks. Rational ranks
and the Q Hilbert function are computed mod 2^31 - 1.
