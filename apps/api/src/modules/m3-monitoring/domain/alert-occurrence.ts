import type { AlertState } from "@chainops/contracts";

/** ADR-023 r7: replay is inert; unresolved alerts group; resolved alerts stay as evidence. */
export function occurrenceEffect(
  alreadyProcessed: boolean,
  existingState: AlertState | null,
): "skip" | "group" | "create" {
  if (alreadyProcessed) return "skip";
  return existingState === "open" || existingState === "acknowledged" ? "group" : "create";
}

/** #206 event-volume rules use UTC tumbling windows; the upper boundary is exclusive. */
export function eventWindowStart(blockTime: Date, windowMinutes: number): Date {
  const durationMs = windowMinutes * 60_000;
  return new Date(Math.floor(blockTime.getTime() / durationMs) * durationMs);
}

/** The approved rule means "more than", not "at least"; count and threshold remain exact. */
export function exceedsEventVolume(count: bigint, threshold: bigint): boolean {
  return count > threshold;
}
