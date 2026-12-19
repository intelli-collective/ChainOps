import { z } from "zod";

export const SLITHER_OUTPUT_MAX_BYTES = 20 * 1024 * 1024;
const MAX_DEPTH = 64;
const MAX_DELIMITERS = 250_000;

const severity = {
  High: "high",
  Medium: "medium",
  Low: "low",
  Informational: "informational",
  Optimization: "optimization",
} as const;
const detector = z.looseObject({
  check: z.string().refine((value) => /[^\p{White_Space}]/u.test(value)),
  impact: z.enum(["High", "Medium", "Low", "Informational", "Optimization"]),
});
const envelope = z.object({ success: z.boolean(), error: z.unknown(), results: z.unknown() });
const detectorResults = z.object({ detectors: z.array(detector) });

export type SlitherDetector = z.infer<typeof detector>;

export function countDetectors(detectors: readonly SlitherDetector[]) {
  const counts = { high: 0, medium: 0, low: 0, informational: 0, optimization: 0 };
  for (const { impact } of detectors) counts[severity[impact]] += 1;
  return counts;
}

// Bound nesting and the number of structural tokens before allocating a parsed object graph.
function withinJsonLimits(json: string): boolean {
  let inString = false;
  let escaped = false;
  let depth = 0;
  let delimiters = 0;
  for (const char of json) {
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
    } else if (char === '"') {
      inString = true;
    } else if ("{}[],:".includes(char)) {
      if (char === "{" || char === "[") depth++;
      if (char === "}" || char === "]") depth--;
      if (++delimiters > MAX_DELIMITERS || depth > MAX_DEPTH) return false;
    }
  }
  return true;
}

type SlitherOutput =
  { detectors: readonly SlitherDetector[] } | { failureReason: "tool_error" | "unreadable_output" };

export function readSlitherOutput(bytes: Uint8Array, exitCode: number): SlitherOutput {
  const unreadable = { failureReason: "unreadable_output" } as const;
  if (bytes.byteLength > SLITHER_OUTPUT_MAX_BYTES) return unreadable;
  let input: unknown;
  try {
    const json = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    if (!withinJsonLimits(json)) return unreadable;
    input = JSON.parse(json);
  } catch {
    return unreadable;
  }

  const output = envelope.safeParse(input);
  if (!output.success) return unreadable;
  const { success, error, results } = output.data;
  if (!success) return { failureReason: "tool_error" };
  if (error !== null) return unreadable;
  const parsed = detectorResults.safeParse(results);
  if (parsed.success) return parsed.data;

  // Slither 0.11.6 omits the detectors key when there are zero findings. Exit 0 and an empty result
  // are not enough: a forged build-info with no contracts gives the same (experiment, #207 D5). The
  // console summary M1 asks for must say that at least one contract was analysed and nothing found.
  if (exitCode === 0 && analysedAtLeastOneContractWithoutFindings(results))
    return { detectors: [] };
  return unreadable;
}

const SUMMARY = /analyzed \((\d+) contracts? with (\d+) detectors?\), 0 result\(s\) found/;

/**
 * ASSUMPTION: with `--json-types detectors,console` a clean 0.11.6 run has `results.console`
 * `{ stdout, stderr }` and the summary line in one of them. If a Slither update moves it, clean
 * scans fail as unreadable output (fail closed), they are never stored as clean.
 */
function analysedAtLeastOneContractWithoutFindings(results: unknown): boolean {
  if (typeof results !== "object" || results === null || Array.isArray(results)) return false;
  const keys = Object.keys(results);
  if (keys.length !== 1 || keys[0] !== "console") return false;
  const parsed = z
    .object({ stdout: z.string().max(65_536), stderr: z.string().max(65_536) })
    .safeParse((results as { console: unknown }).console);
  if (!parsed.success) return false;
  const match = SUMMARY.exec(`${parsed.data.stdout}\n${parsed.data.stderr}`);
  return match !== null && Number(match[1]) >= 1 && Number(match[2]) >= 1;
}
