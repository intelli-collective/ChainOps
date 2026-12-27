import { ConfigService } from "@nestjs/config";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExecuteRunPayload, JobId, m1, m4, m5, ProjectId, RunId } from "@chainops/contracts";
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
} from "../../../../test/support/stand-ins/m4/index.js";
import {
  PermissionStandIn,
  STAND_IN_CORRELATION_ID,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { BuildStageService } from "../application/build-stage.service.js";
import type { TestStageService } from "../application/test-stage.service.js";
import { StageCommandService } from "../application/stage-command.service.js";
import type { RunDockerClient } from "../infra/docker/run-docker.client.js";
import { PipelineConfigRepository } from "../infra/pipeline-config.repository.js";
import type { CheckoutStageService } from "../application/checkout-stage.service.js";
import { RunFinalizeService } from "../application/run-finalize.service.js";
import { RunRecoveryService } from "../application/run-recovery.service.js";
import { RunReadServiceImpl } from "../application/run-read.service.js";
import type { RunSandboxService } from "../application/run-sandbox.service.js";
import { StageRunnerService } from "../application/stage-runner.service.js";
import { STAGE_ORDER } from "../domain/run-status.js";
import { LOG_CUT_MARKER, type StageLog } from "../domain/stage-log.js";
import { RunLogStore, RunLogStoreError } from "../infra/logs/run-log-store.fs.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { ExecuteRunHandler } from "./execute-run.handler.js";

const projectId = fx.project.chainVault.id;
const orgId = fx.org.chainOpsTeam.id;
const jobId = "019ae000-0000-7000-8000-000000000155" as JobId;

describe("m1.execute-run", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let db: DatabaseService;
  const runs = new RunsRepository();
  let runNumber = 128;
  let storageDir: string;
  let logStore: RunLogStore;
  const logConfig = { CHAINOPS_RUN_LOG_STAGE_MAX_MB: 5, CHAINOPS_RUN_LOG_TOTAL_MAX_MB: 20 };

  beforeAll(async () => {
    storageDir = await mkdtemp(join(tmpdir(), "chainops-logs-"));
    logStore = new RunLogStore(new ConfigService({ CHAINOPS_STORAGE_DIR: storageDir }));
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
      await rm(storageDir, { recursive: true, force: true });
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
      orgId,
      projectId,
      runId: run.id,
      correlationId: STAND_IN_CORRELATION_ID,
      actor: { kind: "system", component: "m1.run-executor" },
    };
  }

  // The real checkout needs GitHub and Docker; its own spec covers it.
  const checkout = {
    checkout: vi.fn((_run: unknown, log: StageLog) => {
      log.writeLine("This stage does not do any work yet.");
      return Promise.resolve({ status: "passed", containerId: "d".repeat(64) });
    }),
    remove: vi.fn(() => Promise.resolve(true)),
  };

  // The real Build stage needs Docker; its own specs cover it.
  const build = {
    build: vi.fn((_run: unknown, log: StageLog) => {
      log.writeLine("Build stand-in.");
      return Promise.resolve({ status: "passed" });
    }),
  };

  // M4's real hook is covered by its own spec; here only M1's call to it is checked.
  const noEntry = { approvalEntryCreated: false, approvalStatus: null, approvalSource: null };
  const governance = {
    onRunFinalizedInTx: vi.fn<m4.GovernanceService["onRunFinalizedInTx"]>(() =>
      Promise.resolve(noEntry),
    ),
    getRunGovernance: vi.fn(),
  };

  const notifications = {
    publishInTx: vi.fn<m5.NotificationService["publishInTx"]>(() =>
      Promise.resolve("job" as JobId),
    ),
  };

  // The real Test stage needs Docker; its own spec covers it.
  const testStage = {
    test: vi.fn((_run: unknown, log: StageLog) => {
      log.writeLine("Test stand-in.");
      return Promise.resolve({ status: "passed" });
    }),
  };

  // The real sandbox needs Docker; its own unit spec and the contract suite cover it.
  const sandboxes = {
    open: vi.fn((target: { runId: RunId }) =>
      Promise.resolve({ capability: { runId: target.runId }, close: () => undefined }),
    ),
  };

  const docker = { removeLeftovers: vi.fn(() => Promise.resolve()) };

  function worker(
    m4Stages = new StageServiceStandIn(),
    permissions: m5.PermissionService = new PermissionStandIn({ allow: ["system.run.execute"] }),
    runRead: m1.RunReadService = new RunReadServiceImpl(db, runs),
    logs: RunLogStore = logStore,
    config: Record<string, number> = logConfig,
    buildStage: BuildStageService = build as unknown as BuildStageService,
    testStageService: TestStageService = testStage as unknown as TestStageService,
  ) {
    const register = vi.fn<m1.QueueService["register"]>();
    const onDeadLetter = vi.fn<m1.QueueService["onDeadLetter"]>();
    const execution = new RunExecutionRepository();
    const finalize = new RunFinalizeService(execution, governance, notifications);
    const handler = new ExecuteRunHandler(
      {
        register,
        sendInTx: vi.fn(),
        every: vi.fn(),
        providePeriodicPayloads: vi.fn(),
        onDeadLetter,
        deleteJob: vi.fn(),
      },
      permissions,
      db,
      new RunExecutionRepository(),
      new StageRunnerService(
        runRead,
        m4Stages,
        checkout as unknown as CheckoutStageService,
        buildStage,
        testStageService,
        sandboxes as unknown as RunSandboxService,
      ),
      finalize,
      logs,
      new ConfigService(config),
      new RunRecoveryService(db, execution, finalize, docker as unknown as RunDockerClient),
    );
    handler.onModuleInit();
    expect(register).toHaveBeenCalledExactlyOnceWith("m1.execute-run", expect.any(Function));
    const callback = register.mock.calls[0]?.[1];
    if (!callback) throw new Error("execute-run handler was not registered");
    expect(onDeadLetter).toHaveBeenCalledExactlyOnceWith("m1.execute-run", expect.any(Function));
    const deadLetter = onDeadLetter.mock.calls[0]?.[1];
    if (!deadLetter) throw new Error("execute-run dead-letter handler was not registered");
    return {
      m4Stages,
      deliver: (payload: ExecuteRunPayload, retryCount = 0) =>
        callback({ id: jobId, queue: "m1.execute-run", data: payload, retryCount }),
      deadLetter: (payload: ExecuteRunPayload) =>
        deadLetter({
          id: jobId,
          queue: "m1.execute-run",
          data: payload,
          retryCount: 0,
          sourceJobId: jobId,
        }),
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
    await first.deliver(payload);
    expect(await state(payload.runId)).toEqual(result);
  });

  it("[AC-M1.4.F02] stores a log for every stage that ran and none for a skipped one", async () => {
    const payload = await newRun();
    const { deliver } = worker(
      new StageServiceStandIn({
        slither: { ...cleanSlitherResult, status: "failed", failureReason: "timeout" },
      }),
    );
    await deliver(payload);
    const { stages } = await state(payload.runId);
    expect(stages.map(({ logStorageKey }) => logStorageKey !== null)).toEqual([
      true,
      true,
      true,
      true,
      false,
      true,
    ]);
    const slither = stages.find(({ name }) => name === "slither");
    await expect(logStore.read(slither?.logStorageKey ?? "")).resolves.toBe("Slither failed\n");
  });

  it("[AC-M1.4.F02] caps the logs of the whole run, not only of one stage", async () => {
    const payload = await newRun();
    // 50 bytes in total: room for one stub line.
    const { deliver } = worker(undefined, undefined, undefined, undefined, {
      ...logConfig,
      CHAINOPS_RUN_LOG_TOTAL_MAX_MB: 50 / (1024 * 1024),
    });
    await deliver(payload);
    const { stages } = await state(payload.runId);
    expect(stages.map(({ isLogTruncated }) => isLogTruncated)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
    ]);
    await expect(logStore.read(stages[1]?.logStorageKey ?? "")).resolves.toBe(LOG_CUT_MARKER);
  });

  it("[AC-M1.4.F02] a log that cannot be stored does not change the run's result", async () => {
    const payload = await newRun();
    const logs = new RunLogStore(new ConfigService({ CHAINOPS_STORAGE_DIR: storageDir }));
    vi.spyOn(logs, "write").mockRejectedValue(new RunLogStoreError("EACCES"));
    await worker(undefined, undefined, undefined, logs).deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "passed" });
    expect(stages.map(({ logStorageKey }) => logStorageKey)).toEqual(STAGE_ORDER.map(() => null));
  });

  /** The real Build stage and command runner over a Docker client that answers like a container. */
  function realBuild(exit: (command: string) => number, echo?: string) {
    const docker = {
      attachBuildNetwork: vi.fn(() => Promise.resolve()),
      killProcesses: vi.fn(() => Promise.resolve()),
      detachNetworks: vi.fn(() => Promise.resolve()),
      getArchive: vi.fn(() => Promise.resolve(new Uint8Array([1]))),
      exec: vi.fn(
        (
          _id: string,
          _runId: string,
          spec: { Cmd: string[]; Env: string[] },
          onOutput: (text: string) => void,
        ) => {
          const value = spec.Env.find((entry) => entry.startsWith("DEMO_VALUE="))?.slice(11);
          if (echo !== undefined && value !== undefined) {
            // The value is split across two chunks, plain and as base64.
            onOutput(`plain ${value.slice(0, 6)}`);
            onOutput(`${value.slice(6)}\nbase64 ${Buffer.from(value).toString("base64")}\n`);
          }
          return Promise.resolve(exit(spec.Cmd.at(-1) ?? ""));
        },
      ),
    };
    const ingest = {
      ingestFromTar: vi.fn(() =>
        Promise.resolve({ ok: true as const, artifacts: [], reused: false }),
      ),
    };
    return new BuildStageService(
      db,
      runs,
      new PipelineConfigRepository(),
      new StageCommandService(docker as unknown as RunDockerClient),
      docker as unknown as RunDockerClient,
      ingest as never,
      new ConfigService({
        CHAINOPS_STAGE_TIMEOUT_BUILD_MINUTES: 9,
        CHAINOPS_RUN_ARTIFACTS_MAX_MB: 50,
      }),
      echo === undefined ? {} : { DEMO_VALUE: echo },
    );
  }

  it("[#197] a secret echoed by a build command is masked in the stored log", async () => {
    const payload = await newRun();
    // A test-only value, not a credential.
    const echoed = "fixture-value-1234";
    await worker(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      realBuild(() => 0, echoed),
    ).deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "passed" });
    const stored = await logStore.read(
      stages.find(({ name }) => name === "build")?.logStorageKey ?? "",
    );
    expect(stored).toContain("***");
    expect(stored).not.toContain(echoed);
    expect(stored).not.toContain(Buffer.from(echoed).toString("base64"));
  });

  it("[AC-M1.4.F01] a compile error ends Compile failed and the later stages are skipped", async () => {
    const payload = await newRun();
    await worker(
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
      realBuild((command) => (command.includes("compile") ? 1 : 0)),
    ).deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "compile_failed" });
    expect(stages.map(({ name, status }) => `${name}:${status}`)).toEqual([
      "checkout:passed",
      "build:failed",
      "test:skipped",
      "slither:skipped",
      "policy:skipped",
      "cleanup:passed",
    ]);
    expect(stages.find(({ name }) => name === "build")?.summary).toBe("Compile failed");
  });

  it("[AC-M1.4.F01] a failing test ends Test failed and the later stages are skipped", async () => {
    const payload = await newRun();
    const failing = {
      test: () =>
        Promise.resolve({
          status: "failed",
          summary: "Tests failed",
          outcome: "test_failed",
        }),
    } as unknown as TestStageService;
    await worker(undefined, undefined, undefined, undefined, undefined, undefined, failing).deliver(
      payload,
    );
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "test_failed" });
    expect(stages.map(({ name, status }) => `${name}:${status}`)).toEqual([
      "checkout:passed",
      "build:passed",
      "test:failed",
      "slither:skipped",
      "policy:skipped",
      "cleanup:passed",
    ]);
    expect(stages.find(({ name }) => name === "test")?.summary).toBe("Tests failed");
  });

  it("[AC-M1.4.F01] a test past its time limit ends Execution error", async () => {
    const payload = await newRun();
    const slow = {
      test: () =>
        Promise.resolve({
          status: "failed",
          summary: "Test timed out",
          outcome: "execution_error",
        }),
    } as unknown as TestStageService;
    await worker(undefined, undefined, undefined, undefined, undefined, undefined, slow).deliver(
      payload,
    );
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "execution_error" });
    expect(stages.find(({ name }) => name === "test")?.summary).toBe("Test timed out");
  });

  it("[AC-M1.4.F02] removes the log of a stage whose run ended meanwhile", async () => {
    const payload = await newRun();
    const logs = new RunLogStore(new ConfigService({ CHAINOPS_STORAGE_DIR: storageDir }));
    let key = "";
    vi.spyOn(logs, "write").mockImplementation(async (...args) => {
      key = await logStore.write(...args);
      await db.withTransaction((tx) =>
        tx
          .update(pipelineRuns)
          .set({ outcome: "cancelled", outcomeAt: new Date() })
          .where(eq(pipelineRuns.id, payload.runId)),
      );
      return key;
    });
    await worker(undefined, undefined, undefined, logs).deliver(payload);
    expect(key).not.toBe("");
    await expect(logStore.read(key)).rejects.toThrow(RunLogStoreError);
  });

  it("[AC-M1.4.F01] records a commit only on a run that has none", async () => {
    const payload = await newRun();
    const execution = new RunExecutionRepository();
    const record = (sha: string) =>
      db.withTransaction((tx) => execution.recordCommitInTx(tx, payload, sha));

    await record("c".repeat(40));
    expect((await state(payload.runId)).run?.commitSha).toBe("a".repeat(40));

    await db.withTransaction((tx) =>
      tx.update(pipelineRuns).set({ commitSha: null }).where(eq(pipelineRuns.id, payload.runId)),
    );
    await record("c".repeat(40));
    expect((await state(payload.runId)).run?.commitSha).toBe("c".repeat(40));
  });

  it("[AC-M1.4.F01] a failed checkout ends as Execution error and removes the container", async () => {
    const payload = await newRun();
    checkout.checkout.mockResolvedValueOnce({
      status: "failed",
      summary: "Commit not found on GitHub",
      containerId: "e".repeat(64),
    } as never);
    checkout.remove.mockClear();
    await worker().deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "execution_error" });
    expect(stages.map(({ status }) => status)).toEqual([
      "failed",
      "skipped",
      "skipped",
      "skipped",
      "skipped",
      "passed",
    ]);
    expect(checkout.remove).toHaveBeenCalledExactlyOnceWith("e".repeat(64), payload.runId);
  });

  it("[AC-M1.4.F01] removes the container when the run ended while a stage ran", async () => {
    const payload = await newRun();
    checkout.checkout.mockImplementationOnce(async () => {
      await db.withTransaction((tx) =>
        tx
          .update(pipelineRuns)
          .set({ outcome: "cancelled", outcomeAt: new Date() })
          .where(eq(pipelineRuns.id, payload.runId)),
      );
      return { status: "passed", containerId: "f".repeat(64) };
    });
    checkout.remove.mockClear();
    await worker().deliver(payload);
    expect(checkout.remove).toHaveBeenCalledExactlyOnceWith("f".repeat(64), payload.runId);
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

  it("[AC-M1.4.F01] a passed run is handed to M4 once, with the policy evaluation id", async () => {
    const payload = await newRun();
    governance.onRunFinalizedInTx.mockClear();
    await worker().deliver(payload);
    expect(governance.onRunFinalizedInTx).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.objectContaining({ projectId }),
      expect.objectContaining({
        runId: payload.runId,
        projectId,
        outcome: "passed",
        policyEvaluationId: allowedPolicyResult.policyEvaluationId,
      }),
    );
  });

  it("[AC-M1.4.F01] a blocked run is handed to M4 as policy_blocked, which makes no entry", async () => {
    const payload = await newRun();
    governance.onRunFinalizedInTx.mockClear();
    await worker(
      new StageServiceStandIn({ policy: ok({ ...allowedPolicyResult, decision: "blocked" }) }),
    ).deliver(payload);
    expect(governance.onRunFinalizedInTx).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ outcome: "policy_blocked" }),
    );
  });

  it("[AC-M1.4.F01] a failed run announces run.failed once, to its author", async () => {
    const payload = await newRun();
    notifications.publishInTx.mockClear();
    await worker(undefined, undefined, undefined, undefined, undefined, undefined, {
      test: () =>
        Promise.resolve({ status: "failed", summary: "Tests failed", outcome: "test_failed" }),
    } as unknown as TestStageService).deliver(payload);
    expect(notifications.publishInTx).toHaveBeenCalledTimes(1);
    expect(notifications.publishInTx.mock.calls[0]?.[2]).toMatchObject({
      type: "run.failed",
      projectId,
      data: { runId: payload.runId, outcome: "test_failed", commitSha: "a".repeat(40) },
    });
  });

  it("[AC-M1.4.F01] a passed run announces no failure", async () => {
    const payload = await newRun();
    notifications.publishInTx.mockClear();
    await worker().deliver(payload);
    expect(notifications.publishInTx).not.toHaveBeenCalled();
  });

  it("[AC-M1.7.F01] a second delivery of a finished run does not hand it on again", async () => {
    const payload = await newRun();
    await worker().deliver(payload);
    governance.onRunFinalizedInTx.mockClear();
    await worker().deliver(payload);
    expect(governance.onRunFinalizedInTx).not.toHaveBeenCalled();
  });

  it("[AC-M1.4.F01] if M4 cannot take the run, the outcome is not written", async () => {
    const payload = await newRun();
    governance.onRunFinalizedInTx.mockRejectedValueOnce(new UnavailableError("database"));
    await expect(worker().deliver(payload)).rejects.toThrow();
    const { run } = await state(payload.runId);
    expect(run?.outcome).toBeNull();
  });

  it("[AC-M1.4.F01] maps a blocked policy decision to policy_blocked and runs Cleanup", async () => {
    const payload = await newRun();
    const { deliver } = worker(
      new StageServiceStandIn({ policy: ok({ ...allowedPolicyResult, decision: "blocked" }) }),
    );
    await deliver(payload);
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
      "failed",
      "skipped",
      "skipped",
      "skipped",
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

  it("[#241] a cancel requested before any stage starts skips every stage but Cleanup", async () => {
    const payload = await newRun();
    await db.withTransaction((tx) =>
      tx
        .update(pipelineRuns)
        .set({ cancelRequestedByUserId: fx.user.developer.id, cancelRequestedAt: new Date() })
        .where(eq(pipelineRuns.id, payload.runId)),
    );
    await worker().deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "cancelled" });
    expect(stages.map(({ name, status }) => `${name}:${status}`)).toEqual([
      "checkout:skipped",
      "build:skipped",
      "test:skipped",
      "slither:skipped",
      "policy:skipped",
      "cleanup:passed",
    ]);
  });

  it("[#241] a cancel requested between stages wins over starting the next one, outcome written once", async () => {
    const payload = await newRun();
    checkout.checkout.mockImplementationOnce(async () => {
      await db.withTransaction((tx) =>
        tx
          .update(pipelineRuns)
          .set({ cancelRequestedByUserId: fx.user.developer.id, cancelRequestedAt: new Date() })
          .where(eq(pipelineRuns.id, payload.runId)),
      );
      return { status: "passed", containerId: "a1".repeat(32) };
    });
    governance.onRunFinalizedInTx.mockClear();
    await worker().deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "cancelled" });
    expect(stages.map(({ name, status }) => `${name}:${status}`)).toEqual([
      "checkout:passed",
      "build:skipped",
      "test:skipped",
      "slither:skipped",
      "policy:skipped",
      "cleanup:passed",
    ]);
    expect(governance.onRunFinalizedInTx).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ outcome: "cancelled" }),
    );
    // A second delivery (retry) must not hand the run on again or move it off Finished.
    await worker().deliver(payload);
    expect(governance.onRunFinalizedInTx).toHaveBeenCalledTimes(1);
  });

  it("[#241] a stage killed by m1.cancel-run reads as cancelled, not execution_error", async () => {
    const payload = await newRun();
    // The cancel request lands while the stage is in flight (its container is being killed),
    // not before it starts: the loop-top check would otherwise skip it outright (ADR-026 r1.5).
    checkout.checkout.mockImplementationOnce(async () => {
      await db.withTransaction((tx) =>
        tx
          .update(pipelineRuns)
          .set({ cancelRequestedByUserId: fx.user.developer.id, cancelRequestedAt: new Date() })
          .where(eq(pipelineRuns.id, payload.runId)),
      );
      return { status: "failed", summary: "Stage unavailable", containerId: "c3".repeat(32) };
    });
    await worker().deliver(payload);
    const { run, stages } = await state(payload.runId);
    expect(run).toMatchObject({ status: "finished", outcome: "cancelled" });
    expect(stages.map(({ name, status }) => `${name}:${status}`)).toEqual([
      "checkout:cancelled",
      "build:skipped",
      "test:skipped",
      "slither:skipped",
      "policy:skipped",
      "cleanup:passed",
    ]);
  });

  it("[AC-M1.7.F01] refuses to claim a run ID scoped to another project", async () => {
    const payload = await newRun();
    const { deliver, m4Stages } = worker();
    const otherProject = "019ae000-0000-7000-8000-000000000399" as ProjectId;
    await deliver({ ...payload, projectId: otherProject });
    expect(await state(payload.runId)).toMatchObject({ run: { status: "queued" }, stages: [] });
    expect(m4Stages.calls).toEqual([]);
  });

  describe("[#240] a run whose worker is gone", () => {
    /** Leaves the run as a killed worker does: `passed` stages done, the next one Running. */
    async function crashedRun(passed: number): Promise<ExecuteRunPayload> {
      const payload = await newRun();
      const execution = new RunExecutionRepository();
      await db.withTransaction(async (tx) => {
        await execution.claimInTx(tx, payload);
        for (const [index, name] of STAGE_ORDER.slice(0, passed + 1).entries()) {
          const startedAt = await execution.startStageInTx(tx, payload, name, null);
          if (index === passed || !startedAt) continue;
          await execution.completeStageInTx(
            tx,
            payload,
            { name, status: "passed", startedAt },
            null,
          );
        }
      });
      governance.onRunFinalizedInTx.mockClear();
      notifications.publishInTx.mockClear();
      docker.removeLeftovers.mockClear();
      return payload;
    }

    const stageStates = async (runId: RunId) =>
      (await state(runId)).stages.map(({ name, status }) => `${name}:${status}`);

    it("[AC-M1.7.F02] a redelivered job ends the run and never runs a stage again", async () => {
      const payload = await crashedRun(1);
      const { deliver, m4Stages } = worker();
      checkout.checkout.mockClear();
      await deliver(payload, 1);
      const { run, stages } = await state(payload.runId);
      expect(run).toMatchObject({
        status: "finished",
        outcome: "execution_error",
        outcomeReason: "Worker interrupted",
      });
      expect(run?.finishedAt).toBeInstanceOf(Date);
      expect(await stageStates(payload.runId)).toEqual([
        "checkout:passed",
        "build:failed",
        "test:skipped",
        "slither:skipped",
        "policy:skipped",
        "cleanup:passed",
      ]);
      expect(stages[1]?.summary).toBe("Worker interrupted");
      expect(checkout.checkout).not.toHaveBeenCalled();
      expect(m4Stages.calls).toEqual([]);
      expect(docker.removeLeftovers).toHaveBeenCalledExactlyOnceWith(payload.runId);
    });

    it("[AC-M1.7.F02] recovering twice announces the failed run once", async () => {
      const payload = await crashedRun(1);
      const { deliver, deadLetter } = worker();
      await deliver(payload, 1);
      const ended = await state(payload.runId);
      await deliver(payload, 2);
      await deadLetter(payload);
      expect(await state(payload.runId)).toEqual(ended);
      expect(notifications.publishInTx).toHaveBeenCalledTimes(1);
      expect(governance.onRunFinalizedInTx).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        expect.objectContaining({ projectId }),
        expect.objectContaining({ runId: payload.runId, outcome: "execution_error" }),
      );
    });

    it("[AC-M1.7.F01] a duplicate delivery does not touch a run that is still working", async () => {
      const payload = await crashedRun(1);
      const before = await state(payload.runId);
      await worker().deliver(payload, 0);
      expect(await state(payload.runId)).toEqual(before);
      expect(docker.removeLeftovers).not.toHaveBeenCalled();
    });

    it("[AC-M1.7.F02] an error after the claim ends the run through the dead letter", async () => {
      const payload = await newRun();
      const { deliver, deadLetter } = worker();
      const start = vi
        .spyOn(RunExecutionRepository.prototype, "startStageInTx")
        .mockRejectedValueOnce(new UnavailableError("database"));
      await expect(deliver(payload)).rejects.toThrow("Run interrupted after claim");
      start.mockRestore();
      expect((await state(payload.runId)).run).toMatchObject({ status: "running", outcome: null });
      await deadLetter(payload);
      expect((await state(payload.runId)).run).toMatchObject({
        status: "finished",
        outcome: "execution_error",
        outcomeReason: "Worker interrupted",
      });
      // No stage had started, so none is shown as failed.
      expect(await stageStates(payload.runId)).toEqual([
        "checkout:skipped",
        "build:skipped",
        "test:skipped",
        "slither:skipped",
        "policy:skipped",
        "cleanup:passed",
      ]);
    });

    it("[AC-M1.7.F01] the dead letter of a run that never started stays visible", async () => {
      const payload = await newRun();
      await expect(worker().deadLetter(payload)).rejects.toThrow("Run never started");
      expect(await state(payload.runId)).toMatchObject({ run: { status: "queued" }, stages: [] });
    });

    it.each(["pending", "running"] as const)(
      "[AC-M1.7.F02] keeps a decided outcome when the worker died with Cleanup %s",
      async (cleanup) => {
        const payload = await crashedRun(4);
        const execution = new RunExecutionRepository();
        await db.withTransaction(async (tx) => {
          const stage = { name: "policy", status: "passed", startedAt: new Date() } as const;
          await execution.completeStageInTx(tx, payload, stage, null, "passed");
          if (cleanup === "running")
            await execution.startStageInTx(tx, payload, "cleanup", "passed");
        });
        const decidedAt = (await state(payload.runId)).run?.outcomeAt;
        await worker().deliver(payload, 1);
        expect((await state(payload.runId)).run).toMatchObject({
          status: "finished",
          outcome: "passed",
          outcomeAt: decidedAt,
        });
        expect(await stageStates(payload.runId)).toEqual(
          STAGE_ORDER.map((name) => `${name}:passed`),
        );
        expect(governance.onRunFinalizedInTx).not.toHaveBeenCalled();
        expect(notifications.publishInTx).not.toHaveBeenCalled();
      },
    );

    it("[AC-M1.7.F02] a cancel requested before the crash ends as Cancelled", async () => {
      const payload = await crashedRun(1);
      await db.withTransaction((tx) =>
        tx
          .update(pipelineRuns)
          .set({ cancelRequestedByUserId: fx.user.developer.id, cancelRequestedAt: new Date() })
          .where(eq(pipelineRuns.id, payload.runId)),
      );
      await worker().deliver(payload, 1);
      expect((await state(payload.runId)).run).toMatchObject({
        status: "finished",
        outcome: "cancelled",
        outcomeReason: "Cancelled",
      });
      expect((await stageStates(payload.runId))[1]).toBe("build:cancelled");
      expect(notifications.publishInTx).not.toHaveBeenCalled();
    });

    it("[AC-M1.7.F02] a container that stays fails Cleanup only, and the run still ends", async () => {
      const payload = await crashedRun(1);
      docker.removeLeftovers.mockRejectedValueOnce(new UnavailableError("docker"));
      await worker().deliver(payload, 1);
      const { run, stages } = await state(payload.runId);
      expect(run).toMatchObject({ status: "finished", outcome: "execution_error" });
      expect(stages.at(-1)).toMatchObject({ status: "failed", summary: "Cleanup failed" });
    });

    it("[AC-M1.7.F02] a recovery that stopped half-way is completed by the next one", async () => {
      const payload = await crashedRun(1);
      const finish = vi
        .spyOn(RunExecutionRepository.prototype, "finishInterruptedInTx")
        .mockRejectedValueOnce(new UnavailableError("database"));
      const { deliver } = worker();
      await expect(deliver(payload, 1)).rejects.toThrow("database");
      finish.mockRestore();
      expect((await state(payload.runId)).run).toMatchObject({
        status: "running",
        outcome: "execution_error",
      });
      await deliver(payload, 2);
      expect((await state(payload.runId)).run).toMatchObject({ status: "finished" });
      expect(notifications.publishInTx).toHaveBeenCalledTimes(1);
    });

    it("[AC-M1.7.F02] drops the late stage result of the old worker", async () => {
      const payload = await newRun();
      const m4Stages = new StageServiceStandIn();
      const other = worker();
      vi.spyOn(m4Stages, "runSlither").mockImplementation(async () => {
        await other.deliver(payload, 1);
        return cleanSlitherResult;
      });
      await worker(m4Stages).deliver(payload);
      const { run } = await state(payload.runId);
      expect(run).toMatchObject({ status: "finished", outcome: "execution_error" });
      expect((await stageStates(payload.runId)).slice(3)).toEqual([
        "slither:failed",
        "policy:skipped",
        "cleanup:passed",
      ]);
    });
  });
});
