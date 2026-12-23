// Pure rules for the project dashboard (C-034, ADR-027 rule 6, #294 / P-50). No React, no network.
import {
  CONNECTION_STATUS_VALUES,
  DEPLOYMENT_STAGE_VALUES,
  DEPLOYMENT_STATUS_VALUES,
  NETWORK_VALUES,
  REGISTRY_STATUS_VALUES,
  REGISTRY_SYNC_STATUS_VALUES,
  RUN_OUTCOME_VALUES,
  RUN_STATUS_VALUES,
  type ConnectionStatus,
  type DeploymentStage,
  type DeploymentStatus,
  type EnvironmentConnectionStatus,
  type Network,
  type RegistryStatus,
  type RegistrySyncStatus,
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

/** The newest attempt on one environment, whatever its outcome (ADR-027 rule 6.1, M2). */
export type DashboardDeployment = {
  readonly deploymentAttemptId: string;
  readonly environmentId: string;
  readonly contractName: string;
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  /**
   * Empty until the attempt is confirmed; then `sync_pending`, and `registered` once the Registry
   * entry exists or `sync_failed` (Shared-Enums #44). A confirmed attempt is not yet a release
   * while the Registry entry is missing, and the card must say so.
   */
  readonly registrySyncStatus: RegistrySyncStatus | null;
  readonly requestedAt: string;
};

/** The newest Active registry entry on one environment: what is deployed now (ADR-027 rule 3.5). */
export type DashboardRelease = {
  readonly registryEntryId: string;
  /** The attempt that produced this entry: a newer attempt with another ID has not confirmed. */
  readonly deploymentAttemptId: string;
  readonly environmentId: string;
  readonly network: Network;
  readonly contractName: string;
  readonly contractAddress: string;
  readonly confirmedAt: string;
  readonly version: number;
  readonly lifecycle: RegistryStatus;
};

export type DeploymentsSummary = {
  readonly latestDeployments: readonly DashboardDeployment[];
  readonly latestReleases: readonly DashboardRelease[];
};

/**
 * ASSUMPTION: this release builds the sections whose provider exists (pipeline, deployments,
 * recent activity). The API also answers governance and monitoring; they stay unread here until
 * the screen has a card for them (P-51).
 */
export type Dashboard = {
  readonly generatedAt: string;
  readonly pipeline: DashboardSection<PipelineSummary>;
  readonly deployments: DashboardSection<DeploymentsSummary>;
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

function parseDeployment(value: unknown): DashboardDeployment {
  if (!isRecord(value)) throw new UnreadableDashboardError();
  return {
    deploymentAttemptId: text(value.deploymentAttemptId),
    environmentId: text(value.environmentId),
    contractName: text(value.contractName),
    status: oneOf(DEPLOYMENT_STATUS_VALUES, value.status),
    stage: value.stage === null ? null : oneOf(DEPLOYMENT_STAGE_VALUES, value.stage),
    registrySyncStatus:
      value.registrySyncStatus === null
        ? null
        : oneOf(REGISTRY_SYNC_STATUS_VALUES, value.registrySyncStatus),
    requestedAt: text(value.requestedAt),
  };
}

/** `release: null` (an environment with no Active entry) is dropped: no entry, no release. */
function parseReleases(value: unknown): DashboardRelease[] {
  if (!Array.isArray(value)) throw new UnreadableDashboardError();
  return value.flatMap((item): DashboardRelease[] => {
    if (!isRecord(item)) throw new UnreadableDashboardError();
    const release = item.release;
    if (release === null) return [];
    if (!isRecord(release) || !Number.isSafeInteger(release.version)) {
      throw new UnreadableDashboardError();
    }
    return [
      {
        registryEntryId: text(release.registryEntryId),
        deploymentAttemptId: text(release.deploymentAttemptId),
        environmentId: text(release.environmentId),
        network: oneOf(NETWORK_VALUES, release.network),
        contractName: text(release.contractName),
        contractAddress: text(release.contractAddress),
        confirmedAt: text(release.confirmedAt),
        version: release.version as number,
        lifecycle: oneOf(REGISTRY_STATUS_VALUES, release.lifecycle),
      },
    ];
  });
}

function parseDeployments(value: unknown): DeploymentsSummary {
  if (!isRecord(value) || !Array.isArray(value.latestDeploymentPerEnvironment)) {
    throw new UnreadableDashboardError();
  }
  return {
    latestDeployments: value.latestDeploymentPerEnvironment.map(parseDeployment),
    latestReleases: parseReleases(value.latestReleases),
  };
}

/**
 * One section that cannot be read becomes that section's "unavailable" card, like one the API
 * marked unavailable: the page never fails as a whole (ADR-027 rule 6.3). The failure has no
 * correlation ID because it happened here, not on the server.
 */
function parseSection<T>(value: unknown, parseData: (data: unknown) => T): DashboardSection<T> {
  try {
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
  } catch {
    return { status: "unavailable", code: "PLATFORM_INTERNAL_ERROR", correlationId: "" };
  }
}

export function parseDashboard(value: unknown): Dashboard {
  if (!isRecord(value)) throw new UnreadableDashboardError();
  return {
    generatedAt: text(value.generatedAt),
    pipeline: parseSection(value.pipeline, parsePipeline),
    deployments: parseSection(value.deployments, parseDeployments),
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

/** What the cards need from M1's environment list (`EnvironmentView` satisfies it). */
export type DashboardEnvironment = {
  readonly id: string;
  readonly name: string;
  readonly network: Network;
  readonly connectionStatus: EnvironmentConnectionStatus;
};

/** One "Deployed now" card: an environment with its newest attempt and its current release. */
export type EnvironmentCard = {
  readonly environmentId: string;
  readonly name: string;
  readonly network: Network | null;
  /** `null` when the environment list is not available (the card falls back to the network). */
  readonly connectionStatus: EnvironmentConnectionStatus | null;
  readonly latest: DashboardDeployment | null;
  readonly release: DashboardRelease | null;
};

/** Short names for the two networks (Shared-Enums #6); the long form is on the environments page. */
export const networkName: Readonly<Record<Network, string>> = {
  local_hardhat: "Local Hardhat",
  sepolia: "Sepolia",
};

const firstById = <T extends { readonly environmentId: string }>(items: readonly T[]) => {
  const byId = new Map<string, T>();
  for (const item of items) if (!byId.has(item.environmentId)) byId.set(item.environmentId, item);
  return byId;
};

/**
 * One card per environment of the project (M1's list), joined to M2's newest attempt and newest
 * Active release by environment ID. Environments only M2 knows about (the list did not load, or
 * the environment is gone) follow, named after their network. ASSUMPTION: M2 sends one attempt
 * and one release per environment, newest first; if it sends more, the first one wins.
 */
export function environmentCards(
  environments: readonly DashboardEnvironment[] | undefined,
  summary: DeploymentsSummary,
): readonly EnvironmentCard[] {
  const attempts = firstById(summary.latestDeployments);
  const releases = firstById(summary.latestReleases);
  const known = new Set<string>();
  const cards: EnvironmentCard[] = [];
  for (const environment of environments ?? []) {
    known.add(environment.id);
    cards.push({
      environmentId: environment.id,
      name: environment.name,
      network: environment.network,
      connectionStatus: environment.connectionStatus,
      latest: attempts.get(environment.id) ?? null,
      release: releases.get(environment.id) ?? null,
    });
  }
  const orphans = new Set([...attempts.keys(), ...releases.keys()]);
  for (const environmentId of orphans) {
    if (known.has(environmentId)) continue;
    const release = releases.get(environmentId) ?? null;
    cards.push({
      environmentId,
      name: release ? networkName[release.network] : "Environment",
      network: release?.network ?? null,
      connectionStatus: null,
      latest: attempts.get(environmentId) ?? null,
      release,
    });
  }
  return cards;
}

/**
 * The newest attempt, when the card must show it next to (or instead of) the live release: it is
 * not the attempt behind the release, and it either did not confirm or is confirmed with no
 * Registry entry yet (`sync_pending`, `sync_failed`). A confirmed attempt that is `registered` but
 * not Active was superseded or lost to a local network reset; the Registry page explains that, so
 * the card does not repeat it.
 */
export function attemptToShow(card: EnvironmentCard): DashboardDeployment | null {
  const { latest, release } = card;
  if (!latest || latest.deploymentAttemptId === release?.deploymentAttemptId) return null;
  if (latest.status === "confirmed" && latest.registrySyncStatus === "registered") return null;
  return latest;
}

/** A confirmed attempt whose Registry entry is missing: confirmed on the network, not a release yet. */
export const isWaitingForRegistry = (attempt: DashboardDeployment): boolean =>
  attempt.status === "confirmed" &&
  (attempt.registrySyncStatus === "sync_pending" || attempt.registrySyncStatus === "sync_failed");

/** What an environment says when its only confirmed deployment has no Registry entry (Shared-Enums #44). */
export const registryWaitLine = (attempt: DashboardDeployment): string =>
  attempt.registrySyncStatus === "sync_failed"
    ? "Confirmed on the network; the Registry write failed"
    : "Confirmed on the network; the Registry entry is not written yet";

/** "Escrow v3": the system-assigned family version (Gate1 OQ-26). */
export const contractLabel = (name: string, version: number): string => `${name} v${version}`;

/** "0x7b6e…2d44": enough to recognise an address, the full one is on the registry page. */
export const shortAddress = (address: string): string =>
  address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;

/** "Oct 22, 2026", in UTC like every other time on screen (ADR-005). */
export function formatConfirmedDay(timestamp: string): string {
  const time = Date.parse(timestamp);
  if (!Number.isFinite(time)) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(time);
}

/** The newest attempt of the whole project, for the health row. */
export function newestAttempt(summary: DeploymentsSummary): DashboardDeployment | undefined {
  return summary.latestDeployments.reduce<DashboardDeployment | undefined>(
    (newest, attempt) =>
      newest === undefined || Date.parse(attempt.requestedAt) > Date.parse(newest.requestedAt)
        ? attempt
        : newest,
    undefined,
  );
}
