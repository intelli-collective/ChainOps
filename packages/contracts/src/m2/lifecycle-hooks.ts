// @provider m2
// @consumers m5 (archive, org delete)
// C-027 / C-029 M2 lifecycle hook (contracts.d.ts §13; ADR-024 rules 2.1-3, 4.2).
import type {
  CallContext,
  DeploymentAttemptId,
  EnvironmentId,
  ProjectId,
  Tx,
} from "../common/index.js";

export interface InFlightAttempt {
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly projectId: ProjectId;
  readonly environmentId: EnvironmentId;
  readonly status: "pending" | "unknown";
}

/**
 * C-027 / C-029 — M2 lifecycle hook for archive / org delete (ADR-024 rules 2.1-3, 4.2).
 * @provider m2  @consumers m5 (archive, org delete)
 * @mode sync inside M5's locked transaction (lock order org → project → module rows).
 */
export interface DeploymentLifecycleHooks {
  hasPendingOrUnknownAttemptsInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly blocked: boolean; readonly attempts: ReadonlyArray<InFlightAttempt> }>;
}
