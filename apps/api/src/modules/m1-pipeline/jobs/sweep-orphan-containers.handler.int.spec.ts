import { ConfigService } from "@nestjs/config";
import type {
  GitHubInstallationId,
  JobId,
  m1,
  m4,
  m5,
  OrganizationId,
  RunId,
  SweepOrphanContainersPayload,
} from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import {
  PermissionStandIn,
  STAND_IN_CORRELATION_ID,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { RunFinalizeService } from "../application/run-finalize.service.js";
import { RunRecoveryService } from "../application/run-recovery.service.js";
import type { LeftoverRun, RunDockerClient } from "../infra/docker/run-docker.client.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { SweepOrphanContainersHandler } from "./sweep-orphan-containers.handler.js";

const projectId = fx.project.chainVault.id;
const orgId = fx.org.chainOpsTeam.id;
const MINUTE = 60_000;
const LIMIT_MINUTES = 30;

describe("m1.sweep-orphan-containers", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService;
  let runNumber = 200;
  const runs = new RunsRepository();
  const execution = new RunExecutionRepository();
  const docker = {
    listLeftovers: vi.fn(() => Promise.resolve<LeftoverRun[]>([])),
    removeLeftovers: vi.fn<(runId: string) => Promise<void>>(() => Promise.resolve()),
  };
  const governance = {
    onRunFinalizedInTx: vi.fn<m4.GovernanceService["onRunFinalizedInTx"]>(() =>
      Promise.resolve({ approvalEntryCreated: false, approvalStatus: null, approvalSource: null }),
    ),
    getRunGovernance: vi.fn(),
  };
  const notifications = {
    publishInTx: vi.fn<m5.NotificationService["publishInTx"]>(() =>
      Promise.resolve("job" as JobId),
    ),
  };

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    db = new DatabaseService("worker");
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
      const [installation] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: orgId,
          githubInstallationId: 10240n,
          githubAccountLogin: "fixture-account",
          repoAccess: "all",
          // A run must also end after its repository was disconnected.
          status: "disconnected",
          connectedByUserId: fx.user.owner.id,
        })
        .returning();
      if (!installation) throw new Error("Fixture installation missing");
      await tx.insert(repositories).values({
        projectId,
        installationId: installation.id as GitHubInstallationId,
        githubRepoId: 20240n,
        fullName: "fixture-account/example",
        defaultBranch: "main",
        status: "disconnected",
      });
    });
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterAll(async () => {
    try {
      await db?.onApplicationShutdown();
    } finally {
      await database?.stop();
    }
  });

  /** A run claimed `minutesAgo` whose worker is gone. */
  async function runningSince(minutesAgo: number): Promise<RunId> {
    const startedAt = new Date(Date.now() - minutesAgo * MINUTE);
    const runId = await db.withTransaction(async (tx) => {
      const [run] = await tx
        .insert(pipelineRuns)
        .values({
          projectId,
          runNumber: ++runNumber,
          trigger: "manual",
          branch: "main",
          commitSha: "a".repeat(40),
          configVersionId: m1Ids.configV1,
          correlationId: STAND_IN_CORRELATION_ID,
        })
        .returning({ id: pipelineRuns.id });
      if (!run) throw new Error("test run was not inserted");
      await execution.claimInTx(tx, { projectId, runId: run.id });
      await execution.startStageInTx(tx, { projectId, runId: run.id }, "checkout", null);
      return run.id;
    });
    await db.db.update(pipelineRuns).set({ startedAt }).where(eq(pipelineRuns.id, runId));
    return runId;
  }

  const runRow = async (runId: RunId) =>
    (await db.withTransaction((tx) => runs.findByIdsInTx(tx, projectId, [runId])))[0];

  function sweeper(
    permissions: m5.PermissionService = new PermissionStandIn({
      allow: ["system.containers.sweep"],
    }),
    realQueue?: m1.QueueService,
  ) {
    const every = vi.fn<m1.QueueService["every"]>();
    const providePeriodicPayloads = vi.fn<m1.QueueService["providePeriodicPayloads"]>();
    const finalize = new RunFinalizeService(execution, governance, notifications);
    const client = docker as unknown as RunDockerClient;
    const handler = new SweepOrphanContainersHandler(
      realQueue ?? {
        register: vi.fn(),
        sendInTx: vi.fn(),
        every,
        providePeriodicPayloads,
        onDeadLetter: vi.fn(),
        deleteJob: vi.fn(),
      },
      permissions,
      db,
      execution,
      new RunRecoveryService(db, execution, finalize, client),
      client,
      new ConfigService({ CHAINOPS_RUN_TIMEOUT_MINUTES: LIMIT_MINUTES }),
    );
    return { handler, every, providePeriodicPayloads };
  }

  const payload = (organizationId: OrganizationId = orgId): SweepOrphanContainersPayload => ({
    v: 1,
    orgId: organizationId,
    correlationId: STAND_IN_CORRELATION_ID,
    actor: { kind: "system", component: "m1.orphan-sweeper" },
    sweepAt: new Date().toISOString() as SweepOrphanContainersPayload["sweepAt"],
  });

  it("[#240] is registered every 600 s with one payload per organization", async () => {
    const { handler, every, providePeriodicPayloads } = sweeper();
    handler.onModuleInit();
    expect(every).toHaveBeenCalledExactlyOnceWith(
      "m1.sweep-orphan-containers",
      600,
      expect.any(Function),
    );
    expect(providePeriodicPayloads.mock.invocationCallOrder[0]).toBeLessThan(
      every.mock.invocationCallOrder[0] ?? 0,
    );
    const at = new Date("2026-12-27T10:00:00.000Z");
    expect(await handler.payloadsFor(at)).toEqual([
      {
        v: 1,
        orgId,
        correlationId: expect.any(String) as string,
        actor: { kind: "system", component: "m1.orphan-sweeper" },
        sweepAt: "2026-12-27T10:00:00.000Z",
      },
    ]);
  });

  it("[#240] Killed worker mid-run → run finalized by sweeper", async () => {
    const runId = await runningSince(LIMIT_MINUTES + 6);
    const { handler } = sweeper();
    await handler.sweep(payload());
    const ended = await runRow(runId);
    expect(ended).toMatchObject({
      status: "finished",
      outcome: "execution_error",
      outcomeReason: "worker_interrupted",
    });
    expect(docker.removeLeftovers).toHaveBeenCalledExactlyOnceWith(runId);
    // The payload has no project; the handoff to M4 and M5 must still name the run's own.
    expect(governance.onRunFinalizedInTx).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({ projectId, organizationId: orgId }),
      expect.objectContaining({ runId, outcome: "execution_error" }),
    );
    // Delivered twice → one effect (TST-08).
    await handler.sweep(payload());
    expect(await runRow(runId)).toEqual(ended);
    expect(notifications.publishInTx).toHaveBeenCalledTimes(1);
  });

  it("[#240] runs at worker start through the real queue and permission rules", async () => {
    const runId = await runningSince(LIMIT_MINUTES + 6);
    const queue = new QueueService("worker");
    try {
      sweeper(realPermissions(db.db as Tx), queue).handler.onModuleInit();
      await queue.start(database!.databaseUrl);
      await vi.waitFor(
        async () => expect(await runRow(runId)).toMatchObject({ status: "finished" }),
        { timeout: 15_000, interval: 200 },
      );
      expect(await runRow(runId)).toMatchObject({ outcome: "execution_error" });
      expect(docker.listLeftovers).toHaveBeenCalled();
    } finally {
      await queue.onApplicationShutdown();
    }
  }, 30_000);

  it("[AC-M1.7.F02] leaves a run alone until 5 minutes past its limit", async () => {
    const runId = await runningSince(LIMIT_MINUTES + 4);
    await sweeper().handler.sweep(payload());
    expect(await runRow(runId)).toMatchObject({ status: "running", outcome: null });
  });

  it("[AC-M1.7.F02] ends only the runs of the job's own organization", async () => {
    const runId = await runningSince(LIMIT_MINUTES + 6);
    await sweeper().handler.sweep(
      payload("019ae000-0000-7000-8000-0000000009ff" as OrganizationId),
    );
    expect(await runRow(runId)).toMatchObject({ status: "running", outcome: null });
    await sweeper().handler.sweep(payload());
    expect(await runRow(runId)).toMatchObject({ status: "finished" });
  });

  it("[AC-M1.7.F02] one run that cannot be ended does not stop the others", async () => {
    const bad = await runningSince(LIMIT_MINUTES + 20);
    const good = await runningSince(LIMIT_MINUTES + 10);
    governance.onRunFinalizedInTx.mockRejectedValueOnce(new UnavailableError("database"));
    const { handler } = sweeper();
    await handler.sweep(payload());
    expect(await runRow(bad)).toMatchObject({ status: "running", outcome: null });
    expect(await runRow(good)).toMatchObject({ status: "finished" });
    await handler.sweep(payload());
    expect(await runRow(bad)).toMatchObject({ status: "finished", outcome: "execution_error" });
  });

  it("[AC-M1.7.F02] removes leftovers of finished, expired and unknown runs only", async () => {
    const later = new Date(Date.now() + 10 * MINUTE);
    const expired = new Date(Date.now() - 6 * MINUTE);
    const live = await runningSince(1);
    const unknownLive = "019ae000-0000-7000-8000-000000000a01";
    const unknownExpired = "019ae000-0000-7000-8000-000000000a02";
    docker.listLeftovers.mockResolvedValue([
      { runId: m1Ids.run128, deadlineAt: later },
      { runId: live, deadlineAt: later },
      { runId: unknownLive, deadlineAt: later },
      { runId: unknownExpired, deadlineAt: expired },
    ]);
    // A container that cannot be removed does not stop the next one, and is tried again.
    docker.removeLeftovers.mockRejectedValueOnce(new UnavailableError("docker"));
    const { handler } = sweeper();
    await handler.sweep(payload());
    expect(docker.removeLeftovers.mock.calls.flat()).toEqual([m1Ids.run128, unknownExpired]);
    await handler.sweep(payload());
    expect(docker.removeLeftovers).toHaveBeenCalledTimes(4);
    expect(await runRow(live)).toMatchObject({ status: "running" });
  });

  it("[AC-M1.7.F02] keeps the container of a live worker that is still in Cleanup", async () => {
    const runId = await runningSince(1);
    await db.db
      .update(pipelineRuns)
      .set({ outcome: "test_failed", outcomeAt: new Date() })
      .where(eq(pipelineRuns.id, runId));
    docker.listLeftovers.mockResolvedValue([
      { runId, deadlineAt: new Date(Date.now() + 10 * MINUTE) },
    ]);
    await sweeper().handler.sweep(payload());
    expect(docker.removeLeftovers).not.toHaveBeenCalled();
  });

  it("[AC-M1.7.F02] still ends expired runs when Docker cannot be reached", async () => {
    const runId = await runningSince(LIMIT_MINUTES + 6);
    docker.listLeftovers.mockRejectedValue(new UnavailableError("docker"));
    docker.removeLeftovers.mockRejectedValue(new UnavailableError("docker"));
    await sweeper().handler.sweep(payload());
    expect(await runRow(runId)).toMatchObject({ status: "finished", outcome: "execution_error" });
  });

  it("[AC-M1.7.F02] a refused job changes nothing", async () => {
    const runId = await runningSince(LIMIT_MINUTES + 6);
    const denied = new PermissionStandIn({
      deny: { "system.containers.sweep": "SYSTEM_ACTION_NOT_ALLOWED" },
    });
    await expect(sweeper(denied).handler.sweep(payload())).rejects.toMatchObject({
      code: "M5_FORBIDDEN",
    });
    expect(await runRow(runId)).toMatchObject({ status: "running" });
    expect(docker.listLeftovers).not.toHaveBeenCalled();
  });
});
