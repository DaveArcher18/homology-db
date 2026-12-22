"""Projection loader validation, rollback, full-corpus counts and schema gates."""

from __future__ import annotations

import copy
import json
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from collections import defaultdict
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
sys.path.insert(0, str(SCRIPTS))

from import_corpus import load_document  # noqa: E402
from import_projection import load_projection, normalize_name  # noqa: E402
from record_checks import CHECK_NAMES, Report  # noqa: E402

SCHEMA = ROOT / "schema" / "v0.2.sql"
PROJECTION = ROOT / "schema" / "projection.sql"
PROJECTION_TABLES = (
    "families", "space_metadata", "space_aliases", "space_tags",
    "group_derivations", "steenrod_slots", "theorem_metadata",
    "theorem_applications", "homotopy_evidence", "trust_checks",
)


def passing_report(passed: int = 1) -> Report:
    report = Report()
    for name in CHECK_NAMES:
        report.tally[name]["pass"] = passed
    return report


def fixture_documents() -> list[dict]:
    computation = {"algorithm_id": "fixture/1", "engine": "Fixtures",
                   "model_source": None, "citation": None, "date": None,
                   "version": None}
    main = {
        "id": "fixture:1", "name": " Fixture   Space ", "slug": "fixture-1",
        "kind": "finite", "name_tex": "F", "summary": "A fixture space.",
        "family": "surface", "family_label": "Surfaces", "family_parameter": None,
        "topological_type": "fixture", "dimension": 2,
        "catalogue_source": "manual", "aliases": ["Fixture Alias", "F1"],
        "tags": ["tag-a", "tag-b"],
        "theories": {"HF_2": {
            "computation": computation,
            "ring": {"presentation": None, "products": [], "relations": [],
                     "algebra_generators": []},
            "homology": {"degrees": [
                {"degree": 0, "rank": 1, "torsion": []},
                {"degree": 1, "rank": 0, "torsion": []},
                {"degree": 2, "rank": 1, "torsion": []},
            ]},
            "cohomology": {"complete": True, "degrees": [
                {"degree": 0, "rank": 1, "torsion": [], "classes": ["1"],
                 "derivation": "uct"},
                {"degree": 1, "rank": 1, "torsion": [], "classes": ["x1"],
                 "derivation": "dual"},
                {"degree": 2, "rank": 1, "torsion": [], "classes": ["x2"],
                 "derivation": "dual"},
            ]},
        }},
        "steenrod": {"2": {
            "computation": {
                "algorithm_id": "fixture/1", "engine": "Fixtures",
                "model_source": None, "citation": None, "date": "2026-12-21",
                "version": "1.0", "git_commit": "deadbeef", "git_dirty": False,
                "tools": {"fixture": "1"},
            },
            "slots": [
                {"degree": 0, "image_degree": 1, "k": 1, "op": "Sq",
                 "status": "zero_by_degree", "reason": "instability"},
                {"degree": 1, "image_degree": 2, "k": 1, "op": "Sq",
                 "status": "computed"},
                {"degree": 2, "image_degree": 3, "k": 1, "op": "Sq",
                 "status": "computed"},
                {"degree": 0, "image_degree": 2, "k": 2, "op": "Sq",
                 "status": "zero_by_degree", "reason": "instability"},
            ],
            "operations": [["Sq", 1, 1, 1, 2, ["1"]], ["Sq", 1, 2, 1, 3, ["0"]]],
        }},
        "homotopy": {
            "schema": "homotopy-v1",
            "route": {"theorem_id": "hurewicz",
                      "supporting_theorem_ids": ["supporting"], "kind": "computed"},
            "provenance": {"generator": "fixture"},
            "source": {"kind": "fixture"},
        },
    }
    derived = {
        "id": "fixture:2", "name": "Derived CP", "slug": "fixture-2",
        "kind": "finite", "name_tex": "P", "summary": None,
        "family": "projective", "family_label": "Projective",
        "family_parameter": 2, "topological_type": "derived", "dimension": 2,
        "catalogue_source": "derived:projective", "aliases": [],
        "tags": ["derived"], "theories": {},
    }
    return [main, derived]


def fixture_manifest() -> dict:
    return {
        "families": [
            {"id": "surface", "label": "Surfaces", "count": 1},
            {"id": "projective", "label": "Projective", "count": 1},
        ],
        "theorems": [
            {"id": "hurewicz", "name": "Hurewicz",
             "statement": "Hurewicz statement", "checked_by_us": False,
             "scope": None, "corollary": None},
            {"id": "supporting", "name": "Supporting",
             "statement": "Support statement", "checked_by_us": False,
             "scope": None, "corollary": None},
            {"id": "projective-rule", "name": "Derived projective spaces",
             "statement": "Projective statement", "checked_by_us": True,
             "scope": "derived-projective", "corollary": None},
        ],
    }


def prepare_fixture_connection(connection: sqlite3.Connection) -> list[dict]:
    connection.executescript(SCHEMA.read_text(encoding="utf-8"))
    connection.executescript(PROJECTION.read_text(encoding="utf-8"))
    connection.execute("PRAGMA foreign_keys = ON")
    connection.execute(
        "INSERT INTO theories VALUES ('HF_2', 'mod 2', 'ordinary', '{\"p\": 2}')"
    )
    manifest = fixture_manifest()
    for theorem in manifest["theorems"]:
        connection.execute(
            "INSERT INTO theorems VALUES (?, ?, ?, ?, NULL, ?)",
            (theorem["id"], theorem["name"], theorem["statement"], None, None),
        )
    documents = fixture_documents()
    stats: dict[str, int] = defaultdict(int)
    failures: list[str] = []
    for document in documents:
        load_document(connection, document, stats, failures)
    assert not failures, failures
    connection.execute("INSERT INTO meta VALUES ('sentinel', 'keep')")
    connection.commit()
    return documents


class NormalizationTests(unittest.TestCase):
    def test_nfc_trim_collapse_ascii_space_and_lowercase(self) -> None:
        self.assertEqual(normalize_name("  Cafe\u0301\t  Space \n"), "café space")
        self.assertEqual(normalize_name("  A\u00a0 B  "), "a b")
        self.assertEqual(normalize_name("ALREADY"), "already")


class ProjectionFixtureTests(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.connection = sqlite3.connect(Path(self.temp.name) / "projection.sqlite3")
        self.addCleanup(self.connection.close)
        self.documents = prepare_fixture_connection(self.connection)
        self.manifest = fixture_manifest()
        self.stats: dict[str, int] = defaultdict(int)

    def projection_counts(self) -> dict[str, int]:
        return {
            table: self.connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
            for table in PROJECTION_TABLES
        }

    def assert_rejected(self, documents=None, manifest=None, report=None,
                        expected: str = "") -> list[str]:
        before = dict(self.stats)
        failures: list[str] = []
        result = load_projection(
            self.connection,
            self.documents if documents is None else documents,
            self.manifest if manifest is None else manifest,
            passing_report() if report is None else report,
            self.stats,
            failures,
        )
        self.assertIs(result, failures)
        self.assertTrue(failures, "expected projection failure")
        if expected:
            self.assertTrue(any(expected in line for line in failures), failures)
        self.assertEqual(dict(self.stats), before)
        self.assertEqual(self.projection_counts(), {table: 0 for table in PROJECTION_TABLES})
        meta = self.connection.execute(
            "SELECT value FROM meta WHERE key = 'projection_version'"
        ).fetchone()
        self.assertIsNone(meta)
        self.assertEqual(self.connection.execute("SELECT COUNT(*) FROM spaces").fetchone()[0], 2)
        self.assertEqual(
            self.connection.execute("SELECT value FROM meta WHERE key = 'sentinel'").fetchone(),
            ("keep",),
        )
        return failures

    def test_fixture_load_populates_every_table_and_keeps_meta(self) -> None:
        failures: list[str] = []
        load_projection(
            self.connection, self.documents, self.manifest,
            passing_report(2), self.stats, failures,
        )
        self.assertEqual(failures, [])
        counts = self.projection_counts()
        self.assertEqual(counts["families"], 2)
        self.assertEqual(counts["space_metadata"], 2)
        self.assertEqual(counts["space_aliases"], 2)
        self.assertEqual(counts["space_tags"], 3)
        self.assertEqual(counts["group_derivations"], 3)
        self.assertEqual(counts["steenrod_slots"], 4)
        self.assertEqual(counts["theorem_metadata"], 3)
        self.assertEqual(counts["theorem_applications"], 3)
        self.assertEqual(counts["homotopy_evidence"], 1)
        self.assertEqual(counts["trust_checks"], 23)
        metadata = self.connection.execute(
            "SELECT slug, normalized_name, family, family_label, dimension "
            "FROM space_metadata WHERE space_id = 'fixture:1'"
        ).fetchone()
        self.assertEqual(metadata, ("fixture-1", "fixture space", "surface", "Surfaces", 2))
        alias = self.connection.execute(
            "SELECT normalized_alias FROM space_aliases WHERE space_id='fixture:1' AND position=1"
        ).fetchone()
        self.assertEqual(alias, ("fixture alias",))
        apps = self.connection.execute(
            "SELECT relation, COUNT(*) FROM theorem_applications GROUP BY relation"
        ).fetchall()
        self.assertEqual(dict(apps), {"derived_rule": 1, "governing": 1, "supporting": 1})
        route = self.connection.execute(
            "SELECT route FROM homotopy_evidence WHERE space_id='fixture:1'"
        ).fetchone()[0]
        self.assertEqual(json.loads(route)["theorem_id"], "hurewicz")
        self.assertEqual(
            self.connection.execute(
                "SELECT value FROM meta WHERE key='projection_version'"
            ).fetchone(),
            ("mcp-projection/1",),
        )
        self.assertEqual(
            self.connection.execute(
                "SELECT value FROM meta WHERE key='sentinel'"
            ).fetchone(),
            ("keep",),
        )
        self.assertEqual(self.stats["trust_checks"], 23)

    def test_duplicate_slug_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["slug"] = documents[1]["slug"]
        self.assert_rejected(documents=documents, expected="duplicate slug")

    def test_unknown_family_and_label_and_count_are_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["family"] = "no-such-family"
        self.assert_rejected(documents=documents, expected="unknown family")
        documents = copy.deepcopy(self.documents)
        documents[0]["family_label"] = "Wrong Label"
        self.assert_rejected(documents=documents, expected="family_label")
        manifest = copy.deepcopy(self.manifest)
        manifest["families"][0]["count"] = 2
        self.assert_rejected(manifest=manifest, expected="manifest count 2")

    def test_invalid_dimension_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["dimension"] = -1
        self.assert_rejected(documents=documents, expected="dimension")

    def test_name_mismatch_and_missing_document_are_rejected(self) -> None:
        self.connection.execute("UPDATE spaces SET name = 'Other' WHERE id = 'fixture:1'")
        self.assert_rejected(expected="differs from spaces row")
        self.connection.execute(
            "UPDATE spaces SET name = ? WHERE id = 'fixture:1'", (self.documents[0]["name"],)
        )
        documents = copy.deepcopy(self.documents)
        documents.pop()
        self.assert_rejected(documents=documents, expected="missing document/row")

    def test_duplicate_normalized_alias_and_tag_are_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["aliases"].append("  fixture   ALIAS ")
        self.assert_rejected(documents=documents, expected="duplicate normalized alias")
        documents = copy.deepcopy(self.documents)
        documents[0]["tags"].append("tag-a")
        self.assert_rejected(documents=documents, expected="duplicate tag")

    def test_derivation_without_group_row_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["theories"]["HF_2"]["cohomology"]["degrees"].append(
            {"degree": 9, "rank": 0, "torsion": [], "classes": [],
             "derivation": "uct"}
        )
        self.assert_rejected(documents=documents, expected="no groups row")

    def test_slot_action_mismatch_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["steenrod"]["2"]["slots"][1]["status"] = "zero_by_degree"
        self.assert_rejected(documents=documents, expected="zero_by_degree slot has")

    def test_slot_without_module_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["steenrod"]["3"] = {"slots": []}
        self.assert_rejected(documents=documents, expected="no steenrod_modules row")

    def test_theorem_metadata_reference_is_rejected(self) -> None:
        manifest = copy.deepcopy(self.manifest)
        manifest["theorems"].append(
            {"id": "ghost", "name": "Ghost", "statement": "None",
             "checked_by_us": False, "scope": None, "corollary": None}
        )
        self.assert_rejected(manifest=manifest, expected="theorem_metadata ghost: no theorems row")

    def test_unknown_route_theorem_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["homotopy"]["route"]["theorem_id"] = "ghost"
        failures = self.assert_rejected(documents=documents)
        self.assertTrue(any("theorem_applications ghost/fixture:1/governing" in line
                            for line in failures), failures)

    def test_missing_projective_rule_theorem_is_rejected(self) -> None:
        self.connection.execute("DELETE FROM theorems WHERE id = 'projective-rule'")
        self.assert_rejected(expected="projective-rule theorem")

    def test_malformed_homotopy_route_is_rejected(self) -> None:
        documents = copy.deepcopy(self.documents)
        documents[0]["homotopy"]["route"] = "not-an-object"
        self.assert_rejected(documents=documents, expected="route must be an object")

    def test_trust_check_failures_missing_and_unknown_are_rejected(self) -> None:
        report = passing_report()
        report.tally["associativity"]["fail"] = 1
        self.assert_rejected(report=report, expected="trust_checks associativity: 1 failure")
        report = passing_report()
        del report.tally["associativity"]
        self.assert_rejected(report=report, expected="missing check(s)")
        report = passing_report()
        report.tally["not_a_check"]["pass"] = 1
        self.assert_rejected(report=report, expected="unknown check(s)")


class ProjectionSchemaTests(unittest.TestCase):
    def setUp(self) -> None:
        self.connection = sqlite3.connect(":memory:")
        self.addCleanup(self.connection.close)
        self.connection.executescript(SCHEMA.read_text(encoding="utf-8"))
        self.connection.executescript(PROJECTION.read_text(encoding="utf-8"))
        self.connection.execute("PRAGMA foreign_keys = ON")
        self.connection.executescript(
            """
            INSERT INTO theories VALUES ('HF_2', 'mod 2', 'ordinary', '{"p": 2}');
            INSERT INTO spaces VALUES ('s', 'S', 'finite');
            INSERT INTO families VALUES ('f', 'Family', 1, 1);
            INSERT INTO theorems VALUES ('t', 'T', 'Statement', NULL, NULL, NULL);
            """
        )

    def refused(self, sql: str, params: tuple = ()) -> None:
        with self.assertRaises(sqlite3.IntegrityError):
            self.connection.execute(sql, params)

    def test_projection_schema_refuses_foreign_keys_and_checks(self) -> None:
        self.connection.execute("INSERT INTO spaces VALUES ('s2', 'S2', 'finite')")
        self.refused("INSERT INTO space_metadata VALUES ('missing','m',NULL,'m',NULL,NULL,NULL,NULL,NULL,NULL,'src')")
        self.refused("INSERT INTO space_metadata VALUES ('s','m1',NULL,'m1',NULL,'f',NULL,NULL,NULL,1,'src')")
        self.refused("INSERT INTO space_metadata VALUES ('s','m2',NULL,'m2',NULL,'f','Family',NULL,NULL,-1,'src')")
        self.connection.execute("INSERT INTO space_metadata VALUES ('s','m',NULL,'m',NULL,'f','Family',NULL,NULL,1,'src')")
        self.refused("INSERT INTO space_metadata VALUES ('s2','m',NULL,'m',NULL,'f','Family',NULL,NULL,1,'src')")
        self.refused("INSERT INTO space_metadata VALUES ('s2','m2',NULL,'m2',NULL,'missing','Family',NULL,NULL,1,'src')")
        self.refused("INSERT INTO space_aliases VALUES ('missing',1,'a','a')")
        self.connection.execute("INSERT INTO space_aliases VALUES ('s',1,'a','same')")
        self.refused("INSERT INTO space_aliases VALUES ('s',2,'b','same')")
        self.refused("INSERT INTO space_tags VALUES ('missing',1,'tag')")
        self.connection.execute("INSERT INTO space_tags VALUES ('s',1,'tag')")
        self.refused("INSERT INTO space_tags VALUES ('s',2,'tag')")
        self.refused("INSERT INTO space_tags VALUES ('s',0,'other')")
        self.refused("INSERT INTO families VALUES ('g','G',0,0)")
        self.refused("INSERT INTO group_derivations VALUES ('s','HF_2','cohomology',0,'uct')")
        self.connection.execute("INSERT INTO groups VALUES ('s','HF_2','cohomology',0,1,0,'')")
        self.connection.execute("INSERT INTO computations VALUES ('c','s','a','e',NULL,NULL,NULL)")
        self.connection.execute("INSERT INTO steenrod_modules VALUES ('s','HF_2','c','steenrod-slots/1','aa','imported_unreviewed')")
        self.refused("INSERT INTO steenrod_slots VALUES ('s','HF_2','beta',1,0,1,'computed',NULL)")
        self.refused("INSERT INTO steenrod_slots VALUES ('s','HF_2','Sq',1,1,1,'computed',NULL)")
        self.connection.execute("INSERT INTO steenrod_slots VALUES ('s','HF_2','beta',0,0,1,'computed',NULL)")
        self.refused("INSERT INTO theorem_metadata VALUES ('missing',0,NULL,NULL)")
        self.refused("INSERT INTO theorem_metadata VALUES ('t',2,NULL,NULL)")
        self.refused("INSERT INTO theorem_applications VALUES ('t','s','bogus')")
        self.refused("INSERT INTO homotopy_evidence VALUES ('s','{',NULL,NULL)")
        self.refused("INSERT INTO trust_checks VALUES ('c','g','d','s','l',-1,0,0)")
        self.refused("INSERT INTO homotopy_degrees VALUES ('s',1,1,'computed',1,'[]',NULL,NULL,NULL,NULL,NULL)")

    def test_homotopy_degrees_by_space_degree_index_serves_the_condition(self) -> None:
        plan = self.connection.execute(
            "EXPLAIN QUERY PLAN SELECT 1 FROM homotopy_degrees "
            "WHERE space_id = 's' AND degree = 1"
        ).fetchall()
        self.assertTrue(any("homotopy_degrees_by_space_degree" in row[3] for row in plan), plan)


class ProjectionFullCorpusTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.temp = tempfile.TemporaryDirectory()
        cls.db_path = Path(cls.temp.name) / "v01.sqlite3"
        report_path = Path(cls.temp.name) / "import-report.json"
        completed = subprocess.run(
            [sys.executable, str(SCRIPTS / "import_corpus.py"),
             "--db", str(cls.db_path), "--report", str(report_path)],
            cwd=ROOT, capture_output=True, text=True, timeout=300,
        )
        if completed.returncode != 0:
            raise AssertionError(completed.stdout[-2000:] + completed.stderr[-2000:])
        cls.import_report = json.loads(report_path.read_text(encoding="utf-8"))
        cls.connection = sqlite3.connect(cls.db_path)
        cls.addClassCleanup(cls.temp.cleanup)
        cls.addClassCleanup(cls.connection.close)

    def count(self, table: str) -> int:
        return self.connection.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]

    def test_full_corpus_projection_counts(self) -> None:
        expected = {
            "families": 19, "space_metadata": 212, "space_aliases": 272,
            "space_tags": 1069, "group_derivations": 6853,
            "steenrod_slots": 5997, "theorem_metadata": 8,
            "theorem_applications": 193, "homotopy_evidence": 198,
            "trust_checks": 23,
        }
        self.assertEqual({table: self.count(table) for table in expected}, expected)
        self.assertEqual(self.import_report["failures"], [])
        self.assertEqual(self.count("spaces"), 212)
        apps = dict(self.connection.execute(
            "SELECT relation, COUNT(*) FROM theorem_applications GROUP BY relation"
        ))
        self.assertEqual(apps, {"governing": 172, "supporting": 7, "derived_rule": 14})

    def test_full_corpus_ring_completeness(self) -> None:
        rows = dict(self.connection.execute(
            "SELECT multiplication_complete || ':' || omitted_products, COUNT(*) "
            "FROM rings GROUP BY 1"
        ))
        self.assertEqual(rows, {"1:zero": 1453, "0:unknown": 31})

    def test_full_corpus_theory_computation_provenance(self) -> None:
        theory_count = self.connection.execute(
            "SELECT COUNT(*) FROM computation_provenance p JOIN computations c "
            "ON c.id = p.computation_id WHERE c.id LIKE 'cohomology-tables:%:HF_%' "
            "OR c.id LIKE 'cohomology-tables:%:HZ' OR c.id LIKE 'cohomology-tables:%:HQ'"
        ).fetchone()[0]
        self.assertEqual(theory_count, 1484)
        row = self.connection.execute(
            "SELECT input_sha256, git_commit, git_dirty, run_date, tool_versions "
            "FROM computation_provenance WHERE computation_id = 'cohomology-tables:torus:2:HZ'"
        ).fetchone()
        facets = json.loads((ROOT / "corpus/cohomology-tables-v1/spaces/torus-2.json")
                            .read_text(encoding="utf-8"))["upstream"]["complex"]["facets_sha256"]
        self.assertEqual(row[:4], (facets, None, None, None))
        self.assertEqual(json.loads(row[4]), {})
        derived = self.connection.execute(
            "SELECT input_sha256, run_date, tool_versions FROM computation_provenance "
            "WHERE computation_id = 'cohomology-tables:complex_projective_space:10:HZ'"
        ).fetchone()
        self.assertEqual(derived[0], None)
        self.assertEqual(derived[1], "2026-12-01")
        self.assertEqual(json.loads(derived[2]), {})

    def test_full_corpus_trust_checks_match_record_report(self) -> None:
        total = self.connection.execute(
            "SELECT SUM(instances_passed), SUM(instances_failed), "
            "SUM(instances_skipped), COUNT(*) FROM trust_checks"
        ).fetchone()
        self.assertEqual(total, (14170, 0, 0, 23))
        names = tuple(row[0] for row in self.connection.execute(
            "SELECT check_name FROM trust_checks ORDER BY check_name"
        ))
        self.assertEqual(names, tuple(sorted(CHECK_NAMES)))
        completed = subprocess.run(
            [sys.executable, str(SCRIPTS / "record_checks.py")],
            cwd=ROOT, capture_output=True, text=True, timeout=180,
        )
        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertIn("record checks: 14170 passes across 23 checks", completed.stdout)

    def test_full_corpus_homotopy_index_query_plan(self) -> None:
        plan = self.connection.execute(
            "EXPLAIN QUERY PLAN SELECT 1 FROM homotopy_degrees "
            "WHERE space_id = 'torus:2' AND degree = 1"
        ).fetchall()
        self.assertTrue(any("homotopy_degrees_by_space_degree" in row[3] for row in plan), plan)


if __name__ == "__main__":
    unittest.main()
