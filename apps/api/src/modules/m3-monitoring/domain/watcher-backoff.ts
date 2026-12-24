// LATER-M3-002 (DEC-M3-005): exponential backoff once a watcher is disconnected, 2 s -> 5 min cap.
const BACKOFF_BASE_MS = 2_000;
const BACKOFF_CAP_MS = 300_000;
/** Max failed retries before a retrying incident is shown as Error again (LATER-M3-002). */
export const WATCHER_FAILURE_MAX_RETRIES = 10;

/**
 * `attempt` counts backed-off retries from 1 (the first retry after the watcher
 * is already disconnected). Earlier failures use the normal poll interval, not this.
 */
export function backoffDelayMs(attempt: number): number {
  if (!Number.isSafeInteger(attempt) || attempt < 1) {
    throw new RangeError("Backoff attempt must be a positive safe integer.");
  }
  return Math.min(BACKOFF_BASE_MS * 2 ** (attempt - 1), BACKOFF_CAP_MS);
}

/** Pure status selection for a watcher failure incident (SM-11, D-STATE-006). */
export function failureIncidentStatus(retryCount: bigint): "error" | "retrying" {
  if (retryCount < 0n) throw new RangeError("Retry count cannot be negative.");
  if (retryCount === 0n) return "error";
  return retryCount >= BigInt(WATCHER_FAILURE_MAX_RETRIES) ? "error" : "retrying";
}
