/**
 * MCP tool registration for the read-only Homology Atlas.
 *
 * Every request gets a fresh McpServer with all 13 tools. Validation is manual
 * inside each callback so that invalid arguments return the shared structured
 * error envelope (`invalid_arguments`) instead of the SDK's text-only generic
 * input-validation error. The advertised inputSchema still comes from the same
 * Zod object: `passthroughInput` delegates JSON Schema conversion to Zod but
 * lets raw arguments through SDK-level Standard Schema validation.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { DomainError, MAX_RESPONSE_BYTES } from "../lib/domain/types.ts";
import type {
  AtlasReads, ExpandEvidenceInput, ListFamiliesInput, QuerySpacesInput, ReadCharacteristicClassesInput,
  ReadCoverageInput, ReadGroupsInput, ReadHomotopyInput, ReadRingInput, ReadSteenrodInput, ReadTheoremsInput,
  ReadTrustChecksInput, ResolveSubjectInput, SearchSpacesInput,
} from "../lib/domain/types.ts";
import { inputSchemas, successSchemas, toolOutputSchemas, type ToolName } from "./mcp-schemas.ts";

export const MCP_SERVER_INFO = { name: "homology-db", version: "0.1.0" } as const;
export const MCP_INSTRUCTIONS =
  "Read-only Homology Atlas: 212 homotopy types with homology, cohomology, rings, Steenrod operations, " +
  "characteristic classes, homotopy and \u03c0\u2081 over seven coefficient theories. Resolve a space by id, name or alias, " +
  "then read one aspect. Every result carries status and coverage; missing is never zero. Prefer display_name in " +
  "prose, lists or tables; use name_tex only inside explicit math delimiters. Use query_spaces for filters, " +
  "expand_evidence for provenance/hash, and read_trust_checks for trust.";
export const TOOL_ANNOTATIONS = { readOnlyHint: true, destructiveHint: false, openWorldHint: false } as const;

type ZodLike = {
  readonly "~standard": {
    readonly jsonSchema: {
      readonly input: (options: { target: string }) => Record<string, unknown>;
      readonly output: (options: { target: string }) => Record<string, unknown>;
    };
  };
  safeParse(value: unknown): { success: true; data: unknown } | { success: false; error: { issues: ReadonlyArray<{ code?: string; path?: ReadonlyArray<unknown>; message: string }> } };
};
type ToolSpec = {
  name: ToolName;
  title: string;
  weight: 1 | 2 | 3;
  description: string;
  input: ZodLike;
  output: ZodLike;
  run: (reads: AtlasReads, input: unknown) => Promise<unknown>;
};

const asZod = (schema: unknown): ZodLike => schema as ZodLike;

/** Advertises Zod's JSON Schema but passes raw input through; the callback validates with safeParse. */
function passthroughInput(schema: ZodLike): unknown {
  const standard = schema["~standard"];
  return {
    "~standard": {
      version: 1,
      vendor: "zod",
      validate: (value: unknown) => ({ value }),
      jsonSchema: {
        input: (options: { target: string }) => standard.jsonSchema.input(options),
        output: (options: { target: string }) => standard.jsonSchema.output(options),
      },
    },
  };
}
function isTheoryEnumOnly(error: { issues: ReadonlyArray<{ code?: string; path?: ReadonlyArray<unknown>; message: string }> }): boolean {
  return error.issues.length > 0 && error.issues.every((issue) =>
    issue.code === "invalid_value" && issue.path?.length === 1 && issue.path[0] === "theory_id");
}
function zodMessage(error: { issues: ReadonlyArray<{ path?: ReadonlyArray<unknown>; message: string }> }): string {
  const first = error.issues[0];
  if (!first) return "Invalid arguments";
  const path = (first.path ?? []).map((segment) => String(segment)).join(".");
  const message = first.message.length > 160 ? `${first.message.slice(0, 157)}...` : first.message;
  return `Invalid arguments${path ? ` at ${path}` : ""}: ${message}`.slice(0, 220);
}
type ToolResult = {
  content: Array<{ type: "text"; text: string }>;
  structuredContent: Record<string, unknown>;
  isError?: true;
};
function successResult(value: unknown): ToolResult {
  const text = JSON.stringify(value);
  if (new TextEncoder().encode(text).length > MAX_RESPONSE_BYTES) {
    return errorResult(new DomainError("response_too_large", `Response exceeds the ${MAX_RESPONSE_BYTES}-byte cap; reduce the degree range or page size`));
  }
  return { content: [{ type: "text", text }], structuredContent: value as Record<string, unknown> };
}
function errorResult(error: DomainError): ToolResult {
  const envelope = error.toEnvelope();
  const text = JSON.stringify(envelope);
  return { isError: true, content: [{ type: "text", text }], structuredContent: envelope as unknown as Record<string, unknown> };
}

const TOOL_SPECS: ToolSpec[] = [
  {
    name: "resolve_subject", title: "Resolve subject", weight: 1,
    description: "Resolve a canonical space id, name or alias to a canonical space, reporting ambiguity explicitly. Use display_name in prose; reserve name_tex for explicit math delimiters.",
    input: asZod(inputSchemas.resolve_subject), output: asZod(toolOutputSchemas.resolve_subject),
    run: (reads, input) => reads.resolveSubject(input as ResolveSubjectInput),
  },
  {
    name: "search_spaces", title: "Search spaces", weight: 2,
    description: "Text-search spaces by name, id or alias, or browse spaces with optional browse-group family or tag filters. Prefer display_name for prose.",
    input: asZod(inputSchemas.search_spaces), output: asZod(toolOutputSchemas.search_spaces),
    run: (reads, input) => reads.searchSpaces(input as SearchSpacesInput),
  },
  {
    name: "query_spaces", title: "Query spaces", weight: 3,
    description: "Run an AND-only structured query over stored rows using the atlas condition vocabulary; results are paged. Prefer display_name for prose.",
    input: asZod(inputSchemas.query_spaces), output: asZod(toolOutputSchemas.query_spaces),
    run: (reads, input) => reads.querySpaces(input as QuerySpacesInput),
  },
  {
    name: "read_groups", title: "Read homology or cohomology groups", weight: 2,
    description: "Read homology or cohomology groups for one explicit theory and variant at up to 20 bounded degrees, with statuses, coverage and periodic derivations.",
    input: asZod(inputSchemas.read_groups), output: asZod(toolOutputSchemas.read_groups),
    run: (reads, input) => reads.readGroups(input as ReadGroupsInput),
  },
  {
    name: "read_homotopy", title: "Read homotopy groups", weight: 2,
    description: "Read homotopy groups (and pi_1 when present) for one component at up to 20 bounded degrees, with statuses, coverage and theorem claims.",
    input: asZod(inputSchemas.read_homotopy), output: asZod(toolOutputSchemas.read_homotopy),
    run: (reads, input) => reads.readHomotopy(input as ReadHomotopyInput),
  },
  {
    name: "read_ring", title: "Read cohomology ring", weight: 2,
    description: "Read a cohomology ring presentation, generators, relations, completeness flags and paged cup products.",
    input: asZod(inputSchemas.read_ring), output: asZod(toolOutputSchemas.read_ring),
    run: (reads, input) => reads.readRing(input as ReadRingInput),
  },
  {
    name: "read_steenrod", title: "Read Steenrod operations", weight: 2,
    description: "Read Steenrod module slot statuses and actions for one field theory, distinguishing recorded zeros from unknown slots.",
    input: asZod(inputSchemas.read_steenrod), output: asZod(toolOutputSchemas.read_steenrod),
    run: (reads, input) => reads.readSteenrod(input as ReadSteenrodInput),
  },
  {
    name: "read_characteristic_classes", title: "Read characteristic classes", weight: 2,
    description: "Read Wu and Stiefel-Whitney characteristic classes over HF_2; absent rows are unknown, never zero.",
    input: asZod(inputSchemas.read_characteristic_classes), output: asZod(toolOutputSchemas.read_characteristic_classes),
    run: (reads, input) => reads.readCharacteristicClasses(input as ReadCharacteristicClassesInput),
  },
  {
    name: "read_coverage", title: "Read coverage claims", weight: 1,
    description: "Read stored coverage claims for a space, optionally filtered by theory, variant and aspect.",
    input: asZod(inputSchemas.read_coverage), output: asZod(toolOutputSchemas.read_coverage),
    run: (reads, input) => reads.readCoverage(input as ReadCoverageInput),
  },
  {
    name: "read_theorems", title: "Read theorem registry", weight: 1,
    description: "Read the curated theorem registry with citations, checked-by-atlas flags and applied spaces.",
    input: asZod(inputSchemas.read_theorems), output: asZod(toolOutputSchemas.read_theorems),
    run: (reads, input) => reads.readTheorems(input as ReadTheoremsInput),
  },
  {
    name: "read_trust_checks", title: "Read trust checks", weight: 1,
    description: "Read record consistency checks, counts, corpus identity, review state and optional per-record review metadata.",
    input: asZod(inputSchemas.read_trust_checks), output: asZod(toolOutputSchemas.read_trust_checks),
    run: (reads, input) => reads.readTrustChecks(input as ReadTrustChecksInput),
  },
  {
    name: "list_families", title: "List browse groups", weight: 1,
    description: "List browse groups (navigation metadata) with labels, counts and canonical family-page URLs.",
    input: asZod(inputSchemas.list_families), output: asZod(toolOutputSchemas.list_families),
    run: (reads, input) => reads.listFamilies(input as ListFamiliesInput),
  },
  {
    name: "expand_evidence", title: "Expand provenance evidence", weight: 2,
    description: "Expand citations, computations, derivation methods, source locators, homotopy evidence and corpus snapshot metadata for a space.",
    input: asZod(inputSchemas.expand_evidence), output: asZod(toolOutputSchemas.expand_evidence),
    run: (reads, input) => reads.expandEvidence(input as ExpandEvidenceInput),
  },
];

export const TOOL_NAMES: readonly ToolName[] = TOOL_SPECS.map((spec) => spec.name);
export const TOOL_METADATA = TOOL_SPECS.map((spec) => ({ name: spec.name, title: spec.title, weight: spec.weight, description: spec.description }));
export const TOOL_WEIGHTS = Object.fromEntries(TOOL_SPECS.map((spec) => [spec.name, spec.weight])) as Record<ToolName, number>;

export function isRegisteredTool(name: unknown): name is ToolName {
  return typeof name === "string" && TOOL_NAMES.includes(name as ToolName);
}
export function toolWeight(name: string | null | undefined): number {
  return typeof name === "string" && Object.hasOwn(TOOL_WEIGHTS, name) ? TOOL_WEIGHTS[name as ToolName] : 1;
}

/** Build a fresh MCP server with all 13 tools bound to one request-scoped read module. */
export function createAtlasMcpServer(reads: AtlasReads): McpServer {
  const server = new McpServer(MCP_SERVER_INFO, { instructions: MCP_INSTRUCTIONS });
  for (const spec of TOOL_SPECS) {
    server.registerTool(spec.name, {
      title: spec.title,
      description: spec.description,
      inputSchema: passthroughInput(spec.input),
      outputSchema: spec.output,
      annotations: { ...TOOL_ANNOTATIONS, title: spec.title },
    } as never, async (rawArgs: unknown) => {
      const raw = rawArgs ?? {};
      const parsed = spec.input.safeParse(raw);
      let input: unknown = raw;
      if (parsed.success) input = parsed.data;
      else if (!isTheoryEnumOnly(parsed.error)) {
        return errorResult(new DomainError("invalid_arguments", zodMessage(parsed.error)));
      }
      try {
        return successResult(await spec.run(reads, input));
      } catch (error) {
        if (error instanceof DomainError) return errorResult(error);
        return errorResult(new DomainError("internal_error", "Internal server error"));
      }
    });
  }
  return server;
}

export { inputSchemas, successSchemas, toolOutputSchemas };
