// Pure rules and parsers for the Contract Registry screens (M2.4.F01/F02, #244).
import type {
  Address,
  ArtifactId,
  BlockHash,
  DeploymentAttemptId,
  EnvironmentId,
  Network,
  ProjectId,
  RegistryEntryId,
  RegistryStatus,
  RunId,
  TxHash,
} from "@chainops/contracts";
import type { ErrorMessageTable } from "#api/error-display";

export interface LinkedReleaseSummary {
  readonly runNumber: number;
  readonly commitSha: string | null;
}

/** C-025 / DEC-M2-013: M3's exact state name, or no watcher. `null` on the item = M3 unreadable. */
export type WatcherDisplay =
  | { readonly kind: "state"; readonly state: string; readonly pauseReason: string | null }
  | { readonly kind: "not_monitored" };

export function watcherLabel(watcher: WatcherDisplay | null): string {
  if (watcher === null) return "Unavailable";
  if (watcher.kind === "not_monitored") return "Not monitored";
  const state = watcher.state.charAt(0).toUpperCase() + watcher.state.slice(1);
  return watcher.pauseReason ? `${state} (${watcher.pauseReason.replaceAll("_", " ")})` : state;
}

export interface RegistryListItem {
  readonly id: RegistryEntryId;
  readonly projectId: ProjectId;
  readonly deploymentId: DeploymentAttemptId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly chainId: string;
  readonly contractName: string;
  readonly version: number;
  readonly address: Address;
  readonly status: RegistryStatus;
  readonly registeredAt: string;
  readonly linkedRelease: LinkedReleaseSummary | null;
  readonly watcher: WatcherDisplay | null;
}

export interface RegistryEntryDetail extends RegistryListItem {
  readonly txHash: TxHash;
  readonly deployBlockNumber: string;
  readonly deployBlockHash: BlockHash;
  readonly confirmedAt: string;
  readonly supersededByEntryId: RegistryEntryId | null;
  readonly supersededAt: string | null;
  readonly resetDetectedAt: string | null;
  readonly abi: ReadonlyArray<Record<string, unknown>> | null;
  readonly compilerVersion: string | null;
}

export interface RegistryPage {
  readonly items: ReadonlyArray<RegistryListItem>;
  readonly nextCursor: string | null;
}

export const REGISTRY_ERROR_MESSAGES: ErrorMessageTable = {
  PLATFORM_NOT_FOUND: "Registry entry or project not found.",
};

export class UnreadableRegistryError extends Error {
  constructor() {
    super("Unreadable registry response");
    this.name = "UnreadableRegistryError";
  }
}

const NETWORKS = ["local_hardhat", "sepolia"] as const;
const STATUSES = ["active", "superseded", "local_network_reset"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseLinkedRelease(value: unknown): LinkedReleaseSummary | null {
  if (value === null || value === undefined) return null;
  if (
    !isRecord(value) ||
    typeof value["runNumber"] !== "number" ||
    !(value["commitSha"] === null || typeof value["commitSha"] === "string")
  ) {
    throw new UnreadableRegistryError();
  }
  return { runNumber: value["runNumber"], commitSha: value["commitSha"] };
}

function parseWatcher(value: unknown): WatcherDisplay | null {
  if (value === null || value === undefined) return null;
  if (isRecord(value) && value["kind"] === "not_monitored") return { kind: "not_monitored" };
  if (
    isRecord(value) &&
    value["kind"] === "state" &&
    typeof value["state"] === "string" &&
    (value["pauseReason"] === null || typeof value["pauseReason"] === "string")
  ) {
    return { kind: "state", state: value["state"], pauseReason: value["pauseReason"] };
  }
  throw new UnreadableRegistryError();
}

function parseListItem(value: unknown): RegistryListItem {
  if (
    !isRecord(value) ||
    typeof value["id"] !== "string" ||
    typeof value["projectId"] !== "string" ||
    typeof value["deploymentId"] !== "string" ||
    typeof value["runId"] !== "string" ||
    typeof value["artifactId"] !== "string" ||
    typeof value["environmentId"] !== "string" ||
    !NETWORKS.includes(value["network"] as Network) ||
    typeof value["chainId"] !== "string" ||
    typeof value["contractName"] !== "string" ||
    typeof value["version"] !== "number" ||
    typeof value["address"] !== "string" ||
    !STATUSES.includes(value["status"] as RegistryStatus) ||
    typeof value["registeredAt"] !== "string"
  ) {
    throw new UnreadableRegistryError();
  }
  return {
    id: value["id"] as RegistryEntryId,
    projectId: value["projectId"] as ProjectId,
    deploymentId: value["deploymentId"] as DeploymentAttemptId,
    runId: value["runId"] as RunId,
    artifactId: value["artifactId"] as ArtifactId,
    environmentId: value["environmentId"] as EnvironmentId,
    network: value["network"] as Network,
    chainId: value["chainId"],
    contractName: value["contractName"],
    version: value["version"],
    address: value["address"] as Address,
    status: value["status"] as RegistryStatus,
    registeredAt: value["registeredAt"],
    linkedRelease: parseLinkedRelease(value["linkedRelease"]),
    watcher: parseWatcher(value["watcher"]),
  };
}

export function parseRegistryPage(value: unknown): RegistryPage {
  if (
    !isRecord(value) ||
    !Array.isArray(value["items"]) ||
    !(value["nextCursor"] === null || typeof value["nextCursor"] === "string")
  ) {
    throw new UnreadableRegistryError();
  }
  return {
    items: value["items"].map(parseListItem),
    nextCursor: value["nextCursor"],
  };
}

export function parseRegistryEntryDetail(value: unknown): RegistryEntryDetail {
  const base = parseListItem(value);
  const raw = value as Record<string, unknown>;
  if (
    typeof raw["txHash"] !== "string" ||
    typeof raw["deployBlockNumber"] !== "string" ||
    typeof raw["deployBlockHash"] !== "string" ||
    typeof raw["confirmedAt"] !== "string" ||
    !(raw["supersededByEntryId"] === null || typeof raw["supersededByEntryId"] === "string") ||
    !(raw["supersededAt"] === null || typeof raw["supersededAt"] === "string") ||
    !(raw["resetDetectedAt"] === null || typeof raw["resetDetectedAt"] === "string") ||
    !(raw["abi"] === null || Array.isArray(raw["abi"])) ||
    !(raw["compilerVersion"] === null || typeof raw["compilerVersion"] === "string")
  ) {
    throw new UnreadableRegistryError();
  }
  return {
    ...base,
    txHash: raw["txHash"] as TxHash,
    deployBlockNumber: raw["deployBlockNumber"],
    deployBlockHash: raw["deployBlockHash"] as BlockHash,
    confirmedAt: raw["confirmedAt"],
    supersededByEntryId: raw["supersededByEntryId"] as RegistryEntryId | null,
    supersededAt: raw["supersededAt"],
    resetDetectedAt: raw["resetDetectedAt"],
    abi: raw["abi"] as ReadonlyArray<Record<string, unknown>> | null,
    compilerVersion: raw["compilerVersion"],
  };
}

export function networkLabel(network: Network): string {
  return network === "sepolia" ? "Sepolia" : "Local Hardhat";
}

export function shortHex(value: string, head = 6, tail = 4): string {
  if (tail === 0) return value.slice(0, head);
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export function formatUtcTimestamp(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return "";
  const date = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(ts);
  const time = new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(ts);
  return `${date} · ${time} UTC`;
}

export type RegistrySort = "newest" | "oldest" | "name_asc" | "name_desc";

export const REGISTRY_SORT_OPTIONS: ReadonlyArray<{
  readonly value: RegistrySort;
  readonly label: string;
}> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
];

function byDate(a: RegistryListItem, b: RegistryListItem): number {
  return Date.parse(a.registeredAt) - Date.parse(b.registeredAt) || a.version - b.version;
}

/** Sort the loaded entries. Name sorts keep one contract's versions together, newest version first. */
export function sortRegistryItems(
  items: ReadonlyArray<RegistryListItem>,
  sort: RegistrySort,
): ReadonlyArray<RegistryListItem> {
  const copy = [...items];
  if (sort === "oldest") return copy.sort(byDate);
  if (sort === "newest") return copy.sort((a, b) => byDate(b, a));
  const dir = sort === "name_asc" ? 1 : -1;
  return copy.sort(
    (a, b) => dir * a.contractName.localeCompare(b.contractName, "en") || byDate(b, a),
  );
}

/** ADR-025 r7.1: a family is (project, environment, contract name). Newest version first. */
export function familyVersions<T extends RegistryListItem>(
  items: ReadonlyArray<T>,
  entry: RegistryListItem,
): ReadonlyArray<T> {
  return items
    .filter((i) => i.environmentId === entry.environmentId && i.contractName === entry.contractName)
    .sort((a, b) => b.version - a.version);
}

/** The newest version of a family that is not reset (ADR-025 r5.4); the screen marks it "Latest". */
export function latestVersionId(versions: ReadonlyArray<RegistryListItem>): RegistryEntryId | null {
  return versions.find((v) => v.status !== "local_network_reset")?.id ?? null;
}
