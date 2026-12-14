// What the project's artifact list and one artifact's summary read and show (M1.5.F02,
// Figma 6290:43883 and 6290:44048).
import {
  type ArtifactKind,
  ARTIFACT_KIND_VALUES,
  type IsoUtcString,
  type RunOutcome,
  RUN_OUTCOME_VALUES,
  type RunStatus,
  RUN_STATUS_VALUES,
} from "@chainops/contracts";
import { statusBadges } from "#ui/status-badge-map";
import type { ArtifactIntegrity } from "./artifacts";

export type ArtifactRun = {
  readonly runNumber: number;
  readonly branch: string;
  readonly commitSha: string | null;
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
};

/** Mirrors `GET /projects/{projectId}/artifacts`; OpenAPI omits its response body. */
export type ProjectArtifactItem = {
  readonly artifactId: string;
  readonly contractName: string;
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly compilerVersion: string;
  readonly createdAt: IsoUtcString;
  readonly run: ArtifactRun & { readonly artifactCount: number };
};
export type ProjectArtifacts = {
  readonly items: readonly ProjectArtifactItem[];
  readonly nextCursor: string | null;
  readonly counts: {
    readonly total: number;
    readonly deployable: number;
    readonly testOnly: number;
  };
  readonly runNumbers: readonly number[];
};

/** Mirrors `GET /projects/{projectId}/artifacts/{artifactId}`. */
export type ArtifactSummary = {
  readonly artifactId: string;
  readonly contractName: string;
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly sha256: string;
  readonly sizeBytes: number;
  readonly compilerVersion: string;
  readonly createdAt: IsoUtcString;
  readonly integrity: ArtifactIntegrity;
  readonly bytecodeBytes: {
    readonly creation: number;
    readonly deployed: number | null;
  } | null;
  readonly run: ArtifactRun;
};

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string" && value !== "";
const count = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const runNumber = (value: unknown): value is number => count(value) && value > 0;
const member = (value: unknown, values: readonly string[]) =>
  typeof value === "string" && values.includes(value);
const time = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value));

const run = (value: unknown): value is Record<string, unknown> =>
  record(value) &&
  runNumber(value["runNumber"]) &&
  typeof value["branch"] === "string" &&
  (value["commitSha"] === null || text(value["commitSha"])) &&
  member(value["status"], RUN_STATUS_VALUES) &&
  (value["outcome"] === null || member(value["outcome"], RUN_OUTCOME_VALUES));

const artifact = (value: unknown): value is Record<string, unknown> =>
  record(value) &&
  text(value["artifactId"]) &&
  text(value["contractName"]) &&
  text(value["sourcePath"]) &&
  member(value["kind"], ARTIFACT_KIND_VALUES) &&
  text(value["compilerVersion"]) &&
  time(value["createdAt"]);

const listItem = (value: unknown): boolean =>
  artifact(value) && run(value["run"]) && count(value["run"]["artifactCount"]);

export function parseProjectArtifacts(value: unknown): ProjectArtifacts {
  const counts = record(value) ? value["counts"] : undefined;
  if (
    !record(value) ||
    !Array.isArray(value["items"]) ||
    !value["items"].every(listItem) ||
    !(value["nextCursor"] === null || text(value["nextCursor"])) ||
    !record(counts) ||
    !count(counts["total"]) ||
    !count(counts["deployable"]) ||
    !count(counts["testOnly"]) ||
    !Array.isArray(value["runNumbers"]) ||
    !value["runNumbers"].every(runNumber)
  ) {
    throw new Error("Unreadable artifacts response");
  }
  return value as ProjectArtifacts;
}

export function parseArtifactSummary(value: unknown): ArtifactSummary {
  const sizes = record(value) ? value["bytecodeBytes"] : undefined;
  if (
    !artifact(value) ||
    !run(value["run"]) ||
    typeof value["sha256"] !== "string" ||
    !/^[0-9a-f]{64}$/.test(value["sha256"]) ||
    !count(value["sizeBytes"]) ||
    !(value["integrity"] === "verified" || value["integrity"] === "failed") ||
    !(
      sizes === null ||
      (record(sizes) &&
        count(sizes["creation"]) &&
        (sizes["deployed"] === null || count(sizes["deployed"])))
    )
  ) {
    throw new Error("Unreadable artifact response");
  }
  return value as unknown as ArtifactSummary;
}

/** Neighbouring rows of the same run, in the order the server sent them. */
export function groupByRun(items: readonly ProjectArtifactItem[]) {
  const groups: { first: ProjectArtifactItem; items: ProjectArtifactItem[] }[] = [];
  for (const item of items) {
    const last = groups.at(-1);
    if (last && last.first.run.runNumber === item.run.runNumber) last.items.push(item);
    else groups.push({ first: item, items: [item] });
  }
  return groups;
}

/** "passed", "test failed", or "running" while the run has no result yet. */
export const runState = (run: ArtifactRun) =>
  (run.outcome === null
    ? statusBadges.runStatus[run.status][0]
    : statusBadges.runOutcome[run.outcome][0]
  ).toLowerCase();

export const shortCommit = (commitSha: string | null) => commitSha?.slice(0, 7) ?? "—";

export const formatBytes = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

/** "26 Oct 2026" (UTC), as in the summary frame. */
export function formatBuilt(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(iso));
}

export const fileName = (sourcePath: string) => sourcePath.slice(sourcePath.lastIndexOf("/") + 1);
