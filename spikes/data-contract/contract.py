"""Canonical v0.1 data contract for the Homology DB spike.

This is deliberately small and standard-library-only. It is a probe, not the
production schema. The point is to make the current data shape explicit, expose
where real records violate it, and give the query layer something honest to read.

The central modelling decision is that an abelian group has two legitimate
encodings in the current data:

* integral coefficients: ``free_rank`` plus ``torsion_orders``;
* field coefficients: ``dimension`` only.

A field group has no torsion by construction. That is not missing data, and it
must not be stored as an empty integral group. The contract keeps the encoding
explicit so a query can tell "no torsion" from "torsion was not computed".
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import Any


class KnowledgeState(StrEnum):
    EXACT = "exact"
    BOUNDED = "bounded"
    CONJECTURAL = "conjectural"
    UNKNOWN = "unknown"
    NOT_COMPUTED = "not_computed"
    NOT_APPLICABLE = "not_applicable"


class ReviewState(StrEnum):
    HUMAN_REVIEW_PENDING = "human_review_pending"
    IMPORTED_UNREVIEWED = "imported_unreviewed"
    DEVELOPMENT_CORPUS = "development_corpus_not_externally_reviewed"
    NOT_RECORDED = "not_recorded"


class GroupEncoding(StrEnum):
    """How the group value is written down, not how it is displayed."""

    INTEGRAL = "integral"
    FIELD_DIMENSION = "field_dimension"


class Severity(StrEnum):
    ERROR = "error"
    WARNING = "warning"
    INFO = "info"


@dataclass(frozen=True)
class Issue:
    severity: Severity
    path: str
    message: str

    def as_dict(self) -> dict[str, str]:
        return {
            "severity": self.severity.value,
            "path": self.path,
            "message": self.message,
        }


@dataclass(frozen=True)
class HomologyGroup:
    """One fully qualified ordinary-homology assertion."""

    assertion_id: str
    space_id: str
    degree: int
    coefficient: str
    encoding: GroupEncoding
    reduced: bool
    knowledge_state: KnowledgeState
    plain: str
    value_scope: str
    convention_state: str
    theory: str
    evidence_ids: tuple[str, ...] = ()
    computation_ids: tuple[str, ...] = ()
    # Integral encoding.
    free_rank: int | None = None
    torsion_orders: tuple[int, ...] | None = None
    # Field encoding.
    dimension: int | None = None

    @property
    def is_zero(self) -> bool:
        if self.knowledge_state is not KnowledgeState.EXACT:
            return False
        if self.encoding is GroupEncoding.INTEGRAL:
            return self.free_rank == 0 and not self.torsion_orders
        return self.dimension == 0

    def slot(self) -> tuple[str, int, str, bool, str]:
        return (self.theory, self.degree, self.coefficient, self.reduced, self.convention_state)


@dataclass(frozen=True)
class CohomologyGroup:
    """One degree of an ordinary-cohomology ring record."""

    record_id: str
    space_id: str
    degree: int
    coefficient: str
    encoding: GroupEncoding
    knowledge_state: KnowledgeState
    plain: str
    convention: str
    free_rank: int | None = None
    torsion_orders: tuple[int, ...] | None = None
    dimension: int | None = None


@dataclass(frozen=True)
class Coverage:
    space_id: str
    kind: str
    computed_through_degree: int
    upper_vanishing_starts_at: int | None
    detail: str


@dataclass(frozen=True)
class Model:
    model_id: str
    space_id: str
    kind: str
    construction: str
    chain_sha256: str


@dataclass(frozen=True)
class Evidence:
    evidence_id: str
    space_id: str
    algorithm_id: str
    chain_sha256: str
    computation_sketch: str
    review_state: ReviewState
    release_status: str
    reliability: str


@dataclass(frozen=True)
class CohomologyRing:
    record_id: str
    space_id: str
    coefficient: str
    theory: str
    convention: str
    knowledge_state: KnowledgeState
    groups: tuple[CohomologyGroup, ...]
    algebra: dict[str, Any]
    multiplication_complete: bool
    omitted_products: str
    coverage_kind: str
    coverage_through_degree: int
    review_state: ReviewState
    sources: tuple[dict[str, Any], ...] = ()
    provenance: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class Space:
    space_id: str
    label: str
    summary: str
    kind: str
    taxonomy: dict[str, Any]
    primary_atlas_eligible: bool
    infinite_finite_type: str
    classical_core: bool
    aliases: tuple[str, ...]
    data_quality_state: str
    homology: tuple[HomologyGroup, ...]
    cohomology: tuple[CohomologyRing, ...]
    coverage: Coverage | None
    models: tuple[Model, ...]
    evidence: tuple[Evidence, ...]


@dataclass(frozen=True)
class Certificate:
    """Placeholder for a future independently checkable claim.

    Nothing in the current fixture produces one. Keeping the shape here makes
    the gap visible instead of implying that review state and a chain hash are
    the same thing as a proof.
    """

    certificate_id: str
    space_id: str
    claim: str
    verifier: str
    status: str
    artifact_sha256: str


@dataclass(frozen=True)
class Reliability:
    space_id: str
    review_states: tuple[str, ...]
    algorithm_count: int
    algorithms: tuple[str, ...]
    cross_check_state: str
    has_theorem_check: bool
    has_certificate: bool


@dataclass
class ValidationResult:
    spaces: list[Space] = field(default_factory=list)
    issues: list[Issue] = field(default_factory=list)

    def add(self, severity: Severity, path: str, message: str) -> None:
        self.issues.append(Issue(severity, path, message))

    @property
    def errors(self) -> list[Issue]:
        return [issue for issue in self.issues if issue.severity is Severity.ERROR]

    @property
    def warnings(self) -> list[Issue]:
        return [issue for issue in self.issues if issue.severity is Severity.WARNING]


def _require(mapping: dict[str, Any], key: str, path: str, result: ValidationResult, expected: type) -> Any:
    if key not in mapping:
        result.add(Severity.ERROR, f"{path}.{key}", "required field is missing")
        return None
    value = mapping[key]
    if not isinstance(value, expected):
        result.add(
            Severity.ERROR,
            f"{path}.{key}",
            f"expected {expected.__name__}, got {type(value).__name__}",
        )
        return None
    return value


def _integer(value: Any, path: str, result: ValidationResult, minimum: int | None = None) -> int | None:
    if type(value) is not int:
        result.add(Severity.ERROR, path, f"expected int, got {type(value).__name__}")
        return None
    if minimum is not None and value < minimum:
        result.add(Severity.ERROR, path, f"expected >= {minimum}, got {value}")
        return None
    return value


def _optional_int(value: Any, path: str, result: ValidationResult, minimum: int | None = None) -> int | None:
    if value is None:
        return None
    return _integer(value, path, result, minimum=minimum)


def _string_list(value: Any, path: str, result: ValidationResult) -> tuple[str, ...]:
    if value is None:
        return ()
    if not isinstance(value, list) or not all(isinstance(item, str) for item in value):
        result.add(Severity.ERROR, path, "expected a list of strings")
        return ()
    return tuple(value)


def _knowledge_state(value: Any, path: str, result: ValidationResult) -> KnowledgeState:
    try:
        return KnowledgeState(value)
    except ValueError:
        result.add(Severity.ERROR, path, f"unknown knowledge state {value!r}")
        return KnowledgeState.UNKNOWN


def _review_state(value: Any, path: str, result: ValidationResult) -> ReviewState:
    if value is None:
        return ReviewState.NOT_RECORDED
    try:
        return ReviewState(value)
    except ValueError:
        result.add(Severity.WARNING, path, f"unknown review state {value!r}; recording not_recorded")
        return ReviewState.NOT_RECORDED


def _coefficient_encoding(coefficient: str) -> GroupEncoding | None:
    if coefficient == "Z":
        return GroupEncoding.INTEGRAL
    if coefficient == "Q" or (len(coefficient) > 1 and coefficient.startswith("F") and coefficient[1:].isdigit()):
        return GroupEncoding.FIELD_DIMENSION
    return None


def _parse_group_value(
    group: dict[str, Any],
    coefficient: str,
    path: str,
    result: ValidationResult,
) -> tuple[GroupEncoding, int | None, tuple[int, ...] | None, int | None] | None:
    """Read one group value without conflating integral and field encodings."""

    has_integral = "free_rank" in group or "torsion_orders" in group
    has_dimension = "dimension" in group
    if has_integral and has_dimension:
        result.add(Severity.ERROR, path, "group mixes integral and field encodings")
        return None
    if not has_integral and not has_dimension:
        result.add(Severity.ERROR, path, "group has no value encoding")
        return None

    expected = _coefficient_encoding(coefficient)
    if has_dimension:
        if expected is GroupEncoding.INTEGRAL:
            result.add(Severity.ERROR, path, "integral coefficient uses field dimension encoding")
            return None
        dimension = _integer(group.get("dimension"), f"{path}.dimension", result, minimum=0)
        if dimension is None:
            return None
        return GroupEncoding.FIELD_DIMENSION, None, None, dimension

    if expected is GroupEncoding.FIELD_DIMENSION:
        result.add(Severity.ERROR, path, "field coefficient uses integral free_rank encoding")
        return None
    free_rank = _integer(group.get("free_rank"), f"{path}.free_rank", result, minimum=0)
    if free_rank is None:
        return None
    raw_torsion = group.get("torsion_orders")
    if not isinstance(raw_torsion, list):
        result.add(Severity.ERROR, f"{path}.torsion_orders", "integral group requires a torsion_orders list")
        return None
    torsion: list[int] = []
    for index, order in enumerate(raw_torsion):
        value = _integer(order, f"{path}.torsion_orders[{index}]", result, minimum=2)
        if value is not None:
            torsion.append(value)
    return GroupEncoding.INTEGRAL, free_rank, tuple(sorted(torsion)), None


def parse_homology(record: dict[str, Any], space_id: str, path: str, result: ValidationResult) -> HomologyGroup | None:
    group = record.get("group")
    if not isinstance(group, dict):
        result.add(Severity.ERROR, f"{path}.group", "missing or malformed group")
        return None
    degree = _integer(record.get("degree"), f"{path}.degree", result, minimum=0)
    if degree is None:
        return None
    assertion_id = _require(record, "assertion_id", path, result, str)
    if assertion_id is None:
        return None
    coefficient = record.get("coefficient_ring") or record.get("coefficient")
    if not isinstance(coefficient, str) or not coefficient:
        result.add(Severity.ERROR, f"{path}.coefficient", "missing coefficient system")
        return None
    parsed = _parse_group_value(group, coefficient, f"{path}.group", result)
    if parsed is None:
        return None
    encoding, free_rank, torsion, dimension = parsed
    reduced_value = record.get("reduced", False)
    if not isinstance(reduced_value, bool):
        result.add(Severity.ERROR, f"{path}.reduced", f"expected bool, got {type(reduced_value).__name__}")
        reduced_value = False
    return HomologyGroup(
        assertion_id=assertion_id,
        space_id=space_id,
        degree=degree,
        coefficient=coefficient,
        encoding=encoding,
        reduced=reduced_value,
        knowledge_state=_knowledge_state(record.get("knowledge_state"), f"{path}.knowledge_state", result),
        plain=str(group.get("plain", "")),
        value_scope=str(record.get("value_scope", "")),
        convention_state=str(record.get("convention_state", "not_recorded")),
        theory=str(record.get("theory", "ordinary_homology")),
        evidence_ids=_string_list(record.get("evidence_ids"), f"{path}.evidence_ids", result),
        computation_ids=_string_list(record.get("computation_ids"), f"{path}.computation_ids", result),
        free_rank=free_rank,
        torsion_orders=torsion,
        dimension=dimension,
    )


def parse_cohomology_ring(record: dict[str, Any], space_id: str, path: str, result: ValidationResult) -> CohomologyRing | None:
    record_id = _require(record, "record_id", path, result, str)
    if record_id is None:
        return None
    coefficient = _require(record, "coefficient", path, result, str)
    if coefficient is None:
        return None
    raw_groups = record.get("groups")
    if not isinstance(raw_groups, list):
        result.add(Severity.ERROR, f"{path}.groups", "expected a list")
        return None
    knowledge_state = _knowledge_state(record.get("knowledge_state"), f"{path}.knowledge_state", result)
    convention = str(record.get("convention", ""))
    groups: list[CohomologyGroup] = []
    for index, group in enumerate(raw_groups):
        group_path = f"{path}.groups[{index}]"
        if not isinstance(group, dict):
            result.add(Severity.ERROR, group_path, "expected an object")
            continue
        degree = _integer(group.get("degree"), f"{group_path}.degree", result, minimum=0)
        if degree is None:
            continue
        parsed = _parse_group_value(group, coefficient, group_path, result)
        if parsed is None:
            continue
        encoding, free_rank, torsion, dimension = parsed
        groups.append(
            CohomologyGroup(
                record_id=record_id,
                space_id=space_id,
                degree=degree,
                coefficient=coefficient,
                encoding=encoding,
                knowledge_state=knowledge_state,
                plain=str(group.get("plain", "")),
                convention=convention,
                free_rank=free_rank,
                torsion_orders=torsion,
                dimension=dimension,
            )
        )

    coverage = record.get("coverage") if isinstance(record.get("coverage"), dict) else {}
    through_degree = _integer(coverage.get("through_degree"), f"{path}.coverage.through_degree", result, minimum=0)
    if through_degree is None:
        through_degree = 0
    provenance = record.get("provenance") if isinstance(record.get("provenance"), dict) else {}
    review_state = _review_state(provenance.get("review_state"), f"{path}.provenance.review_state", result)
    algebra = record.get("algebra")
    if not isinstance(algebra, dict):
        result.add(Severity.ERROR, f"{path}.algebra", "expected an object")
        algebra = {}
    multiplication = algebra.get("multiplication") if isinstance(algebra.get("multiplication"), dict) else {}
    multiplication_complete = multiplication.get("complete")
    if not isinstance(multiplication_complete, bool):
        result.add(Severity.ERROR, f"{path}.algebra.multiplication.complete", "expected bool")
        multiplication_complete = False
    omitted_products = multiplication.get("omitted_products")
    if not isinstance(omitted_products, str):
        result.add(
            Severity.ERROR,
            f"{path}.algebra.multiplication.omitted_products",
            "absent products must be described explicitly",
        )
        omitted_products = "not_recorded"
    raw_sources = record.get("sources", [])
    if not isinstance(raw_sources, list) or not all(isinstance(item, dict) for item in raw_sources):
        result.add(Severity.WARNING, f"{path}.sources", "expected a list of objects")
        raw_sources = []
    raw_provenance = record.get("provenance", {})
    if not isinstance(raw_provenance, dict):
        result.add(Severity.WARNING, f"{path}.provenance", "expected an object")
        raw_provenance = {}
    return CohomologyRing(
        record_id=record_id,
        space_id=space_id,
        coefficient=coefficient,
        theory=str(record.get("theory", "ordinary_cohomology")),
        convention=convention,
        knowledge_state=knowledge_state,
        groups=tuple(groups),
        algebra=algebra,
        multiplication_complete=multiplication_complete,
        omitted_products=omitted_products,
        coverage_kind=str(coverage.get("kind", "unknown")),
        coverage_through_degree=through_degree,
        review_state=review_state,
        sources=tuple(raw_sources),
        provenance=raw_provenance,
    )


def parse_space(raw: dict[str, Any], index: int, result: ValidationResult) -> Space | None:
    path = f"conceptual_spaces[{index}]"
    space_id = _require(raw, "id", path, result, str)
    if space_id is None:
        return None
    path = f"conceptual_spaces[{index}:{space_id}]"
    name = raw.get("name") if isinstance(raw.get("name"), dict) else {}
    label = name.get("plain") if isinstance(name.get("plain"), str) else space_id
    summary = raw.get("summary") if isinstance(raw.get("summary"), str) else ""
    kind = raw.get("kind") if isinstance(raw.get("kind"), str) else "unknown"
    taxonomy = raw.get("taxonomy") if isinstance(raw.get("taxonomy"), dict) else {}
    aliases_value = raw.get("aliases", [])
    if not isinstance(aliases_value, list) or not all(isinstance(alias, str) for alias in aliases_value):
        result.add(Severity.WARNING, f"{path}.aliases", "aliases is not a list of strings")
        aliases_value = []

    homology: list[HomologyGroup] = []
    slots: set[tuple[str, int, str, bool, str]] = set()
    for record_index, record in enumerate(raw.get("homology", []) if isinstance(raw.get("homology"), list) else []):
        if not isinstance(record, dict):
            result.add(Severity.ERROR, f"{path}.homology[{record_index}]", "expected an object")
            continue
        group = parse_homology(record, space_id, f"{path}.homology[{record_index}]", result)
        if group is None:
            continue
        if group.slot() in slots:
            result.add(Severity.ERROR, f"{path}.homology[{record_index}]", f"duplicate homology slot {group.slot()}")
        slots.add(group.slot())
        homology.append(group)

    cohomology: list[CohomologyRing] = []
    for record_index, record in enumerate(raw.get("cohomology", []) if isinstance(raw.get("cohomology"), list) else []):
        if not isinstance(record, dict):
            result.add(Severity.ERROR, f"{path}.cohomology[{record_index}]", "expected an object")
            continue
        ring = parse_cohomology_ring(record, space_id, f"{path}.cohomology[{record_index}]", result)
        if ring is not None:
            cohomology.append(ring)

    raw_coverage = raw.get("homology_coverage")
    coverage = None
    if isinstance(raw_coverage, dict):
        computed_through = _integer(
            raw_coverage.get("computed_through_degree"),
            f"{path}.homology_coverage.computed_through_degree",
            result,
            minimum=0,
        )
        if computed_through is None:
            computed_through = 0
        upper = _optional_int(
            raw_coverage.get("upper_vanishing_starts_at"),
            f"{path}.homology_coverage.upper_vanishing_starts_at",
            result,
            minimum=0,
        )
        coverage = Coverage(
            space_id=space_id,
            kind=str(raw_coverage.get("kind", "unknown")),
            computed_through_degree=computed_through,
            upper_vanishing_starts_at=upper,
            detail=str(raw_coverage.get("detail", "")),
        )
    elif raw.get("primary_atlas_eligible"):
        result.add(Severity.WARNING, f"{path}.homology_coverage", "primary-atlas space has no coverage record")

    models: list[Model] = []
    for model_index, model in enumerate(raw.get("models", []) if isinstance(raw.get("models"), list) else []):
        if not isinstance(model, dict):
            result.add(Severity.ERROR, f"{path}.models[{model_index}]", "expected an object")
            continue
        models.append(
            Model(
                model_id=str(model.get("id", "")),
                space_id=space_id,
                kind=str(model.get("kind", "")),
                construction=str(model.get("construction", "")),
                chain_sha256=str(model.get("chain_sha256", "")),
            )
        )

    evidence: list[Evidence] = []
    for evidence_index, item in enumerate(raw.get("evidence", []) if isinstance(raw.get("evidence"), list) else []):
        if not isinstance(item, dict):
            result.add(Severity.ERROR, f"{path}.evidence[{evidence_index}]", "expected an object")
            continue
        provenance = item.get("provenance") if isinstance(item.get("provenance"), dict) else {}
        evidence.append(
            Evidence(
                evidence_id=str(item.get("id", "")),
                space_id=space_id,
                algorithm_id=str(item.get("algorithm_id", "")),
                chain_sha256=str(item.get("chain_sha256", "")),
                computation_sketch=str(item.get("computation_sketch", "")),
                review_state=_review_state(
                    provenance.get("review_state", item.get("review_state")),
                    f"{path}.evidence[{evidence_index}].review_state",
                    result,
                ),
                release_status=str(item.get("release_status", "")),
                reliability=str(item.get("reliability", "")),
            )
        )

    if raw.get("primary_atlas_eligible") and not homology:
        result.add(Severity.WARNING, f"{path}.homology", "primary-atlas space has no homology assertions")
    if raw.get("primary_atlas_eligible") and not evidence:
        result.add(Severity.WARNING, f"{path}.evidence", "primary-atlas space has no evidence records")

    data_quality = raw.get("data_quality") if isinstance(raw.get("data_quality"), dict) else {}
    data_quality_state = str(data_quality.get("state", "not_recorded"))
    if data_quality_state not in ("valid", "not_recorded"):
        result.add(Severity.WARNING, f"{path}.data_quality", f"data quality state is {data_quality_state!r}")

    return Space(
        space_id=space_id,
        label=label,
        summary=summary,
        kind=kind,
        taxonomy=taxonomy,
        primary_atlas_eligible=bool(raw.get("primary_atlas_eligible", False)),
        infinite_finite_type=str(raw.get("infinite_finite_type", "unknown")),
        classical_core=bool(raw.get("classical_core", False)),
        aliases=tuple(aliases_value),
        data_quality_state=data_quality_state,
        homology=tuple(homology),
        cohomology=tuple(cohomology),
        coverage=coverage,
        models=tuple(models),
        evidence=tuple(evidence),
    )


def validate_fixture(fixture: dict[str, Any]) -> ValidationResult:
    result = ValidationResult()
    raw_spaces = fixture.get("conceptual_spaces")
    if not isinstance(raw_spaces, list):
        result.add(Severity.ERROR, "conceptual_spaces", "expected a list")
        return result
    seen: set[str] = set()
    for index, raw in enumerate(raw_spaces):
        if not isinstance(raw, dict):
            result.add(Severity.ERROR, f"conceptual_spaces[{index}]", "expected an object")
            continue
        space = parse_space(raw, index, result)
        if space is None:
            continue
        if space.space_id in seen:
            result.add(Severity.ERROR, f"conceptual_spaces[{index}]", f"duplicate space id {space.space_id!r}")
        seen.add(space.space_id)
        result.spaces.append(space)
    return result


def reliability_summary(space: Space) -> Reliability:
    """Return the minimum trust statement this contract can honestly make."""

    algorithms = tuple(sorted({evidence.algorithm_id for evidence in space.evidence if evidence.algorithm_id}))
    review_states = tuple(sorted({ring.review_state.value for ring in space.cohomology}))
    if not algorithms:
        cross_check = "no_computation_record"
    elif len(algorithms) == 1:
        cross_check = "single_system"
    else:
        cross_check = "multiple_systems"
    return Reliability(
        space_id=space.space_id,
        review_states=review_states,
        algorithm_count=len(algorithms),
        algorithms=algorithms,
        cross_check_state=cross_check,
        has_theorem_check=False,
        has_certificate=False,
    )
