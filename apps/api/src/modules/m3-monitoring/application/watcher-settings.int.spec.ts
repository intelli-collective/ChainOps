import { ConfigService } from "@nestjs/config";
import { expect, it } from "vitest";
import {
  type BlockNumberString,
  type CallContext,
  type ChainId,
  type CorrelationId,
  type InitWatcherPayload,
  type IsoUtcString,
  type m1,
} from "@chainops/contracts";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { realPermissions } from "../../../../test/support/m5/permission-real.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  EnvironmentReadServiceStandIn,
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/environment-read.stand-in.js";
import {
  ArtifactReadServiceStandIn,
  escrowAbi,
  escrowBytecode,
} from "../../../../test/support/stand-ins/m1/artifact-read.stand-in.js";
import {
  escrowArtifactRef,
  mockArtifactRef,
} from "../../../../test/support/stand-ins/m1/run-read.stand-in.js";
import { RegistryReadStandIn } from "../../../../test/support/stand-ins/m2/registry-read.stand-in.js";
import { ProjectLifecycleStandIn } from "../../../../test/support/stand-ins/m5/project-lifecycle.stand-in.js";
import { AuditStandIn } from "../../../../test/support/stand-ins/m5/audit.stand-in.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import { InitWatcherService } from "./init-watcher.service.js";
import { WatcherSettingsService } from "./watcher-settings.service.js";

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.pm.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c01" as CorrelationId,
};
const repository = new WatchersRepository();
const extendedAbi: ReadonlyArray<m1.AbiItem> = [
  ...escrowAbi,
  {
    type: "event",
    name: "TimeoutExtended",
    inputs: [{ name: "newDeadline", type: "uint256", indexed: false }],
    anonymous: false,
  },
];
const dbFor = (tx: Tx) =>
  ({
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => tx.transaction((sp) => op(sp as Tx)),
  }) as DatabaseService;

async function setup(tx: Tx, abi?: ReadonlyArray<m1.AbiItem>) {
  const target = await seedWatcherTarget(tx);
  const database = dbFor(tx);
  const environment = target.environment;
  const payload: InitWatcherPayload = {
    v: 1,
    actor: { kind: "system", component: "m3.watcher" },
    orgId: ctx.organizationId,
    projectId: target.projectId,
    correlationId: ctx.correlationId,
    registryEntryId: target.entry.id,
    deploymentAttemptId: target.deploymentId,
    environmentId: environment.id,
    artifactId: target.artifactId,
    chainId: Number(environment.chainId) as ChainId,
    contractAddress: target.entry.address,
    deployBlockNumber: target.entry.deploy_block_number as BlockNumberString,
  };
  const environments = new EnvironmentReadServiceStandIn({
    environments: [{ ...sepoliaEnvironment, id: environment.id }],
  });
  // Initialization always sees the base ABI (one event, auto-subscribed), so a test's wider
  // `abi` override only changes what addSubscription can validate against, not the starting state.
  const initArtifacts = new ArtifactReadServiceStandIn();
  const settingsArtifacts = abi
    ? new ArtifactReadServiceStandIn({
        artifacts: [
          { ref: escrowArtifactRef, abi, creationBytecode: escrowBytecode },
          { ref: mockArtifactRef, abi: [], creationBytecode: "0x6080" },
        ],
      })
    : initArtifacts;
  const registry = new RegistryReadStandIn({
    entries: [
      {
        projectId: target.projectId,
        evidence: {
          registryEntryId: target.entry.id,
          deploymentAttemptId: target.deploymentId,
          environmentId: environment.id,
          artifactId: target.artifactId,
          runId: target.runId,
          contractAddress: target.entry.address,
          deployBlockNumber: BigInt(target.entry.deploy_block_number),
          network: environment.network,
          contractName: "Escrow",
          txHash: target.entry.tx_hash,
          confirmedAt: "2026-12-14T10:00:00.000Z" as IsoUtcString,
          version: 1,
          lifecycle: "active",
          requestedByUserId: fx.user.pm.id,
        },
      },
    ],
  });
  const lifecycle = new ProjectLifecycleStandIn([[target.projectId, "active"]]);
  const initializer = new InitWatcherService(
    database,
    repository,
    new ConfigService({
      CHAINOPS_WATCHER_POLL_LOCAL_SECONDS: 2,
      CHAINOPS_WATCHER_POLL_SEPOLIA_SECONDS: 12,
    }),
    environments,
    initArtifacts,
    registry,
    lifecycle,
    new AuditStandIn(),
  );
  const watcherId = await initializer.initialize(ctx, payload);
  const sentJobs: Array<{ queue: string; payload: unknown; options: unknown }> = [];
  const queue: m1.QueueService = {
    register: () => {},
    onDeadLetter: () => {},
    deleteJob: () => Promise.resolve(),
    providePeriodicPayloads: () => {},
    every: () => {},
    sendInTx: (_tx, queueName, jobPayload, jobOptions) => {
      sentJobs.push({ queue: queueName, payload: jobPayload, options: jobOptions });
      return Promise.resolve("019ae000-0000-7000-8000-000000000999" as never);
    },
  };
  const audit = new AuditStandIn();
  const settings = new WatcherSettingsService(
    database,
    repository,
    settingsArtifacts,
    queue,
    realPermissions(tx),
    lifecycle,
    audit,
  );
  return { target, watcherId, settings, audit, sentJobs, lifecycle };
}

it("[AC-M3.1.F02-01] confirmations can only rise; a lower value is rejected", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const row = await repository.findInTx(tx, test.target.projectId, test.watcherId);
    await expect(
      test.settings.updateSettings(ctx, test.target.projectId, test.watcherId, {
        confirmations: row!.confirmations - 1,
        pollIntervalMs: row!.pollIntervalMs,
        expectedUpdatedAt: row!.revisionToken!,
      }),
    ).rejects.toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
  }));

it("[AC-M3.1.F02-02] raising confirmations and the poll interval updates and audits once; a repeat no-ops", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const before = await repository.findInTx(tx, test.target.projectId, test.watcherId);
    const updated = await test.settings.updateSettings(ctx, test.target.projectId, test.watcherId, {
      confirmations: before!.confirmations + 1,
      pollIntervalMs: before!.pollIntervalMs + 1000,
      expectedUpdatedAt: before!.revisionToken!,
    });
    expect(updated.confirmations).toBe(before!.confirmations + 1);
    expect(updated.pollIntervalMs).toBe(before!.pollIntervalMs + 1000);
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(1);
    expect(test.audit.recorded("m3.watcher.settings_changed")[0]?.details).toMatchObject({
      change: "confirmations_changed",
      changedFields: ["confirmations", "pollIntervalMs"],
    });
    const after = await repository.findInTx(tx, test.target.projectId, test.watcherId);
    const again = await test.settings.updateSettings(ctx, test.target.projectId, test.watcherId, {
      confirmations: updated.confirmations,
      pollIntervalMs: updated.pollIntervalMs,
      expectedUpdatedAt: after!.revisionToken!,
    });
    expect(again.confirmations).toBe(updated.confirmations);
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(1);
  }));

it("[AC-M3.1.F02-03] a stale expectedUpdatedAt is rejected", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const before = await repository.findInTx(tx, test.target.projectId, test.watcherId);
    await expect(
      test.settings.updateSettings(ctx, test.target.projectId, test.watcherId, {
        confirmations: before!.confirmations + 1,
        pollIntervalMs: before!.pollIntervalMs,
        expectedUpdatedAt: "not-the-real-token",
      }),
    ).rejects.toMatchObject({ code: "M3_WATCHER_SETTINGS_STALE" });
  }));

it("[AC-M3.1.F02-04] a user with no project role cannot change watcher settings", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const before = await repository.findInTx(tx, test.target.projectId, test.watcherId);
    const outsiderCtx: CallContext = { ...ctx, actor: { kind: "user", userId: fx.user.member.id } };
    await expect(
      test.settings.updateSettings(outsiderCtx, test.target.projectId, test.watcherId, {
        confirmations: before!.confirmations + 1,
        pollIntervalMs: before!.pollIntervalMs,
        expectedUpdatedAt: before!.revisionToken!,
      }),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  }));

it("[AC-M3.1.F02-05] an archived project blocks a settings update", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    test.lifecycle.setLifecycle(test.target.projectId, "archived");
    const before = await repository.findInTx(tx, test.target.projectId, test.watcherId);
    await expect(
      test.settings.updateSettings(ctx, test.target.projectId, test.watcherId, {
        confirmations: before!.confirmations + 1,
        pollIntervalMs: before!.pollIntervalMs,
        expectedUpdatedAt: before!.revisionToken!,
      }),
    ).rejects.toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
  }));

it("[AC-M3.1.F02-06] disabling queues no backfill; re-enabling queues one; repeating is a no-op", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const disabled = await test.settings.setSubscription(
      ctx,
      test.target.projectId,
      test.watcherId,
      "Released(uint256)",
      { enabled: false },
    );
    expect(disabled.subscriptions).toEqual([{ signature: "Released(uint256)", enabled: false }]);
    expect(test.sentJobs).toHaveLength(0);
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(1);
    expect(test.audit.recorded("m3.watcher.settings_changed")[0]?.details).toMatchObject({
      change: "subscription_disabled",
    });

    const enabled = await test.settings.setSubscription(
      ctx,
      test.target.projectId,
      test.watcherId,
      "Released(uint256)",
      { enabled: true },
    );
    expect(enabled.subscriptions).toEqual([{ signature: "Released(uint256)", enabled: true }]);
    expect(test.sentJobs).toHaveLength(1);
    expect(test.sentJobs[0]).toMatchObject({
      queue: "m3.backfill-subscription",
      options: { singletonKey: `backfill:${test.watcherId}:Released(uint256)` },
    });
    expect(test.sentJobs[0]?.payload).toMatchObject({
      watcherId: test.watcherId,
      eventSignature: "Released(uint256)",
    });
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(2);

    await test.settings.setSubscription(
      ctx,
      test.target.projectId,
      test.watcherId,
      "Released(uint256)",
      { enabled: true },
    );
    expect(test.sentJobs).toHaveLength(1);
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(2);
  }));

it("[AC-M3.1.F02-07] adding a subscription for an event outside the ABI is rejected", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    await expect(
      test.settings.addSubscription(ctx, test.target.projectId, test.watcherId, {
        eventSignature: "NotInAbi(uint256)",
      }),
    ).rejects.toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
    expect(test.sentJobs).toHaveLength(0);
  }));

it("[AC-M3.1.F02-08] adding a new ABI event subscribes it and queues a backfill; adding it again is a no-op", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx, extendedAbi);
    const added = await test.settings.addSubscription(ctx, test.target.projectId, test.watcherId, {
      eventSignature: "TimeoutExtended(uint256)",
    });
    expect(added.subscriptions).toEqual(
      expect.arrayContaining([{ signature: "TimeoutExtended(uint256)", enabled: true }]),
    );
    expect(test.sentJobs).toHaveLength(1);
    expect(test.sentJobs[0]).toMatchObject({
      queue: "m3.backfill-subscription",
      options: { singletonKey: `backfill:${test.watcherId}:TimeoutExtended(uint256)` },
    });
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(1);

    await test.settings.addSubscription(ctx, test.target.projectId, test.watcherId, {
      eventSignature: "TimeoutExtended(uint256)",
    });
    expect(test.sentJobs).toHaveLength(1);
    expect(test.audit.recorded("m3.watcher.settings_changed")).toHaveLength(1);
  }));
