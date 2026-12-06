// Stand-in for M2's C-027 / C-029 lifecycle hooks (TST-10, TST-11; ADR-024 rules 2.1-3, 4.2).
// In memory only: tests seed in-flight (pending/unknown) attempts via constructor; ignores `tx`.
import type { CallContext, m2, ProjectId, Tx } from "@chainops/contracts";

type DeploymentLifecycleHooks = m2.DeploymentLifecycleHooks;
type InFlightAttempt = m2.InFlightAttempt;

export class DeploymentLifecycleHooksStandIn implements DeploymentLifecycleHooks {
  private readonly attempts: ReadonlyArray<InFlightAttempt>;

  constructor(seed: ReadonlyArray<InFlightAttempt> = []) {
    this.attempts = [...seed];
  }

  hasPendingOrUnknownAttemptsInTx(
    _tx: Tx,
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly blocked: boolean; readonly attempts: ReadonlyArray<InFlightAttempt> }> {
    const matched = this.attempts.filter((a) => a.projectId === projectId);
    return Promise.resolve({
      blocked: matched.length > 0,
      attempts: matched,
    });
  }
}
