// M1's finalize call against the real M4 governance service and the real M5 notification
// service (review warnings R224-03 and R224-04 of #224). The outcome is still uncommitted when
// M4 runs, exactly as in the handler.
import { m4, m5, type CallContext, type RunId, type RunOutcome } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRunningRunWithPolicy } from "../../../../test/support/m1/finalize-runs.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { RunExecutionRepository } from "../infra/run-execution.repository.js";
import { RunFinalizeService } from "./run-finalize.service.js";

const projectId = fx.project.chainVault.id;
const ctx: CallContext = {
  ...userCtx(fx.user.developer.id),
  actor: { kind: "system", component: "m1.run-executor" },
};

describe("RunFinalizeService with the real M4 and M5 services", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let db: DatabaseService;
  let finalize: RunFinalizeService;
  let governance: m4.GovernanceService;
  let runNumber = 20_000;
  let version = 0;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "auto");
    app = await createApi();
    db = app.get(DatabaseService);
    governance = app.get(m4.GOVERNANCE_SERVICE);
    finalize = new RunFinalizeService(
      new RunExecutionRepository(),
      governance,
      app.get(m5.NOTIFICATION_SERVICE),
    );
    await app.get(QueueService).start();
    await db.withTransaction(async (tx) => {
      await seedTenancy(tx);
      await seedRun128(tx);
    });
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  async function run(
    outcome: RunOutcome,
    options: Parameters<typeof seedRunningRunWithPolicy>[2] extends infer O
      ? Partial<O>
      : never = {},
  ) {
    const seeded = await db.withTransaction((tx) =>
      seedRunningRunWithPolicy(tx, ++runNumber, {
        decision: outcome === "policy_blocked" ? "blocked" : "allowed",
        policyVersion: ++version,
        ...options,
      }),
    );
    // As in the handler: the outcome and its consequences share one transaction, so M4 reads
    // the run on another connection while the outcome is still uncommitted.
    await db.withTransaction(async (tx) => {
      await tx
        .update(pipelineRuns)
        .set({ status: "finished", outcome })
        .where(eq(pipelineRuns.id, seeded.runId));
      await finalize.finalizeInTx(
        tx,
        ctx,
        { projectId, runId: seeded.runId },
        outcome,
        seeded.policyEvaluationId,
      );
    });
    return seeded.runId;
  }

  async function effects(runId: RunId) {
    const { rows } = await db.db.execute<{ entries: number; failedJobs: number }>(sql`
      SELECT
        (SELECT count(*)::int FROM governance.run_governance WHERE run_id = ${runId}) AS entries,
        (SELECT count(*)::int FROM pgboss.job WHERE name = 'm5.deliver-notification'
           AND data->'data'->>'runId' = ${runId} AND data->>'type' = 'run.failed') AS "failedJobs"
    `);
    return rows[0];
  }

  it("[R224-03] a passed run on main gets an approval entry from M4 and no run.failed", async () => {
    const runId = await run("passed");
    expect(await effects(runId)).toEqual({ entries: 1, failedJobs: 0 });
    const views = await governance.getRunGovernance(ctx, [runId]);
    expect(views.get(runId)).toMatchObject({ approvalStatus: "pending_approval" });
  });

  it("[R224-03] a policy-blocked run gets no approval entry and one run.failed", async () => {
    const runId = await run("policy_blocked");
    expect(await effects(runId)).toEqual({ entries: 0, failedJobs: 1 });
  });

  it("[R224-03] a failed test gets no approval entry and one run.failed", async () => {
    const runId = await run("test_failed");
    expect(await effects(runId)).toEqual({ entries: 0, failedJobs: 1 });
  });

  it("[R224-04] a run without a commit sha is finalized but sends no run.failed", async () => {
    const runId = await run("execution_error", { commitSha: null });
    expect(await effects(runId)).toEqual({ entries: 0, failedJobs: 0 });
  });

  it("[R224-03] M4 refuses a caller that is not the run executor, and nothing is written", async () => {
    const seeded = await db.withTransaction((tx) =>
      seedRunningRunWithPolicy(tx, ++runNumber, { decision: "allowed", policyVersion: ++version }),
    );
    const wrong: CallContext = {
      ...ctx,
      actor: { kind: "system", component: "m1.other" as never },
    };
    await expect(
      db.withTransaction((tx) =>
        finalize.finalizeInTx(
          tx,
          wrong,
          { projectId, runId: seeded.runId },
          "passed",
          seeded.policyEvaluationId,
        ),
      ),
    ).rejects.toThrow();
    expect(await effects(seeded.runId)).toEqual({ entries: 0, failedJobs: 0 });
  });
});
