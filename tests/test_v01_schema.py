"""Exercise `schema/v0.1.sql` against a worked example.

The fixture is `RP^4` over `F_2`: one class in each degree `0..4`, so every
operation is a scalar and the expected values can be written down by hand.

    Sq^1 x1 = 0        (2 x2, and 2 = 0)
    Sq^1 x2 = x3       (3 x3)
    Sq^2 x2 = x4       (x2^2)
    Sq^2 x1 = x2       (x1^2)

The test also pins the two things the schema can and cannot refuse, because the
difference is the whole argument for the row-per-image shape.
"""

from __future__ import annotations

import json
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

SCHEMA = Path(__file__).resolve().parent.parent / "schema" / "v0.1.sql"


class V01SchemaTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.database_path = Path(self.temporary_directory.name) / "v0.1.sqlite3"
        with closing(sqlite3.connect(self.database_path)) as connection:
            connection.executescript(SCHEMA.read_text(encoding="utf-8"))
            connection.commit()
        self.connection = sqlite3.connect(self.database_path)
        self.addCleanup(self.connection.close)
        self.connection.execute("PRAGMA foreign_keys = ON")
        self._load_rp4()

    # ------------------------------------------------------------ fixture

    def _load_rp4(self) -> None:
        self.connection.executescript(
            """
            INSERT INTO theories VALUES ('HF_2', 'mod 2', 'ordinary', '{"p": 2}');
            INSERT INTO spaces VALUES ('rp4', 'RP^4', 'finite');

            INSERT INTO groups VALUES
              ('rp4','HF_2','cohomology',0,1,0,''),
              ('rp4','HF_2','cohomology',1,1,0,''),
              ('rp4','HF_2','cohomology',2,1,0,''),
              ('rp4','HF_2','cohomology',3,1,0,''),
              ('rp4','HF_2','cohomology',4,1,0,'');

            INSERT INTO rings VALUES ('rp4','HF_2','{"unit":"1"}',1,'zero',
                                      'human_reviewed');

            INSERT INTO coverage VALUES
              ('rp4','HF_2','cohomology','groups','vanishes_above',4,5,NULL,NULL),
              ('rp4','HF_2','cohomology','ring','vanishes_above',4,5,NULL,NULL),
              ('rp4','HF_2','cohomology','steenrod_module','vanishes_above',4,5,NULL,NULL);

            INSERT INTO computations VALUES ('c:rp4:HF_2', 'rp4', 'cup-i', 'fpkernel',
                                             '1.0.0', NULL, NULL);

            INSERT INTO cohomology_generators VALUES
              ('rp4','HF_2',0,1,'1'),
              ('rp4','HF_2',1,1,'x1'),
              ('rp4','HF_2',2,1,'x2'),
              ('rp4','HF_2',3,1,'x3'),
              ('rp4','HF_2',4,1,'x4');

            INSERT INTO steenrod_modules VALUES
              ('rp4','HF_2','c:rp4:HF_2','steenrod-slots/1','aa','human_reviewed');

            INSERT INTO steenrod_actions VALUES
              ('rp4','HF_2','Sq',1,1,1,2,'[]'),
              ('rp4','HF_2','Sq',1,2,1,3,'[[1,1]]'),
              ('rp4','HF_2','Sq',2,1,1,2,'[[1,1]]'),
              ('rp4','HF_2','Sq',2,2,1,4,'[[1,1]]');
            """
        )
        self.connection.commit()

    # ------------------------------------------------------------ queries

    def test_named_query_finds_sq2_on_degree_two(self) -> None:
        rows = self.connection.execute(
            """
            SELECT DISTINCT m.space_id
              FROM steenrod_actions AS a
              JOIN steenrod_modules AS m USING (space_id, theory_id)
             WHERE a.op = 'Sq' AND a.power = 2 AND a.source_degree = 2
               AND a.terms <> '[]'
            """
        ).fetchall()
        self.assertEqual(rows, [("rp4",)])

    def test_target_degree_is_a_column_not_a_parse(self) -> None:
        """'Which operations land in degree 4?' is a filter on a column."""
        rows = self.connection.execute(
            "SELECT op, power FROM steenrod_actions WHERE target_degree = 4"
        ).fetchall()
        self.assertEqual(rows, [("Sq", 2)])

    def test_zero_image_is_a_row_not_an_absence(self) -> None:
        """Sq^1 x1 = 0 was computed, so the row exists with an empty vector."""
        row = self.connection.execute(
            "SELECT target_degree, terms FROM steenrod_actions "
            "WHERE op = 'Sq' AND power = 1 AND source_degree = 1"
        ).fetchone()
        self.assertEqual(row, (2, "[]"))

    def test_no_dangling_coordinates(self) -> None:
        rows = self.connection.execute(
            "SELECT * FROM steenrod_dangling_coordinates"
        ).fetchall()
        self.assertEqual(rows, [])

    # ------------------------------------------------------------ refusals

    def test_refuses_bad_source_position(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO steenrod_actions VALUES "
                "('rp4','HF_2','Sq',3,1,9,4,'[]')"
            )

    def test_refuses_malformed_terms(self) -> None:
        for bad in ("nope", "{}", "3"):
            with self.subTest(terms=bad), self.assertRaises(sqlite3.IntegrityError):
                self.connection.execute(
                    "INSERT INTO steenrod_actions VALUES "
                    "('rp4','HF_2','Sq',3,1,1,4,?)",
                    (bad,),
                )

    def test_refuses_power_on_beta(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO steenrod_actions VALUES "
                "('rp4','HF_2','beta',2,0,1,1,'[]')"
            )

    def test_refuses_target_not_above_source(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO steenrod_actions VALUES "
                "('rp4','HF_2','Sq',1,2,1,2,'[]')"
            )

    # ------------------------------------------------- the documented gap

    def test_dangling_target_is_accepted_then_caught_by_the_view(self) -> None:
        """The price of the row-per-image shape, pinned so it cannot drift.

        A position inside `terms` is not visible to a foreign key, so the write
        succeeds. `steenrod_dangling_coordinates` is the check that catches it.
        """
        self.connection.execute(
            "INSERT INTO steenrod_actions VALUES "
            "('rp4','HF_2','Sq',3,1,1,4,'[[7,1]]')"
        )
        rows = self.connection.execute(
            "SELECT space_id, target_degree, target_position "
            "FROM steenrod_dangling_coordinates"
        ).fetchall()
        self.assertEqual(rows, [("rp4", 4, 7)])

    # ------------------------------------------------------------ stubs

    def test_stub_module_needs_no_ring_and_no_basis(self) -> None:
        """Six corpus spaces are heavy: no ring record, no operations, one stub."""
        self.connection.execute("INSERT INTO spaces VALUES ('heavy','Heavy','finite')")
        self.connection.execute(
            "INSERT INTO coverage VALUES "
            "('heavy','HF_2','cohomology','steenrod_module','unknown',NULL,NULL,NULL,'too large')"
        )
        self.connection.execute(
            "INSERT INTO steenrod_modules VALUES "
            "('heavy','HF_2',NULL,'steenrod-slots/1',NULL,'imported_unreviewed')"
        )
        self.connection.commit()
        row = self.connection.execute(
            "SELECT generators_sha256 FROM steenrod_modules WHERE space_id = 'heavy'"
        ).fetchone()
        self.assertEqual(row, (None,))

    # ------------------------------------------------------------ basis

    def test_basis_cascades_from_the_ring(self) -> None:
        """A basis belongs to a ring record: drop the ring, the basis goes."""
        self.connection.execute("INSERT INTO spaces VALUES ('t2','T^2','finite')")
        self.connection.execute(
            "INSERT INTO rings VALUES ('t2','HF_2','{}',1,'zero','human_reviewed')"
        )
        self.connection.execute(
            "INSERT INTO cohomology_generators VALUES ('t2','HF_2',0,1,'1')"
        )
        self.connection.execute("DELETE FROM rings WHERE space_id = 't2'")
        left = self.connection.execute(
            "SELECT COUNT(*) FROM cohomology_generators WHERE space_id = 't2'"
        ).fetchone()[0]
        self.assertEqual(left, 0)

    def test_source_class_refuses_to_vanish(self) -> None:
        """A class an operation acts on is protected by a foreign key."""
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "DELETE FROM cohomology_generators "
                "WHERE space_id = 'rp4' AND degree = 2"
            )

    def test_target_only_class_can_vanish_and_the_view_catches_it(self) -> None:
        """A class only ever *hit* has no foreign key, so the view is the guard.

        This is the exact boundary of the row-per-image choice: sources are
        constrained, targets inside `terms` are detected.
        """
        self.connection.execute(
            "DELETE FROM cohomology_generators WHERE space_id = 'rp4' AND degree = 4"
        )
        rows = self.connection.execute(
            "SELECT target_degree, target_position "
            "FROM steenrod_dangling_coordinates"
        ).fetchall()
        self.assertEqual(rows, [(4, 1)])

    def test_basis_label_is_unique_within_a_degree(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO cohomology_generators VALUES ('rp4','HF_2',1,2,'x1')"
            )

    def test_ring_requires_complete_to_declare_zero(self) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(
                "INSERT INTO rings VALUES ('rp4','HF_2','{}',1,'unknown','human_reviewed')"
            )

    # ------------------------------------------------------------ meta

    def test_meta_holds_key_value_rows(self) -> None:
        """The store can name the corpus it holds: that is what meta is for."""
        self.connection.execute(
            "INSERT INTO meta VALUES ('corpus_sha256', 'abc')"
        )
        rows = self.connection.execute("SELECT key, value FROM meta").fetchall()
        self.assertEqual(rows, [("corpus_sha256", "abc")])

    def test_meta_refuses_a_null_value(self) -> None:
        """A present key always says something; absent means absent."""
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute("INSERT INTO meta VALUES ('spaces', NULL)")

    # ------------------------------------------------- ring products

    def _set_products(self, products: list) -> None:
        self.connection.execute(
            "UPDATE rings SET algebra = ? WHERE space_id = 'rp4' AND theory_id = 'HF_2'",
            (json.dumps({"products": products}),),
        )

    def test_ring_product_view_accepts_a_valid_product(self) -> None:
        """x1 * x1 = x2 names position 1 in degree 2, which exists."""
        self._set_products([[1, 1, 1, 1, ["1"]]])
        rows = self.connection.execute(
            "SELECT * FROM ring_dangling_products"
        ).fetchall()
        self.assertEqual(rows, [])

    def test_ring_product_view_skips_zero_coefficients(self) -> None:
        """A zero names no class, so it cannot dangle."""
        self._set_products([[1, 1, 1, 1, ["0", "0"]]])
        rows = self.connection.execute(
            "SELECT * FROM ring_dangling_products"
        ).fetchall()
        self.assertEqual(rows, [])

    def test_dangling_ring_product_is_reported_by_the_view(self) -> None:
        """Position 2 in degree 2 is not a class; no foreign key can see it."""
        self._set_products([[1, 1, 1, 1, ["1", "1"]]])
        rows = self.connection.execute(
            "SELECT space_id, theory_id, target_degree, target_position "
            "FROM ring_dangling_products"
        ).fetchall()
        self.assertEqual(rows, [("rp4", "HF_2", 2, 2)])


if __name__ == "__main__":
    unittest.main()
