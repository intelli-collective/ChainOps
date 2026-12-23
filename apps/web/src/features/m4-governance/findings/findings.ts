import type { operations } from "@chainops/api-client";

export type RunScan =
  operations["RunScanController_get"]["responses"][200]["content"]["application/json"]["scan"];
export type ScanFindingsPage =
  operations["RunScanController_findings"]["responses"][200]["content"]["application/json"];
export type ScanFinding = ScanFindingsPage["items"][number];
type Severity = ScanFinding["severity"];

export const severityOrder: readonly Severity[] = [
  "high",
  "medium",
  "low",
  "informational",
  "optimization",
];

export const severityLabels: Record<Severity, string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
  informational: "Informational",
  optimization: "Optimization",
};

export const failureLabels = {
  timeout: "Slither ran out of time",
  tool_error: "Slither reported an error",
  unreadable_output: "Slither's output could not be read",
} as const;

type Counts = NonNullable<RunScan>["findingCounts"];

export const totalFindings = (counts: Counts) =>
  severityOrder.reduce((sum, severity) => sum + counts[severity], 0);

/** "0 High · 0 Medium · 2 Low" (Figma 6290:41116). The other two severities follow below it. */
export const headline = (counts: Counts) =>
  (["high", "medium", "low"] as const).map((s) => `${counts[s]} ${severityLabels[s]}`);

export const otherCounts = (counts: Counts) =>
  (["informational", "optimization"] as const).map((s) => `${counts[s]} ${severityLabels[s]}`);

export type ScanView =
  | { kind: "not-started" }
  | { kind: "running" }
  | { kind: "failed"; reason: string }
  | { kind: "clean" }
  | { kind: "findings"; total: number };

/** A missing scan is never a clean scan, and a failed scan is never shown as zero findings. */
export function scanView(scan: RunScan): ScanView {
  if (scan === null) return { kind: "not-started" };
  if (scan.status === "running") return { kind: "running" };
  if (scan.status === "failed") {
    return {
      kind: "failed",
      reason: scan.failureReason ? failureLabels[scan.failureReason] : "The scan failed",
    };
  }
  const total = totalFindings(scan.findingCounts);
  return total === 0 ? { kind: "clean" } : { kind: "findings", total };
}

export function locationLabel(item: Pick<ScanFinding, "file" | "line">): string | null {
  if (item.file === null) return null;
  const name = item.file.split("/").at(-1) ?? item.file;
  return item.line === null ? name : `${name}:${item.line}`;
}
