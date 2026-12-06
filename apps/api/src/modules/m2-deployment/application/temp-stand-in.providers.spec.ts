// TEMP-STAND-IN bindings (#111) must fail closed (R1) and resolve for every M2 token in scope.
import { Module, type INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  type DeploymentAttemptId,
  m2,
  type RegistryEntryId,
  type Tx,
} from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DeploymentModule } from "../deployment.module.js";

const ctx: CallContext = {
  actor: { kind: "system", component: "m2.deployment-submitter" },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c10" as CorrelationId,
};

@Module({ imports: [DeploymentModule] })
class StandInHostModule {}

describe("M2 TEMP-STAND-IN bindings", () => {
  let app: INestApplicationContext;

  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(StandInHostModule, { logger: false });
  });

  afterAll(async () => {
    await app.close();
  });

  it("[AC-T-M2-001] resolves every M2 facade token from DeploymentModule", () => {
    for (const token of [
      m2.DEPLOYMENT_ATTEMPT_PORT,
      m2.DEPLOYMENT_LIFECYCLE_HOOKS,
      m2.REGISTRY_READ_SERVICE,
    ]) {
      expect(app.get(token)).toBeDefined();
    }
  });

  it("[AC-T-M2-001] fails closed on DeploymentAttemptPort, DeploymentLifecycleHooks, and RegistryReadService", async () => {
    const attemptPort = app.get<m2.DeploymentAttemptPort>(m2.DEPLOYMENT_ATTEMPT_PORT);
    const lifecycleHooks = app.get<m2.DeploymentLifecycleHooks>(m2.DEPLOYMENT_LIFECYCLE_HOOKS);
    const registryRead = app.get<m2.RegistryReadService>(m2.REGISTRY_READ_SERVICE);

    await expect(
      attemptPort.isAwaitingSignature(
        ctx,
        "019ae000-0000-7000-8000-000000000e01" as DeploymentAttemptId,
      ),
    ).rejects.toThrow(/TEMP-STAND-IN/);

    await expect(
      lifecycleHooks.hasPendingOrUnknownAttemptsInTx({} as Tx, ctx, fx.project.chainVault.id),
    ).rejects.toThrow(/TEMP-STAND-IN/);

    await expect(
      registryRead.getReleaseEvidence(
        ctx,
        "019ae000-0000-7000-8000-000000000a01" as RegistryEntryId,
      ),
    ).rejects.toThrow(/TEMP-STAND-IN/);
  });
});
