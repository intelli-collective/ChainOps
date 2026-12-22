import type { operations } from "@chainops/api-client";
import { links, type ProjectId, type ScanId } from "@chainops/contracts";
import { failureLabels, locationLabel, severityLabels, severityOrder } from "../findings/findings";

export type ScansPage =
  operations["ProjectScansController_list"]["responses"][200]["content"]["application/json"];
export type ProjectScan = ScansPage["items"][number];
export type ScanFindingsPage =
  operations["ProjectScansController_findings"]["responses"][200]["content"]["application/json"];
export type ScanFinding = ScanFindingsPage["items"][number];
export type FindingSeverity = ScanFinding["severity"];
export type ScanStatus = ProjectScan["status"];

export { failureLabels, locationLabel, severityLabels, severityOrder };

/** "1 H · 2 M · 5 L" (Figma 6290:44645). Informational and optimization stay on the detail page. */
export function countsLabel(scan: ProjectScan): string {
  if (scan.status !== "succeeded") return "—";
  const { high, medium, low } = scan.findingCounts;
  return `${high} H · ${medium} M · ${low} L`;
}

export function otherCountsLabel(scan: ProjectScan): string {
  const { informational, optimization } = scan.findingCounts;
  return `${informational} Informational · ${optimization} Optimization`;
}

export const total = (scan: ProjectScan) =>
  severityOrder.reduce((sum, severity) => sum + scan.findingCounts[severity], 0);

export const revision = (scan: ProjectScan) => `${scan.commitSha.slice(0, 7)} · ${scan.branch}`;

export const runLabel = (scan: ProjectScan) =>
  scan.runNumber === null ? "Run" : `Run #${scan.runNumber}`;

export const scanHref = (orgSlug: string, projectId: string, scanId: string) =>
  links.scan(orgSlug, projectId as ProjectId, scanId as ScanId);

/** The finding page has no entry in links.ts (a contracts file); it hangs off the scan link. */
export const findingHref = (orgSlug: string, projectId: string, scanId: string, ordinal: number) =>
  `${scanHref(orgSlug, projectId, scanId)}/findings/${ordinal}`;

export const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export type ScanBody =
  | { kind: "running" }
  | { kind: "failed"; reason: string }
  | { kind: "clean" }
  | { kind: "findings"; total: number };

/** A failed scan is never shown as zero findings. */
export function scanBody(scan: ProjectScan): ScanBody {
  if (scan.status === "running") return { kind: "running" };
  if (scan.status === "failed") {
    return {
      kind: "failed",
      reason: scan.failureReason ? failureLabels[scan.failureReason] : "The scan failed",
    };
  }
  const count = total(scan);
  return count === 0 ? { kind: "clean" } : { kind: "findings", total: count };
}
