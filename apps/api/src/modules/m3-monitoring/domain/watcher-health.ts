// ADR-023 rules 2.1–2.3: health is derived from the latest poll, never from UI Live state.
import type { WatcherState } from "@chainops/contracts";

export interface WatcherHealthInput {
  readonly previousState: WatcherState;
  readonly paused: boolean;
  readonly permanentError: boolean;
  readonly consecutiveRpcFailures: number;
  readonly hasSuccessfulPoll: boolean;
  readonly lagBlocks: bigint | null;
  readonly lagThresholdBlocks: bigint;
}

/** Pure state selection; caller supplies observations and persists with compare-and-set. */
export function watcherHealth(input: WatcherHealthInput): WatcherState {
  if (input.lagThresholdBlocks < 1n) {
    throw new RangeError("Watcher lag threshold must be positive.");
  }
  if (!Number.isSafeInteger(input.consecutiveRpcFailures) || input.consecutiveRpcFailures < 0) {
    throw new RangeError("Consecutive RPC failures must be a nonnegative safe integer.");
  }
  if (input.lagBlocks !== null && input.lagBlocks < 0n) {
    throw new RangeError("Watcher lag cannot be negative.");
  }
  if (input.paused) return "paused";
  if (input.permanentError) return "error";
  if (input.consecutiveRpcFailures >= 3) return "disconnected";
  if (!input.hasSuccessfulPoll) return "starting";

  // A failed poll must not make a disconnected/lagging watcher look recovered.
  if (input.consecutiveRpcFailures > 0 || input.lagBlocks === null) {
    return input.previousState;
  }
  // Once lagging, recover only at half the threshold to avoid state flapping.
  const threshold =
    input.previousState === "lagging" ? input.lagThresholdBlocks / 2n : input.lagThresholdBlocks;
  return input.lagBlocks > threshold ? "lagging" : "active";
}
