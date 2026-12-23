/**
 * Zod input and output schemas for the 13 atlas MCP tools.
 *
 * Inputs are validated manually inside the tool callback so invalid arguments
 * return the shared structured error envelope (see mcp-tools.ts). Output
 * schemas validate successful structuredContent in the SDK and are also used
 * by tests to parse real D1/corpus results.
 */
import { z } from "zod";

const THEORIES = ["HZ", "HQ", "HF_2", "HF_3", "HF_5", "HF_7", "HF_11"] as const;
const STEENROD_THEORIES = ["HF_2", "HF_3", "HF_5", "HF_7", "HF_11"] as const;
const VARIANTS = ["homology", "cohomology"] as const;
const ASPECTS = ["groups", "ring", "steenrod_module"] as const;
const COVERAGE_KINDS = ["complete", "window", "vanishes_above", "periodic", "unknown"] as const;
const MATH_STATUSES = ["recorded", "known_zero_by_coverage", "unknown_not_asserted", "derived_periodic"] as const;
const HOMOTOPY_STATUSES = [
  "computed", "known_by_theorem", "vanishing_by_theorem", "not_finitely_generated", "over_budget", "not_computed", "unknown_not_asserted",
] as const;
const SLOT_STATUSES = ["recorded", "known_zero_by_degree", "known_zero_by_coverage", "unknown_not_asserted", "derived_periodic"] as const;
const EVIDENCE_SCOPES = ["space", "groups", "ring", "steenrod", "characteristic_classes", "homotopy"] as const;
const ERROR_CODES = ["invalid_arguments", "subject_not_found", "subject_ambiguous", "theory_not_found", "response_too_large", "rate_limited", "internal_error"] as const;

export const errorEnvelopeSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
    details: z.record(z.string(), z.unknown()).optional(),
  }),
});

const coverageSchema = z.object({
  kind: z.enum(COVERAGE_KINDS),
  through_degree: z.number().int().nullable(),
  vanishes_above: z.number().int().nullable(),
  period: z.number().int().nullable(),
  detail: z.string().nullable(),
});
const spaceRefSchema = z.object({
  id: z.string(),
  name: z.string(),
  display_name: z.string(),
  name_tex: z.string().nullable(),
  canonical_url: z.string(),
});
const spaceRecordSchema = spaceRefSchema.extend({
  kind: z.enum(["finite", "infinite"]),
  summary: z.string().nullable(),
  family: z.string().nullable(),
  family_label: z.string().nullable(),
  topological_type: z.string().nullable(),
  dimension: z.number().int().nullable(),
  tags: z.array(z.string()),
});
const groupSchema = z.object({ rank: z.number().int(), torsion: z.array(z.number().int()) });
const truncationSchema = z.object({
  reason: z.enum(["page_limit", "byte_cap"]),
  max_bytes: z.number().int().optional(),
  returned_records: z.number().int().optional(),
  omitted: z.array(z.string()).optional(),
});
const pageMetaFields = {
  limit: z.number().int(),
  offset: z.number().int(),
  truncated: z.boolean(),
  has_more: z.boolean(),
  next_offset: z.number().int().optional(),
  truncation: truncationSchema.optional(),
};
const homotopyGroupSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("abelian"), id: z.string().optional(), name: z.string().optional(), free_rank: z.number().int(), torsion: z.array(z.number().int()) }),
  z.object({ kind: z.literal("presentation"), id: z.string().optional(), name: z.string().optional(), generators: z.array(z.string()), relations: z.array(z.string()) }),
  z.object({ kind: z.literal("free_product"), id: z.string().optional(), name: z.string().optional(), factors: z.array(z.string()) }),
]);
const steenrodTermSchema = z.object({ position: z.number().int(), label: z.string(), coefficient: z.string() });

// Input building blocks.

const subjectSchema = z.string().min(1).max(200);
const limitSchema = z.number().int().min(1).max(200).optional();
const offsetSchema = z.number().int().min(0).optional();
const degreeRangeSchema = (min: number, max: number) =>
  z.object({ from: z.number().int().min(min).max(max), to: z.number().int().min(min).max(max) });
const degreeFields = (min: number, max: number) => ({
  degree: z.number().int().min(min).max(max).optional(),
  degrees: z.array(z.number().int().min(min).max(max)).min(1).max(20).optional(),
  range: degreeRangeSchema(min, max).optional(),
});

const conditionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("torsion"), coefficient: z.literal("Z"), variant: z.enum(VARIANTS),
    degree: z.number().int().min(0).nullable(), n: z.number().int().min(2),
  }),
  z.object({
    kind: z.literal("group"), coefficient: z.enum(["Z", "Q", "F2", "F3", "F5", "F7", "F11"]),
    variant: z.enum(VARIANTS), degree: z.number().int().min(0).nullable(),
    rank: z.number().int().min(0), orders: z.array(z.number().int().min(2)),
  }),
  z.object({
    kind: z.literal("steenrod"), prime: z.union([z.literal(2), z.literal(3), z.literal(5), z.literal(7), z.literal(11)]),
    op: z.enum(["Sq", "P", "beta"]), power: z.number().int().min(0),
    degree: z.number().int().min(0).nullable(),
  }),
  z.object({
    kind: z.literal("characteristic"), field: z.enum(["w", "v"]),
    degree: z.number().int().min(1), state: z.enum(["zero", "nonzero"]),
  }),
  z.object({
    kind: z.literal("homotopy"), degree: z.number().int().min(1),
    state: z.enum(["group", "zero", "nfg"]), group_id: z.string().nullable().optional(),
  }),
]);

export const inputSchemas = {
  resolve_subject: z.object({ query: z.string().min(1).max(200) }),
  search_spaces: z.object({
    query: z.string().max(200).optional(), family: z.string().min(1).max(200).optional(),
    tag: z.string().min(1).max(200).optional(), limit: limitSchema, offset: offsetSchema,
  }),
  query_spaces: z.object({
    conditions: z.array(conditionSchema).min(1), limit: limitSchema, offset: offsetSchema,
  }),
  read_groups: z.object({
    subject: subjectSchema, theory_id: z.enum(THEORIES), variant: z.enum(VARIANTS), ...degreeFields(-1000, 1000),
  }),
  read_homotopy: z.object({
    subject: subjectSchema, component_index: z.number().int().min(1).optional(), ...degreeFields(1, 1000),
  }),
  read_ring: z.object({
    subject: subjectSchema, theory_id: z.enum(THEORIES), variant: z.literal("cohomology"),
    products_limit: z.number().int().min(1).max(1000).optional(), products_offset: z.number().int().min(0).optional(),
  }),
  read_steenrod: z.object({
    subject: subjectSchema, theory_id: z.enum(STEENROD_THEORIES), variant: z.literal("cohomology"),
    op: z.enum(["Sq", "P", "beta"]).optional(), power: z.number().int().min(0).optional(), ...degreeFields(0, 1000),
  }),
  read_characteristic_classes: z.object({
    subject: subjectSchema, theory_id: z.literal("HF_2"), variant: z.literal("cohomology"),
    kind: z.enum(["wu", "stiefel_whitney"]).optional(), ...degreeFields(0, 1000),
  }),
  read_coverage: z.object({
    subject: subjectSchema, theory_id: z.enum(THEORIES).optional(),
    variant: z.enum(VARIANTS).optional(), aspect: z.enum(ASPECTS).optional(),
  }),
  read_theorems: z.object({
    theorem_id: z.string().min(1).max(100).optional(), limit: limitSchema, offset: offsetSchema,
  }),
  read_trust_checks: z.object({
    subject: subjectSchema.optional(), check: z.string().min(1).max(200).optional(), limit: limitSchema, offset: offsetSchema,
  }),
  list_families: z.object({ limit: limitSchema, offset: offsetSchema }),
  expand_evidence: z.object({
    subject: subjectSchema, scope: z.enum(EVIDENCE_SCOPES).optional(),
    theory_id: z.enum(THEORIES).optional(), variant: z.enum(VARIANTS).optional(),
  }),
} as const;

// Success output schemas.

export const successSchemas = {
  resolve_subject: z.union([
    z.object({ status: z.literal("resolved"), match: z.enum(["id", "name", "alias"]), space: spaceRefSchema }),
    z.object({ status: z.literal("ambiguous"), query: z.string(), candidates: z.array(spaceRefSchema) }),
    z.object({ status: z.literal("not_found"), query: z.string() }),
  ]),
  search_spaces: z.object({
    query: z.string().nullable(), family: z.string().nullable(), tag: z.string().nullable(),
    results: z.array(spaceRecordSchema), ...pageMetaFields,
  }),
  query_spaces: z.object({
    conditions: z.array(conditionSchema), results: z.array(spaceRecordSchema), ...pageMetaFields,
  }),
  read_groups: z.object({
    space: spaceRefSchema, theory_id: z.enum(THEORIES), variant: z.enum(VARIANTS), coverage: coverageSchema.nullable(),
    degrees: z.array(z.object({
      degree: z.number().int(), status: z.enum(MATH_STATUSES), group: groupSchema.nullable(),
      derivation: z.object({ rule: z.string(), source_degree: z.number().int() }).optional(),
    })),
  }),
  read_homotopy: z.object({
    space: spaceRefSchema, component_index: z.number().int(), coverage: z.null(),
    homotopy_coverage: z.object({
      computed_degrees: z.array(z.number().int()), theorem_degrees: z.array(z.number().int()), not_computed_degrees: z.array(z.number().int()),
    }),
    record: z.object({
      degree_min: z.number().int(), degree_max: z.number().int(), route_kind: z.string(),
      route_name: z.string().nullable(), theorem_id: z.string().nullable(),
    }).nullable(),
    pi1: z.object({
      outcome: z.enum(["trivial", "nontrivial", "unknown"]),
      abelianization: z.object({ free_rank: z.number().int(), torsion: z.array(z.number().int()) }).nullable(),
      group: homotopyGroupSchema.nullable(), group_id: z.string().nullable(),
    }).nullable(),
    degrees: z.array(z.object({
      degree: z.number().int(), status: z.enum(HOMOTOPY_STATUSES), group: homotopyGroupSchema.nullable(), reason: z.string().nullable(),
      claim: z.object({
        theorem_id: z.string(), claim: z.enum(["zero", "not_finitely_generated", "isomorphic_to"]),
        from_degree: z.number().int(), to_degree: z.number().int().nullable(),
      }).nullable(),
    })),
  }),
  read_ring: z.object({
    space: spaceRefSchema, theory_id: z.enum(THEORIES), variant: z.literal("cohomology"),
    status: z.enum(["recorded", "unknown_not_asserted"]), coverage: coverageSchema.nullable(),
    ring: z.object({
      presentation: z.string().nullable(),
      generators: z.array(z.object({ degree: z.number().int(), position: z.number().int(), label: z.string() })),
      relations: z.array(z.string()), multiplication_complete: z.boolean(), omitted_products: z.enum(["zero", "unknown"]).nullable(),
      products: z.array(z.object({
        a_degree: z.number().int(), a_position: z.number().int(), b_degree: z.number().int(), b_position: z.number().int(),
        target_degree: z.number().int(), coefficients: z.array(z.string()),
      })),
      products_total: z.number().int(), products_limit: z.number().int(), products_offset: z.number().int(),
      truncated: z.boolean(), has_more: z.boolean(), next_offset: z.number().int().optional(), truncation: truncationSchema.optional(),
    }).nullable(),
  }),
  read_steenrod: z.object({
    space: spaceRefSchema, theory_id: z.enum(STEENROD_THEORIES), variant: z.literal("cohomology"), coverage: coverageSchema.nullable(),
    module: z.object({ status: z.enum(["recorded", "unknown_not_asserted"]), slot_rule: z.string().nullable() }),
    unasserted_degrees: z.array(z.number().int()),
    slots: z.array(z.object({
      op: z.enum(["Sq", "P", "beta"]), power: z.number().int(), source_degree: z.number().int(), target_degree: z.number().int().nullable(),
      status: z.enum(SLOT_STATUSES), ledger_status: z.enum(["computed", "zero_by_degree"]).nullable(),
      reason: z.string().nullable(), image_zero: z.boolean().nullable(),
      sources: z.array(z.object({
        position: z.number().int(), label: z.string(),
        image: z.object({ terms: z.array(steenrodTermSchema), zero: z.boolean() }),
      })).nullable(),
    })),
  }),
  read_characteristic_classes: z.object({
    space: spaceRefSchema, theory_id: z.literal("HF_2"), variant: z.literal("cohomology"),
    status: z.enum(["recorded", "unknown_not_asserted"]), coverage: coverageSchema.nullable(),
    classes: z.array(z.object({
      kind: z.enum(["wu", "stiefel_whitney"]), degree: z.number().int(), terms: z.array(steenrodTermSchema), zero: z.boolean(),
    })),
  }),
  read_coverage: z.object({
    space: spaceRefSchema,
    filter: z.object({ theory_id: z.enum(THEORIES).nullable(), variant: z.enum(VARIANTS).nullable(), aspect: z.enum(ASPECTS).nullable() }),
    status: z.enum(["recorded", "unknown_not_asserted"]),
    coverage: z.array(coverageSchema.extend({ theory_id: z.enum(THEORIES), variant: z.enum(VARIANTS), aspect: z.enum(ASPECTS) })),
  }),
  read_theorems: z.object({
    status: z.enum(["recorded", "unknown_not_asserted"]),
    theorems: z.array(z.object({
      id: z.string(), name: z.string(), statement: z.string(), citation: z.string().nullable(), citation_id: z.string().nullable(),
      locator: z.string().nullable(), checked_by_us: z.boolean().nullable(), scope: z.string().nullable(), corollary: z.string().nullable(),
      canonical_url: z.string(),
      applied_to: z.array(z.object({
        space: spaceRefSchema, relation: z.enum(["governing", "supporting", "derived_rule"]),
      })),
    })),
    ...pageMetaFields,
  }),
  read_trust_checks: z.object({
    status: z.enum(["recorded", "unknown_not_asserted"]), canonical_url: z.string(),
    corpus_sha256: z.string().nullable(), schema_version: z.string().nullable(), projection_version: z.string().nullable(), loaded_at: z.string().nullable(),
    review: z.object({
      statement: z.literal("No human review yet"),
      record_states: z.array(z.object({
        table: z.enum(["ring", "steenrod_module"]), theory_id: z.enum(THEORIES),
        review_state: z.enum(["imported_unreviewed", "human_review_pending", "human_reviewed", "absent"]),
      })),
    }),
    checks: z.array(z.object({
      name: z.string(), group: z.string(), description: z.string(), scope: z.string(), limits: z.string(),
      instances_passed: z.number().int(), instances_failed: z.number().int(), instances_skipped: z.number().int(),
    })),
    checks_total: z.number().int(), checks_failed: z.number().int(),
    instances_passed: z.number().int(), instances_failed: z.number().int(),
    ...pageMetaFields,
  }),
  list_families: z.object({
    families: z.array(z.object({ id: z.string(), label: z.string(), count: z.number().int(), canonical_url: z.string() })),
    ...pageMetaFields,
  }),
  expand_evidence: z.object({
    space: spaceRefSchema, scope: z.string(), theory_id: z.enum(THEORIES).nullable(), variant: z.enum(VARIANTS).nullable(), summary: z.string().nullable(),
    citations: z.array(z.object({
      id: z.string(), title: z.string(), authors: z.array(z.string()), year: z.number().int().nullable(), url: z.string().nullable(),
      source_kind: z.string().nullable(), role: z.string().nullable(), locator: z.string().nullable(),
    })),
    computations: z.array(z.object({
      id: z.string(), algorithm_id: z.string().nullable(), software: z.string().nullable(), software_version: z.string().nullable(),
      citation_id: z.string().nullable(), detail: z.string().nullable(),
      provenance: z.object({
        input_sha256: z.string().nullable(), git_commit: z.string().nullable(), git_dirty: z.boolean().nullable(),
        run_date: z.string().nullable(), tool_versions: z.record(z.string(), z.string()).nullable(),
      }).nullable(),
    })),
    derivations: z.array(z.object({
      theory_id: z.enum(THEORIES), variant: z.enum(VARIANTS), degree: z.number().int(), derivation: z.string(),
    })),
    source_locators: z.array(z.object({ kind: z.string(), value: z.string() })),
    homotopy_evidence: z.object({
      provenance: z.unknown(), source: z.unknown(), route: z.unknown(),
      model: z.object({ r: z.number().int(), q: z.number().int(), facets_sha256: z.string() }).nullable(),
    }).nullable(),
    snapshot: z.object({
      corpus_sha256: z.string().nullable(), schema_version: z.string().nullable(), projection_version: z.string().nullable(),
      loaded_at: z.string().nullable(), spaces: z.number().int().nullable(),
    }),
    unavailable: z.array(z.string()),
  }),
} as const;

export type ToolName = keyof typeof inputSchemas;
export const toolOutputSchemas = Object.fromEntries(
  Object.entries(successSchemas).map(([name, success]) => [name, z.union([success, errorEnvelopeSchema])]),
) as { [K in ToolName]: z.ZodUnion<[typeof successSchemas[K], typeof errorEnvelopeSchema]> };
