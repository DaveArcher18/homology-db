"""Corpus validation for the derived MCP projection.

Every check named in `docs/architecture/mcp-server.md` §4.4 lives here. Each
failure carries its category name; `import_projection.load_projection` rolls
back the projection savepoint when this module returns any message.
"""

from __future__ import annotations

import json
import re
import unicodedata
from collections import Counter
from typing import Any

from record_checks import CHECK_METADATA, CHECK_NAMES

PROJECTION_VERSION = "mcp-projection/1"
_WHITESPACE = re.compile(r"\s+")


def normalize_name(value: str) -> str:
    """Trim, collapse whitespace runs to one ASCII space, NFC, lowercase."""
    text = value.strip()
    text = _WHITESPACE.sub(" ", text)
    text = unicodedata.normalize("NFC", text)
    return text.lower()


def compact_json(value: Any) -> str | None:
    if value is None:
        return None
    return json.dumps(value, sort_keys=True, separators=(",", ":"))


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def build_expected(
    connection: Any,
    documents: list[dict[str, Any]],
    manifest: dict[str, Any],
    report: Any,
) -> tuple[dict[str, list[tuple]], list[str]]:
    errors: list[str] = []

    def fail(message: str) -> None:
        errors.append(message)

    space_names = {row[0]: row[1] for row in connection.execute("SELECT id, name FROM spaces")}
    spaces = set(space_names)
    group_keys = {
        tuple(row) for row in connection.execute(
            "SELECT space_id, theory_id, variant, degree FROM groups")
    }
    ranks = {
        (row[0], row[1], row[3]): row[4]
        for row in connection.execute(
            "SELECT space_id, theory_id, variant, degree, rank FROM groups "
            "WHERE variant = 'cohomology'")
    }
    modules = {
        tuple(row) for row in connection.execute(
            "SELECT space_id, theory_id FROM steenrod_modules")
    }
    theorems = {row[0] for row in connection.execute("SELECT id FROM theorems")}
    action_rows = {
        tuple(row[:5]): row[5:]
        for row in connection.execute(
            "SELECT space_id, theory_id, op, power, source_degree, "
            "COUNT(*), MIN(source_position), MAX(source_position) "
            "FROM steenrod_actions GROUP BY "
            "space_id, theory_id, op, power, source_degree")
    }

    family_rows: list[tuple] = []
    family_map: dict[str, tuple[str, int]] = {}
    manifest_families = manifest.get("families")
    if not isinstance(manifest_families, list):
        fail("families: manifest.families must be a list")
        manifest_families = []
    for position, entry in enumerate(manifest_families, start=1):
        if not isinstance(entry, dict):
            fail(f"families position {position}: entry must be an object")
            continue
        family_id, label, count = entry.get("id"), entry.get("label"), entry.get("count")
        if not isinstance(family_id, str) or not family_id:
            fail(f"families position {position}: missing id")
            continue
        if family_id in family_map:
            fail(f"families {family_id}: duplicate family id")
            continue
        if not isinstance(label, str) or not label:
            fail(f"families {family_id}: missing label")
            continue
        if not _is_int(count) or count < 0:
            fail(f"families {family_id}: count must be a non-negative integer")
            continue
        family_map[family_id] = (label, count)
        family_rows.append((family_id, label, position, count))

    metadata_rows: list[tuple] = []
    alias_rows: list[tuple] = []
    tag_rows: list[tuple] = []
    derivation_rows: list[tuple] = []
    slot_rows: list[tuple] = []
    theorem_rows: list[tuple] = []
    application_rows: list[tuple] = []
    evidence_rows: list[tuple] = []
    trust_rows: list[tuple] = []

    seen_spaces: set[str] = set()
    seen_slugs: dict[str, str] = {}
    family_counts: Counter[str] = Counter()
    application_keys: set[tuple] = set()

    def add_application(theorem_id: Any, space_id: str, relation: str) -> None:
        if not isinstance(theorem_id, str) or not theorem_id:
            fail(f"theorem_applications {space_id} {relation}: missing theorem_id")
            return
        if theorem_id not in theorems:
            fail(f"theorem_applications {theorem_id}/{space_id}/{relation}: no theorems row")
        if space_id not in spaces:
            fail(f"theorem_applications {theorem_id}/{space_id}/{relation}: no spaces row")
        key = (theorem_id, space_id, relation)
        if key in application_keys:
            fail(f"theorem_applications {key}: duplicate application")
            return
        application_keys.add(key)
        application_rows.append(key)

    for document in documents:
        if not isinstance(document, dict):
            fail("space_metadata: document must be an object")
            continue
        space_id = document.get("id")
        if not isinstance(space_id, str) or not space_id:
            fail("space_metadata: document missing id")
            continue
        if space_id in seen_spaces:
            fail(f"space_metadata {space_id}: duplicate document id")
        seen_spaces.add(space_id)
        if space_id not in spaces:
            fail(f"space_metadata {space_id}: no spaces row")

        name = document.get("name")
        canonical_name = space_names.get(space_id)
        normalized_name = ""
        if not isinstance(name, str):
            fail(f"space_metadata {space_id}: missing name")
        elif canonical_name is not None and name != canonical_name:
            fail(f"space_metadata {space_id}: name {name!r} differs from spaces row {canonical_name!r}")
        source_name = canonical_name if canonical_name is not None else name
        if isinstance(source_name, str):
            normalized_name = normalize_name(source_name)
            if not normalized_name:
                fail(f"space_metadata {space_id}: empty normalized name")

        slug = document.get("slug")
        if not isinstance(slug, str) or not slug.strip():
            fail(f"space_metadata {space_id}: empty slug")
        elif slug in seen_slugs:
            fail(f"space_metadata {space_id}: duplicate slug {slug!r} (also {seen_slugs[slug]})")
        else:
            seen_slugs[slug] = space_id

        family, family_label = document.get("family"), document.get("family_label")
        if not isinstance(family, str) or not family:
            fail(f"space_metadata {space_id}: missing family")
        elif family not in family_map:
            fail(f"space_metadata {space_id}: unknown family {family!r}")
        else:
            family_counts[family] += 1
            expected_label = family_map[family][0]
            if family_label != expected_label:
                fail(f"space_metadata {space_id}: family_label {family_label!r} != {expected_label!r}")

        family_parameter = document.get("family_parameter")
        if family_parameter is not None and not _is_int(family_parameter):
            fail(f"space_metadata {space_id}: family_parameter must be an integer or null")
        dimension = document.get("dimension")
        if dimension is not None and (not _is_int(dimension) or dimension < 0):
            fail(f"space_metadata {space_id}: dimension must be a non-negative integer or null")
        for field in ("name_tex", "summary", "topological_type"):
            value = document.get(field)
            if value is not None and not isinstance(value, str):
                fail(f"space_metadata {space_id}: {field} must be a string or null")
        catalogue_source = document.get("catalogue_source")
        if not isinstance(catalogue_source, str) or not catalogue_source:
            fail(f"space_metadata {space_id}: catalogue_source must be non-empty")

        metadata_rows.append((
            space_id,
            slug if isinstance(slug, str) else "",
            document.get("name_tex"),
            normalized_name,
            document.get("summary"),
            family,
            family_label,
            family_parameter,
            document.get("topological_type"),
            dimension,
            catalogue_source if isinstance(catalogue_source, str) else "",
        ))

        aliases = document.get("aliases")
        if aliases is None:
            aliases = []
        if not isinstance(aliases, list):
            fail(f"space_aliases {space_id}: aliases must be a list")
        else:
            seen_aliases: set[str] = set()
            for position, alias in enumerate(aliases, start=1):
                if not isinstance(alias, str) or not alias.strip():
                    fail(f"space_aliases {space_id} position {position}: alias must be a non-empty string")
                    continue
                normalized_alias = normalize_name(alias)
                if normalized_alias in seen_aliases:
                    fail(f"space_aliases {space_id}: duplicate normalized alias {normalized_alias!r}")
                seen_aliases.add(normalized_alias)
                alias_rows.append((space_id, position, alias, normalized_alias))

        tags = document.get("tags")
        if tags is None:
            tags = []
        if not isinstance(tags, list):
            fail(f"space_tags {space_id}: tags must be a list")
        else:
            seen_tags: set[str] = set()
            for position, tag in enumerate(tags, start=1):
                if not isinstance(tag, str) or not tag.strip():
                    fail(f"space_tags {space_id} position {position}: tag must be a non-empty string")
                    continue
                if tag in seen_tags:
                    fail(f"space_tags {space_id}: duplicate tag {tag!r}")
                seen_tags.add(tag)
                tag_rows.append((space_id, position, tag))

        theories = document.get("theories")
        if not isinstance(theories, dict):
            fail(f"group_derivations {space_id}: theories must be an object")
            theories = {}
        for theory_id, section in theories.items():
            if not isinstance(theory_id, str) or not theory_id:
                fail(f"group_derivations {space_id}: invalid theory_id")
                continue
            if not isinstance(section, dict):
                fail(f"group_derivations {space_id}/{theory_id}: invalid section")
                continue
            for variant in ("homology", "cohomology"):
                block = section.get(variant)
                if block is None:
                    continue
                degrees = block.get("degrees") if isinstance(block, dict) else None
                if degrees is None:
                    degrees = []
                if not isinstance(degrees, list):
                    fail(f"group_derivations {space_id}/{theory_id}/{variant}: degrees must be a list")
                    continue
                for entry in degrees:
                    if not isinstance(entry, dict):
                        fail(f"group_derivations {space_id}/{theory_id}/{variant}: degree entry must be an object")
                        continue
                    derivation = entry.get("derivation")
                    if derivation is None:
                        continue
                    degree = entry.get("degree")
                    if not _is_int(degree):
                        fail(f"group_derivations {space_id}/{theory_id}/{variant}: non-integer derivation degree")
                        continue
                    if not isinstance(derivation, str) or not derivation:
                        fail(f"group_derivations {space_id}/{theory_id}/{variant}/{degree}: invalid derivation")
                        continue
                    key = (space_id, theory_id, variant, degree)
                    if key not in group_keys:
                        fail(f"group_derivations {key}: no groups row")
                    derivation_rows.append((*key, derivation))

        steenrod = document.get("steenrod")
        if steenrod is not None and not isinstance(steenrod, dict):
            fail(f"steenrod_slots {space_id}: steenrod must be an object")
            steenrod = {}
        for prime, record in (steenrod or {}).items():
            theory_id = f"HF_{prime}"
            if (space_id, theory_id) not in modules:
                fail(f"steenrod_slots {space_id}/{theory_id}: no steenrod_modules row")
            if not isinstance(record, dict):
                fail(f"steenrod_slots {space_id}/{theory_id}: invalid record")
                continue
            slots = record.get("slots")
            if slots is None:
                slots = []
            if not isinstance(slots, list):
                fail(f"steenrod_slots {space_id}/{theory_id}: slots must be a list")
                continue
            seen_slots: set[tuple] = set()
            for slot in slots:
                if not isinstance(slot, dict):
                    fail(f"steenrod_slots {space_id}/{theory_id}: slot must be an object")
                    continue
                op, status = slot.get("op"), slot.get("status")
                source_degree, target_degree = slot.get("degree"), slot.get("image_degree")
                reason = slot.get("reason")
                if op not in ("Sq", "P", "beta"):
                    fail(f"steenrod_slots {space_id}/{theory_id}: invalid op {op!r}")
                    continue
                if status not in ("computed", "zero_by_degree"):
                    fail(f"steenrod_slots {space_id}/{theory_id}: invalid status {status!r}")
                    continue
                if not _is_int(source_degree) or source_degree < 0:
                    fail(f"steenrod_slots {space_id}/{theory_id}: invalid source degree")
                    continue
                if not _is_int(target_degree) or target_degree <= source_degree:
                    fail(f"steenrod_slots {space_id}/{theory_id}/{op} degree {source_degree}: invalid image_degree")
                    continue
                if op == "beta":
                    power = 0
                else:
                    raw_k = slot.get("k")
                    if not _is_int(raw_k) or raw_k < 1:
                        fail(f"steenrod_slots {space_id}/{theory_id}/{op} degree {source_degree}: invalid k {raw_k!r}")
                        continue
                    power = raw_k
                if reason is not None and not isinstance(reason, str):
                    fail(f"steenrod_slots {space_id}/{theory_id}/{op} degree {source_degree}: reason must be a string or null")
                    reason = None
                slot_key = (space_id, theory_id, op, power, source_degree)
                if slot_key in seen_slots:
                    fail(f"steenrod_slots {slot_key}: duplicate slot")
                    continue
                seen_slots.add(slot_key)
                slot_rows.append((*slot_key, target_degree, status, reason))

                rank = ranks.get((space_id, theory_id, source_degree))
                if rank is None:
                    fail(f"steenrod_slots {slot_key}: no cohomology groups row")
                    continue
                count, minimum, maximum = action_rows.get(slot_key, (0, None, None))
                if status == "zero_by_degree":
                    if count:
                        fail(f"steenrod_slots {slot_key}: zero_by_degree slot has {count} action row(s)")
                else:
                    expected_count = rank if rank > 0 else 0
                    if count != expected_count:
                        fail(f"steenrod_slots {slot_key}: computed slot has {count} action row(s), "
                             f"expected {expected_count} for source group rank {rank}")
                    elif rank > 0 and (minimum != 1 or maximum != rank):
                        fail(f"steenrod_slots {slot_key}: action source positions {minimum}..{maximum}, expected 1..{rank}")

        if document.get("catalogue_source") == "derived:projective":
            if "projective-rule" not in theorems:
                fail(f"theorem_applications {space_id}: derived projective space needs the projective-rule theorem")
            add_application("projective-rule", space_id, "derived_rule")

        homotopy = document.get("homotopy")
        if homotopy:
            if not isinstance(homotopy, dict):
                fail(f"homotopy_evidence {space_id}: homotopy must be an object")
                homotopy = {}
            route = homotopy.get("route")
            if route is not None and not isinstance(route, dict):
                fail(f"homotopy_evidence {space_id}: route must be an object")
                route = None
            if route is not None:
                governing = route.get("theorem_id")
                if governing is not None:
                    add_application(governing, space_id, "governing")
                supporting = route.get("supporting_theorem_ids")
                if supporting is None:
                    supporting = []
                if not isinstance(supporting, list):
                    fail(f"homotopy_evidence {space_id}: supporting_theorem_ids must be a list")
                else:
                    seen_supporting: set[str] = set()
                    for theorem_id in supporting:
                        if not isinstance(theorem_id, str) or not theorem_id:
                            fail(f"homotopy_evidence {space_id}: invalid supporting theorem id")
                            continue
                        if theorem_id in seen_supporting:
                            fail(f"homotopy_evidence {space_id}: duplicate supporting theorem {theorem_id!r}")
                            continue
                        seen_supporting.add(theorem_id)
                        add_application(theorem_id, space_id, "supporting")
            try:
                evidence_rows.append((
                    space_id,
                    compact_json(homotopy.get("provenance")),
                    compact_json(homotopy.get("source")),
                    compact_json(route),
                ))
            except (TypeError, ValueError) as error:
                fail(f"homotopy_evidence {space_id}: invalid JSON block: {error}")

    for space_id in sorted(spaces - seen_spaces):
        fail(f"space_metadata {space_id}: missing document/row")

    for family_id, (_label, expected_count) in family_map.items():
        actual = family_counts.get(family_id, 0)
        if actual != expected_count:
            fail(f"families {family_id}: manifest count {expected_count}, space_metadata rows {actual}")

    manifest_theorems = manifest.get("theorems")
    if not isinstance(manifest_theorems, list):
        fail("theorem_metadata: manifest.theorems must be a list")
        manifest_theorems = []
    seen_theorems: set[str] = set()
    for position, theorem in enumerate(manifest_theorems, start=1):
        if not isinstance(theorem, dict):
            fail(f"theorem_metadata position {position}: entry must be an object")
            continue
        theorem_id = theorem.get("id")
        if not isinstance(theorem_id, str) or not theorem_id:
            fail(f"theorem_metadata position {position}: missing id")
            continue
        if theorem_id in seen_theorems:
            fail(f"theorem_metadata {theorem_id}: duplicate theorem id")
            continue
        seen_theorems.add(theorem_id)
        checked_by_us = theorem.get("checked_by_us")
        if not isinstance(checked_by_us, bool):
            fail(f"theorem_metadata {theorem_id}: checked_by_us must be boolean")
        scope, corollary = theorem.get("scope"), theorem.get("corollary")
        for field, value in (("scope", scope), ("corollary", corollary)):
            if value is not None and not isinstance(value, str):
                fail(f"theorem_metadata {theorem_id}: {field} must be a string or null")
        if theorem_id not in theorems:
            fail(f"theorem_metadata {theorem_id}: no theorems row")
        theorem_rows.append((theorem_id, 1 if checked_by_us else 0, scope, corollary))

    if report is None:
        fail("trust_checks: missing record report")
    else:
        if set(CHECK_METADATA) != set(CHECK_NAMES):
            fail("trust_checks: CHECK_METADATA keys differ from CHECK_NAMES")
        tally = getattr(report, "tally", {})
        if not hasattr(tally, "__contains__"):
            fail("trust_checks: report.tally is not a mapping")
            tally = {}
        missing = [name for name in CHECK_NAMES if name not in tally]
        unknown = sorted(set(tally) - set(CHECK_NAMES))
        if missing:
            fail(f"trust_checks: missing check(s) {missing}")
        if unknown:
            fail(f"trust_checks: unknown check(s) {unknown}")
        for line in getattr(report, "registry_errors", []) or []:
            fail(f"trust_checks: report registry error: {line}")
        for name in CHECK_NAMES:
            metadata = CHECK_METADATA.get(name)
            if not isinstance(metadata, dict) or set(metadata) != {
                "group", "description", "scope", "limits"
            }:
                fail(f"trust_checks {name}: missing or malformed CHECK_METADATA")
                continue
            malformed = [
                field for field in ("group", "description", "scope", "limits")
                if not isinstance(metadata.get(field), str) or not metadata[field].strip()
            ]
            if malformed:
                fail(f"trust_checks {name}: empty metadata {malformed}")
                continue
            counts = tally.get(name, {}) if hasattr(tally, "get") else {}
            passed, failed = counts.get("pass", 0), counts.get("fail", 0)
            if not _is_int(passed) or passed < 0:
                fail(f"trust_checks {name}: invalid pass count {passed!r}")
                continue
            if not _is_int(failed) or failed < 0:
                fail(f"trust_checks {name}: invalid fail count {failed!r}")
                continue
            if failed:
                fail(f"trust_checks {name}: {failed} failure(s) in record checks")
            trust_rows.append((
                name, metadata["group"], metadata["description"], metadata["scope"],
                metadata["limits"], passed, failed, 0,
            ))

    return {
        "families": family_rows,
        "space_metadata": metadata_rows,
        "space_aliases": alias_rows,
        "space_tags": tag_rows,
        "group_derivations": derivation_rows,
        "steenrod_slots": slot_rows,
        "theorem_metadata": theorem_rows,
        "theorem_applications": application_rows,
        "homotopy_evidence": evidence_rows,
        "trust_checks": trust_rows,
    }, errors
