import { ConfigService } from "@nestjs/config";
import type { ProjectId } from "@chainops/contracts";
import { drizzle } from "drizzle-orm/node-postgres";
import pino from "pino";
import { describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createDatabasePool } from "../../../platform/db/database.pool.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { loggerOptions } from "../../../platform/logging/logger.options.js";
import {
  PipelineConfigRepository,
  type PipelineConfigSettings,
} from "../infra/pipeline-config.repository.js";
import { PipelineConfigService } from "./pipeline-config.service.js";

const ctx = {
  ...userCtx(fx.user.pm.id),
  actor: { kind: "user", userId: fx.user.pm.id },
  projectId: fx.project.chainVault.id,
} as const;

const defaults = {
  rootDirectory: "./",
  nodeVersion: "24",
  installCommand: "npm ci",
  buildCommand: "npx hardhat compile",
  testCommand: "npx hardhat test",
} as const;

const config = new ConfigService({ CHAINOPS_RUNNER_DEFAULT_NODE: "24" });
const service = new PipelineConfigService(new PipelineConfigRepository(), config);

const missingProjectId = "019ae000-0000-7000-8000-000000000302" as ProjectId;

describe("pipeline config versioning", () => {
  it("[AC-M1.2.F01] creates v1 with the approved defaults", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);

      expect(await service.createDefaultInTx(tx, ctx)).toMatchObject({
        ok: true,
        value: {
          ...defaults,
          projectId: ctx.projectId,
          version: 1,
          triggerBranch: "main",
          createdByUserId: fx.user.pm.id,
        },
      });
    }));

  it("[AC-M1.2.F01] appends every save and resolves a queued run's original config by ID", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await service.createDefaultInTx(tx, ctx);

      // The run creation ticket stores this reference on the run. Retain it while the
      // run is queued, without adding a run table to the configuration migration.
      const boundConfig = await service.findLatestInTx(tx, ctx);
      if (!boundConfig) throw new Error("Expected an initial pipeline config");
      const queuedRun = { configVersionId: boundConfig.id, status: "queued" } as const;
      const changed = { ...defaults, rootDirectory: "contracts/", nodeVersion: "22" } as const;

      expect(await service.saveVersionInTx(tx, ctx, changed)).toMatchObject({
        ok: true,
        value: { ...changed, version: 2 },
      });
      expect(await service.saveVersionInTx(tx, ctx, changed)).toMatchObject({
        ok: true,
        value: { ...changed, version: 3 },
      });
      expect(await service.findLatestInTx(tx, ctx)).toMatchObject({ ...changed, version: 3 });
      expect(await service.findBoundVersionInTx(tx, ctx, queuedRun.configVersionId)).toEqual(
        boundConfig,
      );
    }));

  it("[AC-M1.2.F01] cannot resolve a bound version outside its project", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const initial = await service.createDefaultInTx(tx, ctx);
      if (!initial.ok) throw new Error("Expected an initial pipeline config");

      const otherScope = {
        ...ctx,
        projectId: missingProjectId,
      };
      expect(await service.findBoundVersionInTx(tx, otherScope, initial.value.id)).toBeUndefined();
      expect(await service.findLatestInTx(tx, otherScope)).toBeUndefined();
    }));

  it("[AC-M1.2.F01] reports a clashing version without replacing it or aborting the transaction", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const initial = await service.createDefaultInTx(tx, ctx);
      expect(initial.ok).toBe(true);

      expect(await service.createDefaultInTx(tx, ctx)).toMatchObject({
        ok: false,
        error: { code: "M1_CONFIG_VERSION_CONFLICT" },
      });
      expect(await service.findLatestInTx(tx, ctx)).toEqual(initial.ok ? initial.value : undefined);
    }));

  it("[AC-M1.2.F01] keeps command text out of the logged error for a failed insert", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const marker = "pipeline-config-command-marker";
      const error = await service
        .saveVersionInTx(
          tx,
          { ...ctx, projectId: missingProjectId },
          {
            ...defaults,
            buildCommand: marker,
          },
        )
        .catch((failure: unknown) => failure);

      expect(error).toBeInstanceOf(UnavailableError);
      expect(error).toMatchObject({ code: "PLATFORM_UNAVAILABLE" });
      expect(error).not.toHaveProperty("cause");

      let log = "";
      pino(loggerOptions("api", { LOG_LEVEL: "warn" }, []), {
        write: (line: string) => {
          log += line;
        },
      }).warn({ err: error }, "Dependency unavailable");

      expect(log).toContain("database unavailable");
      expect(log).not.toContain(marker);
    }));

  it("[AC-M1.2.F01] resolves a concurrent save with one new version and a retry", async () => {
    const isolated = await startTestDatabase();
    const pool = createDatabasePool("worker", isolated.databaseUrl);
    const db = drizzle({ client: pool, casing: "snake_case" });
    try {
      await db.transaction(async (transaction) => {
        const tx = transaction as Tx;
        await seedTenancy(tx);
        expect(await service.createDefaultInTx(tx, ctx)).toMatchObject({
          ok: true,
          value: { version: 1 },
        });
      });

      const repository = new PipelineConfigRepository();
      const racingService = new PipelineConfigService(repository, config);
      const findLatest = repository.findLatestInTx.bind(repository);
      const bothRead = Promise.withResolvers<void>();
      let reads = 0;
      // Run the real query on each connection and let both see v1 before either can append.
      vi.spyOn(repository, "findLatestInTx").mockImplementation(async (tx, projectId) => {
        const latest = await findLatest(tx, projectId);
        if (++reads === 2) bothRead.resolve();
        await bothRead.promise;
        return latest;
      });

      const save = (settings: PipelineConfigSettings) =>
        db
          .transaction((tx) => racingService.saveVersionInTx(tx as Tx, ctx, settings))
          .finally(bothRead.resolve);
      const firstSettings = { ...defaults, rootDirectory: "contracts/" };
      const secondSettings = { ...defaults, rootDirectory: "packages/contracts/" };
      const [first, second] = await Promise.all([save(firstSettings), save(secondSettings)]);

      expect(first.ok).not.toBe(second.ok);
      const winner = first.ok ? first : second;
      const loser = first.ok ? second : first;
      const winningSettings = first.ok ? firstSettings : secondSettings;
      const losingSettings = first.ok ? secondSettings : firstSettings;
      expect(winner).toMatchObject({ ok: true, value: { ...winningSettings, version: 2 } });
      expect(loser).toMatchObject({ ok: false, error: { code: "M1_CONFIG_VERSION_CONFLICT" } });

      expect(await save(losingSettings)).toMatchObject({
        ok: true,
        value: { ...losingSettings, version: 3 },
      });
    } finally {
      await pool.end().finally(() => isolated.stop());
    }
  }, 120_000);
});
