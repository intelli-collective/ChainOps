import {
  STAGE_NAME_VALUES,
  type RunOutcome,
  type RunStatus,
  type StageName,
  type StageStatus,
} from "@chainops/contracts";

export const STAGE_ORDER = STAGE_NAME_VALUES;

export interface RunState {
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
}

/** SM-1. Finishing after Cleanup preserves the outcome already recorded. */
export function canTransitionRun(from: RunState, to: RunState): boolean {
  switch (from.status) {
    case "queued":
      return (
        from.outcome === null &&
        ((to.status === "running" && to.outcome === null) ||
          (to.status === "finished" && to.outcome === "cancelled"))
      );
    case "running":
      return from.outcome === null
        ? to.status === "running" && to.outcome !== null
        : to.status === "finished" && to.outcome === from.outcome;
    case "finished":
      return false;
  }
}

/** SM-2. During queued cancellation the stages are skipped before the run is finished. */
export function canTransitionStage(
  run: RunState,
  name: StageName,
  from: StageStatus,
  to: StageStatus,
): boolean {
  if (run.status === "finished") return false;
  if (run.status === "queued") {
    return run.outcome === null && from === "pending" && to === "skipped";
  }
  if (name === "cleanup") {
    return (
      run.outcome !== null &&
      ((from === "pending" && to === "running") ||
        (from === "running" && (to === "passed" || to === "failed")))
    );
  }
  if (from === "pending") {
    return (
      (run.outcome === null && to === "running") ||
      (run.outcome !== null && run.outcome !== "passed" && to === "skipped")
    );
  }
  return from === "running" && (to === "passed" || to === "failed" || to === "cancelled");
}
