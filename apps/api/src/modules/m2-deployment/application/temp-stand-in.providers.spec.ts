// TEMP-STAND-IN bindings (#111) must fail closed (R1) and resolve for every M2 token in scope.
import { Global, Module, type INestApplicationContext } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  m2,
  type RegistryEntryId,
  type Tx,
} from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { DeploymentModule } from "../deployment.module.js";

const ctx: CallContext = {
  actor: { kind: "system", component: "m2.deployment-submitter" },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c10" as CorrelationId,
};

@Global()
@Module({
  providers: [{ provide: DatabaseService, useValue: {} }],
  exports: [DatabaseService],
})
class StubDbModule {}

@Module({
  imports: [StubDbModule, DeploymentModule],
})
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

  it("[AC-T-M2-001] fails closed on remaining stand-ins DeploymentLifecycleHooks and RegistryReadService", async () => {
    const lifecycleHooks = app.get<m2.DeploymentLifecycleHooks>(m2.DEPLOYMENT_LIFECYCLE_HOOKS);
    const registryRead = app.get<m2.RegistryReadService>(m2.REGISTRY_READ_SERVICE);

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
