import type { WatcherState } from "@chainops/contracts";

export type ThroughputBucket = {
  readonly hour: string;
  readonly series: Readonly<Record<string, number>>;
};
export type MonitoredContract = {
  readonly watcherId: string;
  readonly contractName: string;
  readonly contractAddress: string;
  readonly chainId: string;
  readonly eventCount: number;
  readonly lastIndexedBlock: string | null;
  readonly state: WatcherState;
};
export type OverviewSummary = {
  readonly networks: readonly string[];
  readonly chainId: string | null;
  readonly watchers: {
    readonly healthy: number;
    readonly total: number;
    readonly lagging: number;
    readonly disconnected: number;
    readonly errors: number;
  };
  readonly eventsIndexed24h: number;
  readonly lastIndexedBlock: string | null;
  readonly synced: boolean;
  readonly throughput: readonly ThroughputBucket[];
  readonly monitoredContracts: readonly MonitoredContract[];
  readonly monitoredContractsTotal: number;
};

export const networkName = (chainId: string) =>
  ({ "31337": "Local Hardhat", "11155111": "Sepolia" })[chainId] ?? `Chain ${chainId}`;
export const shortAddress = (value: string) => `${value.slice(0, 6)}…${value.slice(-4)}`;
export const hourLabel = (hour: string) => hour.slice(11, 16);
export const lastSeenLabel = (hour: string) => hour.slice(0, 16).replace("T", " ");

export function watcherHealthSummary(watchers: OverviewSummary["watchers"]) {
  if (watchers.total === 0) return "No watchers configured";
  const notes: string[] = [];
  if (watchers.lagging) notes.push(`${watchers.lagging} lagging`);
  if (watchers.disconnected) notes.push(`${watchers.disconnected} disconnected`);
  if (watchers.errors) notes.push(`${watchers.errors} needs attention`);
  // Paused/starting watchers have no counter of their own; they are whatever total doesn't
  // account for, and must not be folded into "All watchers healthy" (ADR-023 WatcherState #45).
  const other =
    watchers.total - watchers.healthy - watchers.lagging - watchers.disconnected - watchers.errors;
  if (other > 0) notes.push(`${other} paused or starting`);
  return notes.length ? notes.join(" · ") : "All watchers healthy";
}

/** The series keys present across every bucket, in first-seen order (stable legend/bar order). */
export function throughputSeries(buckets: readonly ThroughputBucket[]): readonly string[] {
  const seen = new Set<string>();
  for (const bucket of buckets) for (const key of Object.keys(bucket.series)) seen.add(key);
  return [...seen];
}

export function throughputTotal(buckets: readonly ThroughputBucket[]): number {
  return buckets.reduce(
    (sum, bucket) => sum + Object.values(bucket.series).reduce((s, n) => s + n, 0),
    0,
  );
}

export function throughputMax(buckets: readonly ThroughputBucket[]): number {
  return buckets.reduce((max, bucket) => Math.max(max, ...Object.values(bucket.series), 0), 0);
}

/** Y-axis tick values for the throughput chart, top (max) to bottom (0), matching the bar heights' scale. */
export function throughputAxisTicks(max: number): readonly number[] {
  if (max <= 0) return [0];
  const steps = 3;
  return Array.from({ length: steps + 1 }, (_, i) => Math.round((max * (steps - i)) / steps));
}
