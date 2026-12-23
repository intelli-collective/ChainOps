// Pure rules for the project dashboard (C-034, ADR-027 rule 6, #294 / P-50). No React, no network.
import {
  CONNECTION_STATUS_VALUES,
  RUN_OUTCOME_VALUES,
  RUN_STATUS_VALUES,
  type ConnectionStatus,
  type RunOutcome,
  type RunStatus,
} from "@chainops/contracts";
import { parseAuditPage, type AuditItem } from "../audit/audit";

/** ADR-027 rule 6.3: a section that failed answers on its own, with a code and a reference. */
export type DashboardSection<T> =
  | { readonly status: "ok"; readonly data: T }
  | { readonly status: "unavailable"; readonly code: string; readonly correlationId: string };

export type DashboardRun = {
  readonly runNumber: number;
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
  readonly branch: string;
  readonly commitSha: string | null;
  readonly createdAt: string;
};

export type DashboardSource = {
  readonly repoFullName: string;
  readonly defaultBranch: string;
  readonly releaseBranch: string;
  readonly status: ConnectionStatus;
  readonly installationStatus: ConnectionStatus;
};

export type PipelineSummary = {
  readonly latestRuns: readonly DashboardRun[];
  readonly source: DashboardSource | null;
};

/**
 * ASSUMPTION: this release builds only the sections whose provider exists (pipeline, recent
 * activity). The API also answers governance, deployments and monitoring; they stay unread here
 * until the screen has a card for them (P-51 and the deployments part of #294).
 */
export type Dashboard = {
  readonly generatedAt: string;
  readonly pipeline: DashboardSection<PipelineSummary>;
  readonly recentActivity: DashboardSection<readonly AuditItem[]>;
};

/** The response is not the shape this screen reads; the screen shows its error state. */
export class UnreadableDashboardError extends Error {
  constructor() {
    super("The dashboard response could not be read.");
    this.name = "UnreadableDashboardError";
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => {
  if (typeof value !== "string") throw new UnreadableDashboardError();
  return value;
};
const textOrNull = (value: unknown): string | null => (typeof value === "string" ? value : null);
const oneOf = <T extends string>(values: readonly T[], value: unknown): T => {
  const found = values.find((candidate) => candidate === value);
  if (found === undefined) throw new UnreadableDashboardError();
  return found;
};

function parseRun(value: unknown): DashboardRun {
  if (!isRecord(value) || !Number.isSafeInteger(value.runNumber)) {
    throw new UnreadableDashboardError();
  }
  return {
    runNumber: value.runNumber as number,
    status: oneOf(RUN_STATUS_VALUES, value.status),
    outcome: value.outcome === null ? null : oneOf(RUN_OUTCOME_VALUES, value.outcome),
    branch: text(value.branch),
    commitSha: textOrNull(value.commitSha),
    createdAt: text(value.createdAt),
  };
}

function parseSource(value: unknown): DashboardSource | null {
  if (value === null) return null;
  if (!isRecord(value)) throw new UnreadableDashboardError();
  return {
    repoFullName: text(value.repoFullName),
    defaultBranch: text(value.defaultBranch),
    releaseBranch: text(value.releaseBranch),
    status: oneOf(CONNECTION_STATUS_VALUES, value.status),
    installationStatus: oneOf(CONNECTION_STATUS_VALUES, value.installationStatus),
  };
}

function parsePipeline(value: unknown): PipelineSummary {
  if (!isRecord(value) || !Array.isArray(value.latestRuns)) throw new UnreadableDashboardError();
  return { latestRuns: value.latestRuns.map(parseRun), source: parseSource(value.source) };
}

function parseSection<T>(value: unknown, parseData: (data: unknown) => T): DashboardSection<T> {
  if (!isRecord(value)) throw new UnreadableDashboardError();
  if (value.status === "ok") return { status: "ok", data: parseData(value.data) };
  if (value.status === "unavailable") {
    return {
      status: "unavailable",
      code: text(value.code),
      correlationId: textOrNull(value.correlationId) ?? "",
    };
  }
  throw new UnreadableDashboardError();
}

export function parseDashboard(value: unknown): Dashboard {
  if (!isRecord(value)) throw new UnreadableDashboardError();
  return {
    generatedAt: text(value.generatedAt),
    pipeline: parseSection(value.pipeline, parsePipeline),
    recentActivity: parseSection(value.recentActivity, (data) => {
      if (!Array.isArray(data)) throw new UnreadableDashboardError();
      // The audit screen's parser: same item shape, one place that reads it.
      return parseAuditPage({ items: data, nextCursor: null }).items;
    }),
  };
}

/** The section's own refusal for a member without `audit.view` (Error-Codes: ROLE_INSUFFICIENT). */
export const isForbiddenCode = (code: string): boolean => code === "M5_FORBIDDEN";

export const shortCommit = (commitSha: string | null): string => commitSha?.slice(0, 7) ?? "—";

/** "Oct 27", in UTC like every other time on screen (ADR-005). */
export function formatRunDay(timestamp: string): string {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(time);
}

/** Counts over the runs the API sent (the latest five), not over the whole history. */
export function runCounts(runs: readonly DashboardRun[]): { running: number; queued: number } {
  return {
    running: runs.filter((run) => run.status === "running").length,
    queued: runs.filter((run) => run.status === "queued").length,
  };
}

/** Runs that are not finished, newest first as sent: what is happening now. */
export const activeRuns = (runs: readonly DashboardRun[]): readonly DashboardRun[] =>
  runs.filter((run) => run.status !== "finished");

/** The newest run that has finished: its outcome is the pipeline's latest result. */
export const latestFinishedRun = (runs: readonly DashboardRun[]): DashboardRun | undefined =>
  runs.find((run) => run.status === "finished");

/** The line under the project name: "owner/repo · main", or `null` with no repository. */
export function repositoryLine(source: DashboardSource | null, framework?: string): string | null {
  if (source === null) return null;
  return [source.repoFullName, framework, source.releaseBranch].filter(Boolean).join(" · ");
}
