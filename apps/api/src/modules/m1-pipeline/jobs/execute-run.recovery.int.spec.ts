// The two ways the queue itself ends a crashed run (#240), on the real pg-boss. The rules of the
// recovery are covered in execute-run.handler.int.spec.ts.
import { ConfigService } from "@nestjs/config";
import type { ExecuteRunPayload, JobId, m4, m5 } from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID } from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import type * as QueueProfileModule from "../../../platform/queue/queue-profile.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { RunFinalizeService } from "../application/run-finalize.service.js";
import { RunRecoveryService } from "../application/run-recovery.service.js";
import type { StageRunnerService } from "../application/stage-runner.service.js";
import type { RunDockerClient } from "../infra/docker/run-docker.client.js";
import type { RunLogStore } from "../infra/logs/run-log-store.fs.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { ExecuteRunHandler } from "./execute-run.handler.js";

// Only the wait is shorter: pg-boss looks for lost heartbeats every second instead of every minute.
vi.mock("../../../platform/queue/queue-profile.js", async (importOriginal) => {
  const actual = await importOriginal<typeof QueueProfileModule>();
  return {
    ...actual,
    queueTimers: (profile: "standard" | "neon") => ({
      ...actual.queueTimers(profile),
      superviseIntervalSeconds: 1,
      monitorIntervalSeconds: 1,
    }),
  };
});

const projectId = fx.project.chainVault.id;

describe("[#240] m1.execute-run recovery through the real queue", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService;
  let runNumber = 300;
  const runs = new RunsRepository();
  const execution = new RunExecutionRepository();
  const runner = {
    forRun: vi.fn(() => ({ run: vi.fn(), dispose: vi.fn(() => Promise.resolve()) })),
  };
  const docker = { removeLeftovers: vi.fn(() => Promise.resolve()) };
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
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    db = new DatabaseService("worker");
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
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
      vi.unstubAllEnvs();
    }
  });

  async function newRun(): Promise<ExecuteRunPayload> {
    const [run] = await db.withTransaction((tx) =>
      tx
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
        .returning({ id: pipelineRuns.id }),
    );
    if (!run) throw new Error("test run was not inserted");
    return {
      v: 1,
      orgId: fx.org.chainOpsTeam.id,
      projectId,
      runId: run.id,
      correlationId: STAND_IN_CORRELATION_ID,
      actor: { kind: "system", component: "m1.run-executor" },
    };
  }

  async function send(payload: ExecuteRunPayload): Promise<JobId> {
    const producer = new QueueService("api");
    try {
      await producer.start(database!.databaseUrl);
      return await db.withTransaction((tx) =>
        producer.sendInTx(tx, "m1.execute-run", payload, { singletonKey: payload.runId }),
      );
    } finally {
      await producer.stop();
    }
  }

  /** Starts a real queue worker with the real handler, and waits until the run has finished. */
  async function workUntilFinished({ runId }: ExecuteRunPayload) {
    const queue = new QueueService("worker");
    const finalize = new RunFinalizeService(execution, governance, notifications);
    new ExecuteRunHandler(
      queue,
      realPermissions(db.db as Tx),
      db,
      execution,
      runner as unknown as StageRunnerService,
      finalize,
      {} as RunLogStore,
      new ConfigService({ CHAINOPS_RUN_LOG_STAGE_MAX_MB: 5, CHAINOPS_RUN_LOG_TOTAL_MAX_MB: 20 }),
      new RunRecoveryService(db, execution, finalize, docker as unknown as RunDockerClient),
    ).onModuleInit();
    const row = async () =>
      (await db.withTransaction((tx) => runs.findByIdsInTx(tx, projectId, [runId])))[0];
    try {
      await queue.start(database!.databaseUrl);
      await vi.waitFor(async () => expect(await row()).toMatchObject({ status: "finished" }), {
        timeout: 40_000,
        interval: 250,
      });
      return await row();
    } finally {
      await queue.stop();
    }
  }

  it("[AC-M1.7.F02] a job whose worker stopped its heartbeat is redelivered and ends the run", async () => {
    const payload = await newRun();
    const jobId = await send(payload);
    // What a killed worker leaves behind: a claimed run, and a started job with an old heartbeat.
    await db.withTransaction(async (tx) => {
      await execution.claimInTx(tx, payload);
      await execution.startStageInTx(tx, payload, "checkout", null);
      const { rowCount } = await tx.execute(sql`
        UPDATE pgboss.job
        SET state = 'active', started_on = now() - interval '2 minutes',
            heartbeat_on = now() - interval '2 minutes'
        WHERE name = 'm1.execute-run' AND id = ${jobId} AND heartbeat_seconds = 30`);
      expect(rowCount).toBe(1);
    });

    expect(await workUntilFinished(payload)).toMatchObject({
      outcome: "execution_error",
      outcomeReason: "worker_interrupted",
    });
    expect(runner.forRun).not.toHaveBeenCalled();
    expect(docker.removeLeftovers).toHaveBeenCalledExactlyOnceWith(payload.runId);
    expect(notifications.publishInTx).toHaveBeenCalledTimes(1);
  }, 60_000);

  it("[AC-M1.7.F02] a job that fails after the claim ends the run through its dead letter", async () => {
    const payload = await newRun();
    await send(payload);
    const start = vi
      .spyOn(execution, "startStageInTx")
      .mockRejectedValueOnce(new UnavailableError("database"));
    try {
      expect(await workUntilFinished(payload)).toMatchObject({
        outcome: "execution_error",
        outcomeReason: "worker_interrupted",
      });
    } finally {
      start.mockRestore();
    }
    // The failed attempt opened the stages once; the recovery did not open them again.
    expect(runner.forRun).toHaveBeenCalledTimes(1);
    expect(docker.removeLeftovers).toHaveBeenCalledExactlyOnceWith(payload.runId);
    expect(notifications.publishInTx).toHaveBeenCalledTimes(1);
  }, 60_000);
});
