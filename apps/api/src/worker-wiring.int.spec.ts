import { m4, m5 } from "@chainops/contracts";
import { NestFactory } from "@nestjs/core";
import { randomBytes } from "node:crypto";
import { afterEach, describe, expect, inject, it } from "vitest";
import { AppModule } from "./app.module.js";
import { StageRunnerService } from "./modules/m1-pipeline/application/stage-runner.service.js";
import { DeploymentGateService } from "./modules/m4-governance/application/deployment-gate.service.js";
import { SlitherStageService } from "./modules/m4-governance/application/slither-stage.service.js";
import { WalletKeyEncryptionService } from "./modules/m1-pipeline/infra/wallet-key-encryption.service.js";
import { GenerateWalletHandler } from "./modules/m1-pipeline/jobs/generate-wallet.handler.js";
import { ConfirmDeploymentHandler } from "./modules/m2-deployment/jobs/confirm-deployment.handler.js";
import { SubmitDeploymentHandler } from "./modules/m2-deployment/jobs/submit-deployment.handler.js";
import { SyncRegistryHandler } from "./modules/m2-deployment/jobs/sync-registry.handler.js";
import { PermissionFacade } from "./modules/m5-platform/public/permission.facade.js";
import { WorkerModule } from "./worker.module.js";

describe("Worker wallet wiring (T-M1-026)", () => {
  afterEach(() => {
    delete process.env.CHAINOPS_WALLET_KEY;
  });

  it("[AC-T-M1-026] worker resolves GenerateWalletHandler with the real M5 permission service", async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_WALLET_KEY = randomBytes(32).toString("base64");

    const app = await NestFactory.createApplicationContext(WorkerModule, {
      logger: false,
      abortOnError: false,
    });
    try {
      const handler = app.get(GenerateWalletHandler, { strict: false });
      const permissions = app.get<m5.PermissionService>(m5.PERMISSION_SERVICE, { strict: false });
      expect(permissions).toBeInstanceOf(PermissionFacade);
      const runner = app.get(StageRunnerService);
      const stages = app.get<m4.StageService>(m4.STAGE_SERVICE);
      expect(stages).toBeInstanceOf(SlitherStageService);
      expect((runner as unknown as { stages: unknown }).stages).toBe(stages);
      await expect((stages as SlitherStageService).evaluatePolicy()).rejects.toMatchObject({
        code: "PLATFORM_UNAVAILABLE",
      });
      // C-013: the pre-sign re-check runs in the worker and must reach the real gate (#457).
      expect(app.get<m4.DeploymentGate>(m4.DEPLOYMENT_GATE, { strict: false })).toBeInstanceOf(
        DeploymentGateService,
      );
      // F-10a: the submit handler resolves with its signer, which only the worker has.
      expect(app.get(SubmitDeploymentHandler, { strict: false })).toBeInstanceOf(
        SubmitDeploymentHandler,
      );
      expect(app.get(ConfirmDeploymentHandler, { strict: false })).toBeInstanceOf(
        ConfirmDeploymentHandler,
      );
      expect(app.get(SyncRegistryHandler, { strict: false })).toBeInstanceOf(SyncRegistryHandler);
      expect(app.get<unknown>(Symbol.for("chainops.m1.SIGNER"), { strict: false })).toBeDefined();
      expect((handler as unknown as { permissions: unknown }).permissions).toBe(permissions);
      expect(app.get(WalletKeyEncryptionService, { strict: false })).toBeInstanceOf(
        WalletKeyEncryptionService,
      );
    } finally {
      await app.close();
    }
  });

  it("[AC-T-M1-026] private key never leaves the worker: the api app cannot resolve the wallet key service", async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";

    const app = await NestFactory.createApplicationContext(AppModule, {
      logger: false,
      abortOnError: false,
    });
    try {
      expect(() => app.get(WalletKeyEncryptionService, { strict: false })).toThrow();
      expect(() => app.get(GenerateWalletHandler, { strict: false })).toThrow();
      // ADR-017 rule 1.1: the API cannot resolve the signer or the job that uses it.
      expect(() => app.get<unknown>(Symbol.for("chainops.m1.SIGNER"), { strict: false })).toThrow();
      expect(() => app.get(SubmitDeploymentHandler, { strict: false })).toThrow();
      expect(() => app.get(ConfirmDeploymentHandler, { strict: false })).toThrow();
      expect(() => app.get(SyncRegistryHandler, { strict: false })).toThrow();
    } finally {
      await app.close();
    }
  });
});
