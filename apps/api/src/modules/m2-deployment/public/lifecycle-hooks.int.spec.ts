// C-027 / C-029 contract suite: M2 lifecycle hook for archive / org delete (ADR-024, TST-11).
// Runs against the stand-in now; the real facade ticket adds the real side.
import type {
  CallContext,
  CorrelationId,
  DeploymentAttemptId,
  EnvironmentId,
  m2,
  ProjectId,
  Tx,
} from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DeploymentLifecycleHooksStandIn } from "../../../../test/support/stand-ins/m2/index.js";

type DeploymentLifecycleHooks = m2.DeploymentLifecycleHooks;
type InFlightAttempt = m2.InFlightAttempt;

// ASSUMPTION: attempt, environment, and second project IDs are local to this suite until M2/M5
// add them to shared fixtures. Same UUIDv7 layout as fixtures/index.ts.
const projectId = fx.project.chainVault.id;
const idleProjectId = "019ae000-0000-7000-8000-000000000302" as ProjectId;
const envLocal = "019ae000-0000-7000-8000-000000000f01" as EnvironmentId;

const pendingAttempt: InFlightAttempt = {
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e11" as DeploymentAttemptId,
  projectId,
  environmentId: envLocal,
  status: "pending",
};

const unknownAttempt: InFlightAttempt = {
  deploymentAttemptId: "019ae000-0000-7000-8000-000000000e12" as DeploymentAttemptId,
  projectId,
  environmentId: envLocal,
  status: "unknown",
};

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.pm.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c12" as CorrelationId,
};
const tx = {} as Tx;

const lifecycleHooksContract = defineContractSuite<DeploymentLifecycleHooks>(
  "DeploymentLifecycleHooks",
  (hooks) => {
    it("[AC-T-M2-001] blocks archive when project has pending or unknown attempts", async () => {
      const result = await hooks().hasPendingOrUnknownAttemptsInTx(tx, ctx, projectId);
      expect(result.blocked).toBe(true);
      expect(result.attempts).toEqual([pendingAttempt, unknownAttempt]);
    });

    it("[AC-T-M2-001] allows archive when project has no in-flight attempts", async () => {
      const result = await hooks().hasPendingOrUnknownAttemptsInTx(tx, ctx, idleProjectId);
      expect(result).toEqual({ blocked: false, attempts: [] });
    });
  },
);

lifecycleHooksContract(
  "stand-in",
  () => new DeploymentLifecycleHooksStandIn([pendingAttempt, unknownAttempt]),
);
