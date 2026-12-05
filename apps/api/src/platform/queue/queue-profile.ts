import type { QueueName } from "@chainops/contracts";

export type QueueProfile = "standard" | "neon";
export const queueSchema = "pgboss";
export const hourlySweepSeconds = 3_600;
const daySeconds = 86_400;

export function readQueueProfile(
  connectionString: string,
  value = process.env.DB_PROFILE ?? "standard",
): QueueProfile {
  if (value !== "standard" && value !== "neon") throw new Error("Invalid DB_PROFILE");

  // ASSUMPTION: a direct Neon database endpoint ends in .neon.tech (ADR-008 rule 11a).
  if (value === "standard" && new URL(connectionString).hostname.endsWith(".neon.tech")) {
    throw new Error("Neon connections require DB_PROFILE=neon");
  }
  return value;
}

export function queueTimers(profile: QueueProfile) {
  const interval = profile === "neon" ? hourlySweepSeconds : 60;
  return {
    superviseIntervalSeconds: interval,
    monitorIntervalSeconds: interval,
    queueCacheIntervalSeconds: interval,
    maintenanceIntervalSeconds: daySeconds,
    instanceHeartbeatSeconds: profile === "neon" ? hourlySweepSeconds : 30,
    flowIntervalSeconds: profile === "neon" ? hourlySweepSeconds : 5,
    bamIntervalSeconds: interval,
  };
}

export function pollSeconds(queue: QueueName, profile: QueueProfile): number {
  const override = process.env.CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS;
  if (override !== undefined) {
    const seconds = Number(override);
    if (!Number.isSafeInteger(seconds) || seconds < 1) {
      throw new Error("Invalid CHAINOPS_QUEUE_BACKSTOP_POLL_SECONDS");
    }
    return seconds;
  }
  if (profile === "neon") return daySeconds;
  return queue.startsWith("m1.") || queue.startsWith("m2.") ? 2 : 5;
}
