// Slither detector results → per-scan observations (#207, LATER-M4-001, ADR-021 rule 4).
// Every input string is untrusted repository text. Pure: no I/O.
import type { FindingConfidence, FindingSeverity } from "@chainops/contracts";
import { createHash } from "node:crypto";
import { z } from "zod";

export const FINGERPRINT_VERSION = 1;
/** A scan with more results, or a result with more elements, is refused and never cut short. */
export const MAX_OBSERVATIONS = 5_000;
export const MAX_ELEMENTS = 500;
const MAX_PARENT_DEPTH = 8;
const MAX_PATH = 1_024;
const MAX_TEXT = 256;
const MAX_DESCRIPTION = 500;

export type FindingOrigin = "project" | "dependency" | "mixed" | "unknown";

export interface ScanObservation {
  readonly ordinal: number;
  readonly detector: string;
  readonly severity: FindingSeverity;
  readonly confidence: FindingConfidence;
  readonly title: string;
  readonly description: string;
  /** Repository-relative; `null` when Slither gives no location. */
  readonly file: string | null;
  readonly line: number | null;
  readonly contract: string | null;
  readonly functionSignature: string | null;
  readonly origin: FindingOrigin;
  readonly fingerprintVersion: number;
  /** Correlation aid for #222, not unique and not proof of anything. */
  readonly fingerprint: string;
  /** Sorted `[type, name, signature, contract, function, file]` of each element. */
  readonly evidence: readonly (readonly (string | null)[])[];
}

const severities = {
  High: "high",
  Medium: "medium",
  Low: "low",
  Informational: "informational",
  Optimization: "optimization",
} as const;
const confidences = { High: "high", Medium: "medium", Low: "low" } as const;

const text = z.string().refine((value) => /[^\p{White_Space}]/u.test(value));
const sourceMapping = z.looseObject({
  filename_relative: z.string().max(MAX_PATH).optional(),
  filename_absolute: z.string().max(MAX_PATH).optional(),
  lines: z.array(z.number().int().positive()).optional(),
  is_dependency: z.boolean().optional(),
});
type SourceMapping = z.infer<typeof sourceMapping>;
interface Element {
  readonly type: string;
  readonly name: string;
  readonly source_mapping?: SourceMapping | undefined;
  readonly type_specific_fields?:
    { readonly signature?: string | undefined; readonly parent?: Element | undefined } | undefined;
}
const element: z.ZodType<Element> = z.lazy(() =>
  z.looseObject({
    type: text.max(64),
    name: z.string(),
    source_mapping: sourceMapping.optional(),
    type_specific_fields: z
      .looseObject({ signature: z.string().optional(), parent: element.optional() })
      .optional(),
  }),
);
const result = z.looseObject({
  check: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/),
  impact: z.enum(["High", "Medium", "Low", "Informational", "Optimization"]),
  confidence: z.enum(["High", "Medium", "Low"]),
  description: text,
  elements: z.array(element).max(MAX_ELEMENTS),
});

class Unreadable extends Error {}

/**
 * Source expressions can carry secrets written into a contract. String literals and long hex
 * values are removed before anything is hashed or stored, so two findings that differ only there
 * share a fingerprint. Long values become their hash: nothing is cut short.
 */
function safe(value: string): string {
  const masked = value
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '"…"')
    .replace(/(?:0x)?[0-9a-fA-F]{40,}/g, "<hex>")
    // eslint-disable-next-line no-control-regex -- removing control characters is the point
    .replace(/[\u0000-\u001f\u007f]/g, " ");
  return masked.length <= MAX_TEXT ? masked : `sha256:${sha256(masked)}`;
}

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

/**
 * ASSUMPTION: the sandbox mounts the repository at `/workspace` and runs Slither from the project's
 * own directory (M1, ADR-015). Slither's `filename_relative` is relative to that directory, so the
 * repository-relative path (T-23) is taken from `filename_absolute` below the mount. If M1 changes
 * the mount, every scan with a located finding becomes unreadable (fail closed), never mislocated.
 */
const WORKSPACE = "/workspace/";

/**
 * The repository-relative path of a located element. An absent location stays absent (never
 * invented). A present one must be safe, below the workspace, and agree with Slither's own
 * relative name; anything ambiguous makes the whole output unreadable.
 */
function repositoryPath(mapping: SourceMapping | undefined): string | null {
  const relative = mapping?.filename_relative;
  if (relative === undefined || relative === "") return null;
  const absolute = mapping?.filename_absolute;
  if (absolute === undefined || !absolute.startsWith(WORKSPACE)) throw new Unreadable();
  const path = absolute.slice(WORKSPACE.length);
  if (
    // eslint-disable-next-line no-control-regex
    /[\u0000-\u001f\u007f\\]/.test(path) ||
    /^(?:\/|[A-Za-z]:)/.test(path) ||
    path.split("/").some((segment) => segment === "" || segment === "." || segment === "..") ||
    // The relative name is the tail of the repository path, or the output is ambiguous.
    !(path === relative || path.endsWith(`/${relative}`))
  ) {
    throw new Unreadable();
  }
  return path;
}

/** The element and its parents, nearest first. */
function chain(start: Element): Element[] {
  const elements = [start];
  let next = start.type_specific_fields?.parent;
  while (next) {
    if (elements.length > MAX_PARENT_DEPTH) throw new Unreadable();
    elements.push(next);
    next = next.type_specific_fields?.parent;
  }
  return elements;
}

function contractOf(elements: Element[]): string | null {
  const name = elements.find((item) => item.type === "contract")?.name;
  return name ? safe(name) : null;
}

function functionOf(elements: Element[]): string | null {
  const found = elements.find((item) => item.type === "function");
  const signature = found && (found.type_specific_fields?.signature || found.name);
  return signature ? safe(signature) : null;
}

function originOf(mappings: readonly (SourceMapping | undefined)[]): FindingOrigin {
  const flags = new Set(mappings.map((mapping) => mapping?.is_dependency));
  if (flags.size === 0 || flags.has(undefined)) return "unknown";
  if (flags.size > 1) return "mixed";
  return flags.has(true) ? "dependency" : "project";
}

function title(check: string): string {
  const words = check.replaceAll(/[-_]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function describe(value: string): string {
  const [first = ""] = value.split("\n");
  // Masked per word group, so a long sentence stays readable instead of becoming a hash.
  const masked = first
    .split(/(?<=[.:;,)]) /)
    .map(safe)
    .join(" ")
    .trim();
  return masked.length <= MAX_DESCRIPTION ? masked : `${masked.slice(0, MAX_DESCRIPTION - 1)}…`;
}

function observe(input: z.infer<typeof result>): Omit<ScanObservation, "ordinal"> {
  const chains = input.elements.map(chain);
  const evidence = chains
    .map((parents) => {
      const [own] = parents as [Element];
      const signature = own.type_specific_fields?.signature;
      return [
        safe(own.type),
        safe(own.name),
        signature ? safe(signature) : null,
        contractOf(parents),
        functionOf(parents),
        repositoryPath(own.source_mapping),
      ] as const;
    })
    .map((tuple) => ({ tuple, key: JSON.stringify(tuple) }))
    .sort((a, b) => compare(a.key, b.key))
    .map(({ tuple }) => tuple);

  // Slither lists the element the result is about first.
  const located = chains.find((parents) => repositoryPath(parents[0]?.source_mapping) !== null);
  const primary = located ?? chains[0] ?? [];
  const mapping = located?.[0]?.source_mapping;
  const file = repositoryPath(mapping);
  const contract = contractOf(primary);
  return {
    detector: input.check,
    severity: severities[input.impact],
    confidence: confidences[input.confidence],
    title: title(input.check),
    description: describe(input.description),
    file,
    line: file === null || !mapping?.lines?.length ? null : Math.min(...mapping.lines),
    contract,
    functionSignature: functionOf(primary),
    origin: originOf(input.elements.map((item) => item.source_mapping)),
    fingerprintVersion: FINGERPRINT_VERSION,
    fingerprint: sha256(
      JSON.stringify([
        "chainops.slither",
        FINGERPRINT_VERSION,
        input.check,
        file,
        contract,
        evidence,
      ]),
    ),
    evidence,
  };
}

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * One observation per detector result, duplicates included, in an order that does not depend on
 * the order of the input. `null` means the evidence cannot be read: the scan must fail.
 */
export function normalizeDetectors(detectors: readonly unknown[]): ScanObservation[] | null {
  if (detectors.length > MAX_OBSERVATIONS) return null;
  try {
    return detectors
      .map((detector) => {
        const parsed = result.safeParse(detector);
        if (!parsed.success) throw new Unreadable();
        const observation = observe(parsed.data);
        const order = JSON.stringify([
          observation.file,
          String(observation.line ?? 0).padStart(10, "0"),
          observation.detector,
          observation.fingerprint,
          observation.description,
        ]);
        return { observation, order };
      })
      .sort((a, b) => compare(a.order, b.order))
      .map(({ observation }, index) => ({ ordinal: index + 1, ...observation }));
  } catch (error) {
    // A parent chain deep enough to overflow the schema walk is also unreadable.
    if (error instanceof Unreadable || error instanceof RangeError) return null;
    throw error;
  }
}
