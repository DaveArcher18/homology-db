"""Exercise the importer's unit of work, not just its happy path.

Two behaviours need pinning here:

1. a space that fails partway through leaves nothing behind, while the spaces
   loaded before it survive;
2. the corpus hash is a property of the files, not of the order they are read.

The loader is imported from `scripts/` rather than duplicated, so these tests
fail if the savepoint or the hash recipe drifts.
"""

from __future__ import annotations

import sqlite3
import sys
import tempfile
import unittest
from collections import defaultdict
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parent.parent / "scripts"
sys.path.insert(0, str(SCRIPTS))

from import_corpus import SCHEMA, corpus_sha256, load_document, torsion_order  # noqa: E402


def document(space_id: str) -> dict:
    """A small but complete space: one theory, groups, classes, one citation."""
    return {
        "id": space_id,
        "name": space_id.upper(),
        "kind": "finite",
        "citations": [{"id": f"citation:{space_id}", "title": "a source"}],
        "theories": {
            "HF_2": {
                "computation": {
                    "engine": "test",
                    "algorithm_id": "test/1",
                    "model_source": None,
                    "citation": None,
                    "date": None,
                    "version": None,
                },
                "ring": {"presentation": None, "products": []},
                "homology": {
                    "degrees": [{"degree": 0, "rank": 1}, {"degree": 1, "rank": 1}]
                },
                "cohomology": {
                    "degrees": [
                        {"degree": 0, "classes": ["1"]},
                        {"degree": 1, "classes": ["x1"]},
                    ]
                },
            }
        },
    }


class SavepointTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.database_path = Path(self.temporary_directory.name) / "v0.2.sqlite3"
        self.connection = sqlite3.connect(self.database_path)
        self.addCleanup(self.connection.close)
        self.connection.executescript(SCHEMA.read_text(encoding="utf-8"))
        self.connection.execute("PRAGMA foreign_keys = ON")
        self.connection.execute(
            "INSERT INTO theories VALUES ('HF_2', 'mod 2', 'ordinary', '{\"p\": 2}')"
        )
        self.connection.commit()
        self.stats: defaultdict[str, int] = defaultdict(int)
        self.failures: list[str] = []

    def count(self, table: str) -> int:
        return self.connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]

    def test_failed_space_leaves_no_rows_behind(self) -> None:
        """The second space fails after writing a citation, a space and a group."""
        broken = document("broken")
        # A repeated degree violates the `groups` primary key, after the space
        # row, the citation and the first group have already been written.
        broken["theories"]["HF_2"]["homology"]["degrees"].append(
            {"degree": 1, "rank": 2}
        )

        load_document(self.connection, document("kept"), self.stats, self.failures)
        load_document(self.connection, broken, self.stats, self.failures)

        self.assertEqual(len(self.failures), 1)
        self.assertTrue(self.failures[0].startswith("broken: "))
        self.assertEqual(
            self.connection.execute("SELECT id FROM spaces").fetchall(), [("kept",)]
        )
        self.assertEqual(self.count("group_torsion"), 0)
        self.assertEqual(self.count("citations"), 1)  # only the kept space's
        self.assertEqual(self.count("space_citations"), 1)
        self.assertEqual(self.stats["spaces"], 1)

    def test_counters_roll_back_with_the_rows(self) -> None:
        """A rejected space is not reported as loaded: counters move with rows."""
        broken = document("broken")
        broken["theories"]["HF_2"]["homology"]["degrees"].append(
            {"degree": 1, "rank": 2}
        )
        before = dict(self.stats)
        load_document(self.connection, broken, self.stats, self.failures)
        self.assertEqual(dict(self.stats), before)
        self.assertEqual(len(self.failures), 1)

    def test_malformed_torsion_is_reported_and_rolled_back(self) -> None:
        """An exponent is invalid input, not digits to concatenate into 22."""
        broken = document("broken")
        broken["theories"]["HF_2"]["homology"]["degrees"][0]["torsion"] = ["2^2"]
        load_document(self.connection, broken, self.stats, self.failures)
        self.assertEqual(len(self.failures), 1)
        self.assertTrue(self.failures[0].startswith("broken: "))
        self.assertIn("torsion order", self.failures[0])
        self.assertEqual(self.count("spaces"), 0)
        self.assertEqual(self.count("groups"), 0)
        self.assertEqual(self.count("group_torsion"), 0)
        self.assertEqual(dict(self.stats), {})


class TorsionOrderTests(unittest.TestCase):
    def test_accepts_decimal_orders(self) -> None:
        for value, expected in (("2", 2), ("16", 16), (4, 4)):
            with self.subTest(value=value):
                self.assertEqual(torsion_order(value), expected)

    def test_rejects_non_decimal_notation_and_non_orders(self) -> None:
        for value in (
            "2^2",
            "2x2",
            "2,2",
            " 2",
            "2 ",
            "",
            "0",
            "1",
            "-2",
            0,
            1,
            -2,
            2.0,
            None,
            True,
        ):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    torsion_order(value)


class CorpusHashTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temporary_directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.temporary_directory.cleanup)
        self.corpus = Path(self.temporary_directory.name)
        (self.corpus / "spaces").mkdir()
        (self.corpus / "manifest.json").write_text('{"spaces": 2}\n', encoding="utf-8")
        (self.corpus / "spaces" / "alpha.json").write_text('{"id": "alpha"}', encoding="utf-8")
        (self.corpus / "spaces" / "beta.json").write_text('{"id": "beta"}', encoding="utf-8")

    def test_hash_is_stable_and_reproducible(self) -> None:
        first = corpus_sha256(self.corpus)
        self.assertEqual(len(first), 64)
        self.assertEqual(first, corpus_sha256(self.corpus))

    def test_hash_ignores_directory_order(self) -> None:
        """Files are hashed in name order, not in the order the OS lists them."""
        rewrite = corpus_sha256(self.corpus)
        (self.corpus / "spaces" / "alpha.json").unlink()
        (self.corpus / "spaces" / "alpha.json").write_text(
            '{"id": "alpha"}', encoding="utf-8"
        )
        self.assertEqual(rewrite, corpus_sha256(self.corpus))

    def test_hash_notices_a_changed_space(self) -> None:
        before = corpus_sha256(self.corpus)
        (self.corpus / "spaces" / "beta.json").write_text('{"id": "BETA"}', encoding="utf-8")
        self.assertNotEqual(before, corpus_sha256(self.corpus))

    def test_hash_notices_a_changed_manifest(self) -> None:
        before = corpus_sha256(self.corpus)
        (self.corpus / "manifest.json").write_text('{"spaces": 3}\n', encoding="utf-8")
        self.assertNotEqual(before, corpus_sha256(self.corpus))


if __name__ == "__main__":
    unittest.main()
