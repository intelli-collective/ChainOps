import type { ExecuteRunPayload, JobId, m1, m5, ProjectId, RunId } from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import {
  allowedPolicyResult,
  cleanSlitherResult,
  StageServiceStandIn,
  GovernanceServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import {
  PermissionStandIn,
  NotificationStandIn,
  STAND_IN_CORRELATION_ID,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { RunReadServiceImpl } from "../application/run-read.service.js";
import { StageRunnerService } from "../application/stage-runner.service.js";
import { STAGE_ORDER } from "../domain/run-status.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { ExecuteRunHandler } from "./execute-run.handler.js";
import { FinalizeRunService } from "../application/finalize-run.service.js";

const projectId = fx.project.chainVault.id;
const orgId = fx.org.chainOpsTeam.id;
const jobId = "019ae000-0000-7000-8000-000000000155" as JobId;

describe("m1.execute-run", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService;
  const runs = new RunsRepository();
  let runNumber = 128;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    db = new DatabaseService("worker");
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
    });
  });

  afterAll(async () => {
    try {
      await db?.onApplicationShutdown();
    } finally {
      await database?.stop();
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
          configVersionId: m1Ids.configV1,
          correlationId: STAND_IN_CORRELATION_ID,
          triggeredByUserId: fx.user.pm.id,
          commitSha: "a".repeat(40),
        })
        .returning({ id: pipelineRuns.id }),
    );
    if (!run) throw new Error("test run was not inserted");
    return {
      v: 1,
      orgId,
      projectId,
      runId: run.id,
      correlationId: STAND_IN_CORRELATION_ID,
      actor: { kind: "system", component: "m1.run-executor" },
    };
  }

  function worker(
    m4Stages = new StageServiceStandIn(),
    permissions: m5.PermissionService = new PermissionStandIn({ allow: ["system.run.execute"] }),
    runRead: m1.RunReadService = new RunReadServiceImpl(db, runs),
    governance = new GovernanceServiceStandIn(),
    notifications = new NotificationStandIn(),
  ) {
    const register = vi.fn<m1.QueueService["register"]>();
    const runner = new StageRunnerService(runRead, m4Stages);
    const execution = new RunExecutionRepository();
    const handler = new ExecuteRunHandler(
      { register, sendInTx: vi.fn(), every: vi.fn(), providePeriodicPayloads: vi.fn() },
      permissions,
      db,
      execution,
      runner,
      new FinalizeRunService(governance, notifications),
    );
    handler.onModuleInit();
    expect(register).toHaveBeenCalledExactlyOnceWith("m1.execute-run", expect.any(Function));
    const callback = register.mock.calls[0]?.[1];
    if (!callback) throw new Error("execute-run handler was not registered");
    return {
      m4Stages,
      governance,
      notifications,
      runner,
      execution,
      deliver: (payload: ExecuteRunPayload) =>
        callback({ id: jobId, queue: "m1.execute-run", data: payload, retryCount: 0 }),
    };
  }

  function state(runId: RunId) {
    return db.withTransaction(async (tx) => ({
      run: (await runs.findByIdsInTx(tx, projectId, [runId]))[0],
      stages: await runs.stagesInTx(tx, projectId, runId),
    }));
  }

  it("[AC-M1.7.F01] two concurrent deliveries execute the run once", async () => {
    const payload = await newRun();
    const first = worker();
    const second = worker();
    await Promise.all([first.deliver(payload), second.deliver(payload)]);
    expect([...first.m4Stages.calls, ...second.m4Stages.calls].map(({ method }) => method)).toEqual(
      ["runSlither", "evaluatePolicy"],
    );
    const result = await state(payload.runId);
    expect(result.run).toMatchObject({ status: "finished", outcome: "passed" });
    expect(result.stages.map(({ name, position, status }) => ({ name, position, status }))).toEqual(
      STAGE_ORDER.map((name, index) => ({ name, position: index + 1, status: "passed" })),
    );
    const handoffs = [
      ...first.governance.finalizedSummaries,
      ...second.governance.finalizedSummaries,
    ];
    expect(handoffs).toHaveLength(1);
    expect(handoffs[0]).toMatchObject({
      runId: payload.runId,
      outcome: "passed",
      policyEvaluationId: allowedPolicyResult.policyEvaluationId,
    });
    expect(first.notifications.published).toHaveLength(0);
    expect(second.notifications.published).toHaveLength(0);
    await first.deliver(payload);
    expect(await state(payload.runId)).toEqual(result);
  });

  it("[AC-M1.4.F01] records scanner failure, skips Policy and runs Cleanup", async () => {
    const payload = await newRun();
    const { deliver, m4Stages } = worker(
      new StageServiceStandIn({
        slither: { ...cleanSlitherResult, status: "failed", failureReason: "timeout" },
      }),
    );
    await deliver(payload);
    const result = await state(payload.runId);
    expect(result.run).toMatchObject({ status: "finished", outcome: "execution_error" });
    expect(result.stages.map(({ status }) => status)).toEqual([
      "passed",
      "passed",
      "passed",
      "failed",
      "skipped",
      "passed",
    ]);
    expect(m4Stages.calls).toEqual([{ method: "runSlither", runId: payload.runId }]);
  });

  async function expectFinished(runId: RunId, outcome: string, statuses: string[]) {
    const result = await state(runId);
    expect(result.run).toMatchObject({ status: "finished", outcome });
    expect(result.stages.map(({ status }) => status)).toEqual(statuses);
  }

  it("[AC-M1.4.F01] maps a blocked policy decision to policy_blocked and runs Cleanup", async () => {
    const payload = await newRun();
    const { deliver, governance, notifications } = worker(
      new StageServiceStandIn({ policy: ok({ ...allowedPolicyResult, decision: "blocked" }) }),
    );
    await deliver(payload);
    await deliver(payload);
    expect(governance.finalizedSummaries).toHaveLength(1);
    expect(
      (
        await governance.getRunGovernance(
          {
            actor: payload.actor,
            organizationId: orgId,
            projectId,
            correlationId: payload.correlationId,
          },
          [payload.runId],
        )
      ).get(payload.runId)?.approvalStatus,
    ).toBeNull();
    expect(notifications.publishedOf("run.failed")).toMatchObject([
      {
        eventId: payload.runId,
        hints: { authorUserId: fx.user.pm.id },
        data: { outcome: "policy_blocked", runId: payload.runId, commitSha: "a".repeat(40) },
      },
    ]);
    await expectFinished(payload.runId, "policy_blocked", [
      "passed",
      "passed",
      "passed",
      "passed",
      "passed",
      "passed",
    ]);
  });

  it("[AC-M1.4.F01] maps a review-required policy decision to passed", async () => {
    const payload = await newRun();
    const { deliver } = worker(
      new StageServiceStandIn({
        policy: ok({ ...allowedPolicyResult, decision: "review_required" }),
      }),
    );
    await deliver(payload);
    await expectFinished(payload.runId, "passed", Array<string>(6).fill("passed"));
  });

  it("[AC-M1.4.F01] maps a policy evaluation failure to execution_error and runs Cleanup", async () => {
    const payload = await newRun();
    const { deliver } = worker(
      new StageServiceStandIn({
        policy: fail("notFound", "PLATFORM_NOT_FOUND", "Scan evidence missing."),
      }),
    );
    await deliver(payload);
    await expectFinished(payload.runId, "execution_error", [
      "passed",
      "passed",
      "passed",
      "passed",
      "failed",
      "passed",
    ]);
  });

  it("[AC-M1.4.F01] maps a thrown policy error to execution_error and runs Cleanup", async () => {
    const payload = await newRun();
    const m4Stages = new StageServiceStandIn();
    vi.spyOn(m4Stages, "evaluatePolicy").mockRejectedValue(new UnavailableError("database"));
    await worker(m4Stages).deliver(payload);
    await expectFinished(payload.runId, "execution_error", [
      "passed",
      "passed",
      "passed",
      "passed",
      "failed",
      "passed",
    ]);
  });

  it("[AC-M1.4.F01] maps missing run evidence to execution_error before calling M4", async () => {
    const payload = await newRun();
    const real = new RunReadServiceImpl(db, runs);
    const runRead: m1.RunReadService = Object.assign(Object.create(real) as m1.RunReadService, {
      getEvidence: () => Promise.resolve(fail("notFound", "PLATFORM_NOT_FOUND", "Run not found.")),
    });
    const { deliver, m4Stages } = worker(undefined, undefined, runRead);
    await deliver(payload);
    await expectFinished(payload.runId, "execution_error", [
      "passed",
      "passed",
      "passed",
      "failed",
      "skipped",
      "passed",
    ]);
    expect(m4Stages.calls).toEqual([]);
  });

  it("[AC-M1.7.F01] drops a late stage result after another worker path decides the outcome", async () => {
    const payload = await newRun();
    const m4Stages = new StageServiceStandIn();
    const policy = vi.spyOn(m4Stages, "evaluatePolicy");
    vi.spyOn(m4Stages, "runSlither").mockImplementation(async () => {
      // Model recovery winning while the stage is in flight (ADR-026 r8.1, r8.3).
      await db.withTransaction(async (tx) => {
        await tx
          .update(pipelineRuns)
          .set({ outcome: "execution_error", outcomeReason: "worker interrupted" })
          .where(eq(pipelineRuns.id, payload.runId));
      });
      return cleanSlitherResult;
    });
    await worker(m4Stages).deliver(payload);
    const result = await state(payload.runId);
    expect(result.run).toMatchObject({
      outcome: "execution_error",
      outcomeReason: "worker interrupted",
    });
    expect(result.stages.map(({ status }) => status)).toEqual([
      "passed",
      "passed",
      "passed",
      "running",
      "pending",
      "pending",
    ]);
    expect(policy).not.toHaveBeenCalled();
  });

  it("[AC-M1.4.F01] an archived project refusal prevents a claim", async () => {
    const payload = await newRun();
    const { deliver, m4Stages } = worker(
      new StageServiceStandIn(),
      new PermissionStandIn({
        deny: { "system.run.execute": "PROJECT_ARCHIVED" },
      }),
    );
    await expect(deliver(payload)).rejects.toMatchObject({
      code: "M5_FORBIDDEN",
      message: "PROJECT_ARCHIVED",
    });
    expect(await state(payload.runId)).toMatchObject({ run: { status: "queued" }, stages: [] });
    expect(m4Stages.calls).toEqual([]);
  });

  it("[AC-M1.7.F01] refuses to claim a run ID scoped to another project", async () => {
    const payload = await newRun();
    const { deliver, m4Stages } = worker();
    const otherProject = "019ae000-0000-7000-8000-000000000399" as ProjectId;
    await deliver({ ...payload, projectId: otherProject });
    expect(await state(payload.runId)).toMatchObject({ run: { status: "queued" }, stages: [] });
    expect(m4Stages.calls).toEqual([]);
  });

  it("[AC-T-M1-021] M4 failure rolls back the deciding stage and outcome", async () => {
    const payload = await newRun();
    const governance = new GovernanceServiceStandIn();
    vi.spyOn(governance, "onRunFinalizedInTx").mockRejectedValue(new UnavailableError("database"));
    const { deliver, notifications, runner } = worker(undefined, undefined, undefined, governance);
    const external = runner.forRun(
      {
        actor: payload.actor,
        organizationId: orgId,
        projectId,
        correlationId: payload.correlationId,
      },
      payload.runId,
    );
    const cleanup = vi.spyOn(external, "run");
    vi.spyOn(runner, "forRun").mockReturnValue(external);
    await expect(deliver(payload)).rejects.toMatchObject({ code: "PLATFORM_UNAVAILABLE" });
    const result = await state(payload.runId);
    expect(result.run).toMatchObject({ status: "running", outcome: null, outcomeAt: null });
    expect(result.stages.find(({ name }) => name === "policy")?.status).toBe("running");
    expect(notifications.published).toHaveLength(0);
    expect(cleanup).toHaveBeenCalledWith("cleanup");
  });

  it("[AC-T-M1-021] notification failure rolls back outcome and in-transaction hook writes", async () => {
    const payload = await newRun();
    const governance = new GovernanceServiceStandIn();
    // A consumer stand-in writes only an M1 marker using the handed transaction;
    // this proves rollback without importing the provider's internal tables.
    vi.spyOn(governance, "onRunFinalizedInTx").mockImplementation(async (tx) => {
      await (tx as Tx)
        .update(pipelineRuns)
        .set({ outcomeReason: "hook marker" })
        .where(eq(pipelineRuns.id, payload.runId));
      return { approvalEntryCreated: false, approvalStatus: null, approvalSource: null };
    });
    const notifications = new NotificationStandIn();
    vi.spyOn(notifications, "publishInTx").mockRejectedValue(new UnavailableError("database"));
    const stages = new StageServiceStandIn({
      slither: { ...cleanSlitherResult, status: "failed", failureReason: "timeout" },
    });
    await expect(
      worker(stages, undefined, undefined, governance, notifications).deliver(payload),
    ).rejects.toMatchObject({ code: "PLATFORM_UNAVAILABLE" });
    expect((await state(payload.runId)).run).toMatchObject({ outcome: null, outcomeReason: null });
  });

  it("[AC-T-M1-021] unmatched push author gets no run.failed event", async () => {
    const payload = await newRun();
    await db.withTransaction((tx) =>
      tx
        .update(pipelineRuns)
        .set({ trigger: "push", triggeredByUserId: null })
        .where(eq(pipelineRuns.id, payload.runId)),
    );
    const { deliver, notifications, governance } = worker(
      new StageServiceStandIn({
        slither: { ...cleanSlitherResult, status: "failed", failureReason: "timeout" },
      }),
    );
    await deliver(payload);
    expect(governance.finalizedSummaries).toHaveLength(1);
    expect(notifications.published).toHaveLength(0);
    expect((await state(payload.runId)).run?.outcome).toBe("execution_error");
  });

  it("[AC-T-M1-021] cleanup still runs when its stage-start transaction fails", async () => {
    const payload = await newRun();
    const { deliver, runner, execution } = worker();
    const external = runner.forRun(
      {
        actor: payload.actor,
        organizationId: orgId,
        projectId,
        correlationId: payload.correlationId,
      },
      payload.runId,
    );
    const stageCall = vi.spyOn(external, "run");
    vi.spyOn(runner, "forRun").mockReturnValue(external);
    const startStage = execution.startStageInTx.bind(execution);
    vi.spyOn(execution, "startStageInTx").mockImplementation((tx, run, name, expected) => {
      if (name === "cleanup") return Promise.reject(new UnavailableError("database"));
      return startStage(tx, run, name, expected);
    });
    await expect(deliver(payload)).rejects.toMatchObject({ code: "PLATFORM_UNAVAILABLE" });
    expect(stageCall.mock.calls.filter(([name]) => name === "cleanup")).toHaveLength(1);
    expect((await state(payload.runId)).run?.outcome).toBe("passed");
  });
});
