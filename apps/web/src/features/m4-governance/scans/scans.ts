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
export type FindingTracking = NonNullable<
  operations["ProjectScansController_finding"]["responses"][200]["content"]["application/json"]["tracking"]
>;
export type ScanPolicy = NonNullable<
  operations["ProjectScansController_policy"]["responses"][200]["content"]["application/json"]["policy"]
>;
export type ScanComparison =
  operations["ProjectScansController_comparison"]["responses"][200]["content"]["application/json"]["comparison"];
export type PolicyFilter = "all" | NonNullable<ProjectScan["policy"]>["decision"] | "not_evaluated";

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

export const historyLabels: Record<FindingTracking["history"][number]["event"], string> = {
  first_seen: "First detected",
  still_present: "Still present",
  fixed: "Fixed",
  reappeared: "Came back",
};

export const scanRefLabel = (ref: FindingTracking["firstSeen"]) =>
  ref.runNumber === null ? "a run" : `run #${ref.runNumber}`;

/** The second line of the state block (Figma 6290:41393). */
export function presenceSummary(tracking: FindingTracking): string {
  if (tracking.fixedIn) {
    return `Fixed in ${scanRefLabel(tracking.fixedIn)} · last reported in ${scanRefLabel(tracking.lastSeen)}`;
  }
  const latest = scanRefLabel(tracking.lastSeen);
  return tracking.presence === "new"
    ? `New in the latest main scan, ${latest}`
    : `Still present in the latest main scan, ${latest}`;
}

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

export const policyFilters: readonly [PolicyFilter, string][] = [
  ["all", "All policy results"],
  ["blocked", "Blocked"],
  ["review_required", "Review required"],
  ["allowed", "Allowed"],
  ["not_evaluated", "Not evaluated"],
];

/**
 * Distinct findings added and fixed against the previous succeeded scan of the branch. A scan with
 * no comparison says why it has none; it is never shown as "no changes".
 */
export function changesLabel(scan: ProjectScan): string {
  if (scan.changes) return `${scan.changes.added} new · ${scan.changes.fixed} fixed`;
  return scan.status === "succeeded" ? "Nothing to compare" : "—";
}

/** The identifier the finding page and lists show: detector and the start of its fingerprint. */
export const findingId = (finding: { detector: string; fingerprint: string }) =>
  `${finding.detector} · ${finding.fingerprint.slice(0, 8)}`;

export const notComparableLabels = {
  scan_not_succeeded: "This scan did not complete, so it cannot be compared.",
  no_baseline: "There is no earlier succeeded scan on this branch to compare with.",
  fingerprint_version_changed:
    "The earlier scan identifies findings differently, so the two cannot be matched.",
} as const;

export const caveatLabels = {
  slither_version_changed:
    "Slither was updated between the two scans. A new or fixed finding may come from the tool, not the code.",
} as const;

export const triggerLabels = { stage: "Policy stage", reevaluation: "Re-evaluation" } as const;

export const ruleLabel = (rule: NonNullable<ScanPolicy["current"]["rules"]>[number]) =>
  rule.kind === "block"
    ? `Block ${severityLabels[rule.severity].toLowerCase()} findings`
    : `Require review for ${severityLabels[rule.severity].toLowerCase()} findings`;
