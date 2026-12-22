import {
  EnvironmentReadServiceStandIn,
  sepoliaEnvironment,
} from "../../../../test/support/stand-ins/m1/environment-read.stand-in.js";
import { ArtifactReadServiceStandIn } from "../../../../test/support/stand-ins/m1/artifact-read.stand-in.js";
import { RunReadServiceStandIn } from "../../../../test/support/stand-ins/m1/run-read.stand-in.js";
import { RegistryReadStandIn } from "../../../../test/support/stand-ins/m2/registry-read.stand-in.js";
import { ProjectLifecycleStandIn } from "../../../../test/support/stand-ins/m5/project-lifecycle.stand-in.js";
import { AuditStandIn } from "../../../../test/support/stand-ins/m5/audit.stand-in.js";
import type {
  IsoUtcString,
  RegistryStatus,
  StopWatcherPayload,
  OrganizationId,
} from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import {
  type CallContext,
  type CorrelationId,
  type InitWatcherPayload,
  type ChainId,
  type BlockNumberString,
  type WatcherId,
} from "@chainops/contracts";
import { eq, sql } from "drizzle-orm";
import { expect, it, afterEach } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import {
  openRollbackTx,
  type RollbackFixture,
} from "../../../../test/support/m5/permission-real.js";
import { WatcherReadStandIn } from "../../../../test/support/stand-ins/m3/watcher-read.stand-in.js";
import type { m3, RegistryEntryId, ProjectId } from "@chainops/contracts";
import { demoWatchersStep } from "../../../../test/support/m3/demo-watchers.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { realPermissions } from "../../../../test/support/m5/permission-real.js";
import { seedWatcherTarget } from "../../../../test/support/m3/watchers.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/ids.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { watchers } from "../infra/tables/watchers.table.js";
import { watcherContexts } from "../infra/tables/watcher-contexts.table.js";
import { watcherSubscriptions } from "../infra/tables/watcher-subscriptions.table.js";
import { WatchersRepository } from "../infra/watchers.repository.js";
import { InitWatcherService } from "./init-watcher.service.js";
import { WatchersQueryService } from "./watchers-query.service.js";

const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.pm.id },
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
  correlationId: "019ae000-0000-7000-8000-000000000c01" as CorrelationId,
};
const repository = new WatchersRepository();

it.each(["superseded", "local_network_reset"] as const)(
  "[AC-M3.1.F01-01] repeated %s stop pauses only its tenant target and preserves M2 status",
  (reason) =>
    withRollbackTx(async (tx) => {
      const test = await setup(tx);
      const id = await test.initializer.initialize(ctx, test.payload);
      const payload: StopWatcherPayload = {
        ...test.payload,
        registryEntryId: test.payload.registryEntryId,
        reason,
      };
      await repository.pauseInTx(tx, {
        ...payload,
        orgId: "019ae000-0000-7000-8000-000000000299" as OrganizationId,
      });
      expect((await repository.findInTx(tx, payload.projectId, id))?.state).toBe("starting");
      await repository.pauseInTx(tx, payload);
      await repository.pauseInTx(tx, payload);
      expect(await repository.findInTx(tx, payload.projectId, id)).toMatchObject({
        state: "paused",
        pauseReason: reason,
      });
      await repository.pauseInTx(tx, { ...payload, reason: "user" });
      expect((await repository.findInTx(tx, payload.projectId, id))?.pauseReason).toBe(reason);
      expect(await repository.recoverableInTx(tx, payload.orgId)).toHaveLength(0);
      const status = await tx.execute(
        sql`select status from deploy.deployments where id = ${test.target.deploymentId}`,
      );
      expect(status.rows[0]?.status).toBe("confirmed");
    }),
);
// Services use real PostgreSQL transactions/savepoints under the rollback harness.
const dbFor = (tx: Tx) =>
  ({
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => tx.transaction((sp) => op(sp as Tx)),
  }) as DatabaseService;

async function setup(tx: Tx, archived = false, registryLifecycle: RegistryStatus = "active") {
  const target = await seedWatcherTarget(tx);
  if (archived)
    await tx.execute(
      sql`update platform.projects set archived_at = now() where id = ${target.projectId}`,
    );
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
  const artifacts = new ArtifactReadServiceStandIn();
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
          lifecycle: registryLifecycle,
          requestedByUserId: fx.user.pm.id,
        },
      },
    ],
  });
  const lifecycle = new ProjectLifecycleStandIn([
    [target.projectId, archived ? "archived" : "active"],
  ]);
  const audit = new AuditStandIn();
  const initializer = new InitWatcherService(
    database,
    repository,
    new ConfigService({
      CHAINOPS_WATCHER_POLL_LOCAL_SECONDS: 2,
      CHAINOPS_WATCHER_POLL_SEPOLIA_SECONDS: 12,
    }),
    environments,
    artifacts,
    registry,
    lifecycle,
    audit,
  );
  const query = new WatchersQueryService(
    database,
    repository,
    realPermissions(tx),
    artifacts,
    new RunReadServiceStandIn(),
  );
  return { target, payload, initializer, query, audit, auditCount: () => audit.events.length };
}

it("[AC-M3.1.F01-01] duplicate handoff creates one watcher, context, subscription and audit", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const first = await test.initializer.initialize(ctx, test.payload);
    expect(await test.initializer.initialize(ctx, test.payload)).toBe(first);
    expect(await tx.select().from(watchers)).toHaveLength(1);
    expect(await tx.select().from(watcherContexts)).toHaveLength(1);
    expect(await tx.select().from(watcherSubscriptions)).toHaveLength(1);
    expect(test.auditCount()).toBe(1);
    const view = await test.query.get(ctx, test.target.projectId, first);
    const page = await test.query.list(ctx, test.target.projectId, 1, null);
    expect(page.items).toHaveLength(1);
    expect(page.items[0]).toMatchObject({ id: first, contractName: "Escrow", eventCount: 1 });
    expect(page.nextCursor).toBeNull();
    expect((await test.query.list(ctx, test.target.projectId, 1, first)).items).toHaveLength(0);
    expect(view).toMatchObject({
      contractName: "Escrow",
      eventCount: 1,
      state: "starting",
      lastIndexedBlock: null,
      pollIntervalMs: 12000,
    });
    expect(view.subscriptions).toEqual([{ signature: "Released(uint256)", enabled: true }]);
    const result = await tx.execute<{ status: string }>(
      sql`select status from deploy.deployments where id = ${test.target.deploymentId}`,
    );
    expect(result.rows[0]!.status).toBe("confirmed");
  }));

it("[AC-M3.1.F01-01] archived handoff creates Paused and reads stay available", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx, true);
    const id = await test.initializer.initialize(ctx, test.payload);
    expect(await test.query.get(ctx, test.target.projectId, id)).toMatchObject({
      state: "paused",
      pauseReason: "project_archived",
    });
  }));

it("[AC-M3.1.F01-01] mismatched provider references cause no watcher or audit", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    await expect(
      test.initializer.initialize(ctx, { ...test.payload, artifactId: m1Ids.mockArtifact }),
    ).rejects.toMatchObject({ code: "PLATFORM_VALIDATION_FAILED" });
    expect(await tx.select().from(watchers)).toHaveLength(0);
    expect(test.auditCount()).toBe(0);
  }));

it.each([
  { registryLifecycle: "superseded", archived: false },
  { registryLifecycle: "local_network_reset", archived: false },
  { registryLifecycle: "superseded", archived: true },
  { registryLifecycle: "local_network_reset", archived: true },
] as const)(
  "[AC-M3.1.F01-01] invalidated Registry $registryLifecycle stays paused with archived=$archived",
  ({ registryLifecycle, archived }) =>
    withRollbackTx(async (tx) => {
      const test = await setup(tx, archived, registryLifecycle);
      const id = await test.initializer.initialize(ctx, test.payload);
      expect(await test.query.get(ctx, test.target.projectId, id)).toMatchObject({
        state: "paused",
        pauseReason: registryLifecycle,
      });
      expect(await test.initializer.initialize(ctx, test.payload)).toBe(id);
      expect(test.auditCount()).toBe(1);
      expect(await repository.recoverableInTx(tx)).toEqual([]);
    }),
);

it("[C-025] real facade returns exact states and null for an unwatched entry", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const id = await test.initializer.initialize(ctx, test.payload);
    await tx
      .update(watchers)
      .set({ state: "paused", pauseReason: "superseded" })
      .where(eq(watchers.id, id));
    const missing = "019ae000-0000-7000-8000-000000000a03" as typeof test.target.entry.id;
    const result = await test.query.getStatusForRegistryEntries(ctx, [
      test.target.entry.id,
      missing,
    ]);
    expect(result.get(test.target.entry.id)).toMatchObject({
      state: "paused",
      pauseReason: "superseded",
      lastIndexedBlock: null,
      lagBlocks: null,
    });
    expect(result.get(missing)).toBeNull();
    expect(await test.query.getStatusForRegistryEntries(ctx, [])).toEqual(new Map());
  }));

it("[AC-M3.1.F01-01] outsider list, detail and facade reads are refused", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const id = await test.initializer.initialize(ctx, test.payload);
    const outsider: CallContext = { ...ctx, actor: { kind: "user", userId: fx.user.member.id } };
    await expect(test.query.list(outsider, test.target.projectId, 15, null)).rejects.toMatchObject({
      code: "PLATFORM_NOT_FOUND",
    });
    await expect(test.query.get(outsider, test.target.projectId, id)).rejects.toMatchObject({
      code: "PLATFORM_NOT_FOUND",
    });
    await expect(
      test.query.getStatusForRegistryEntries(outsider, [test.target.entry.id]),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  }));

it("[AC-M3.1.F01-01] a missing watcher is answered as missing", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    await test.initializer.initialize(ctx, test.payload);
    await expect(
      test.query.get(
        ctx,
        test.target.projectId,
        "019ae000-0000-7000-8000-000000000b99" as WatcherId,
      ),
    ).rejects.toMatchObject({ code: "PLATFORM_NOT_FOUND" });
  }));

it("[AC-M3.1.F01-01] a different project scope is refused before reading rows", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const id = await test.initializer.initialize(ctx, test.payload);
    const otherProject = "019ae000-0000-7000-8000-000000000399" as ProjectId;
    await expect(test.query.get(ctx, otherProject, id)).rejects.toMatchObject({
      code: "PLATFORM_NOT_FOUND",
    });
  }));

it("[AC-M3.1.F01-01] audit failure rolls back watcher, subscriptions and recovery context", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    test.audit.failWith(new Error("Audit unavailable"));
    await expect(test.initializer.initialize(ctx, test.payload)).rejects.toThrow(
      "Audit unavailable",
    );
    expect(await tx.select().from(watchers)).toHaveLength(0);
    expect(await tx.select().from(watcherContexts)).toHaveLength(0);
    expect(await tx.select().from(watcherSubscriptions)).toHaveLength(0);
  }));

it("[AC-M3.1.F04-01] state updates preserve PostgreSQL timestamp precision and reject stale snapshots", () =>
  withRollbackTx(async (tx) => {
    const test = await setup(tx);
    const id = await test.initializer.initialize(ctx, test.payload);
    const row = await repository.findInTx(tx, test.target.projectId, id);
    expect(row?.revisionToken).toBeTruthy();
    expect(await repository.stateInTx(tx, row!, "active", null)).toBe(true);
    expect(await repository.stateInTx(tx, row!, "error", "M1_RPC_ERROR")).toBe(false);
    expect((await repository.findInTx(tx, test.target.projectId, id))?.state).toBe("active");
  }));

it("[AC-M3.1.F01-01] demo history stays Paused and can be seeded idempotently", () =>
  withRollbackTx(async (tx) => {
    await seedWatcherTarget(tx);
    expect(await demoWatchersStep.inspect(tx)).toBe("empty");
    await demoWatchersStep.insert(tx);
    expect(await demoWatchersStep.inspect(tx)).toBe("complete");
    expect((await tx.select().from(watchers))[0]).toMatchObject({
      state: "paused",
      pauseReason: "user",
      lastIndexedBlock: null,
    });
  }));

type Subject = {
  service: m3.WatcherReadService;
  entry: RegistryEntryId;
  expected: m3.WatcherStatusView;
};
let contractFixture: RollbackFixture | undefined;
afterEach(async () => {
  await contractFixture?.rollback();
  contractFixture = undefined;
});
const contract = defineContractSuite<Subject>("C-025 watcher reads", (subject) => {
  it("[C-025] answers every requested ID and preserves exact state and pause reason", async () => {
    const { service, entry, expected } = subject();
    const missing = "019ae000-0000-7000-8000-000000000a03" as RegistryEntryId;
    const result = await service.getStatusForRegistryEntries(ctx, [entry, missing]);
    expect([...result.keys()]).toEqual([entry, missing]);
    expect(result.get(entry)).toEqual(expected);
    expect(result.get(missing)).toBeNull();
  });
  it("[C-025] an empty batch returns an empty map", async () => {
    expect(await subject().service.getStatusForRegistryEntries(ctx, [])).toEqual(new Map());
  });
});
for (const side of ["real", "stand-in"] as const)
  contract(side, async () => {
    contractFixture = await openRollbackTx();
    const tx = contractFixture.tx;
    const test = await setup(tx);
    const id = await test.initializer.initialize(ctx, test.payload);
    const at = "2026-12-14T10:00:00.000Z" as IsoUtcString;
    await tx
      .update(watchers)
      .set({ state: "paused", pauseReason: "superseded", updatedAt: new Date(at) })
      .where(eq(watchers.id, id));
    const expected: m3.WatcherStatusView = {
      watcherId: id,
      state: "paused",
      pauseReason: "superseded",
      lastIndexedBlock: null,
      lagBlocks: null,
      updatedAt: at,
    };
    return {
      service:
        side === "real" ? test.query : new WatcherReadStandIn([[test.target.entry.id, expected]]),
      entry: test.target.entry.id,
      expected,
    };
  });
