import { m4, m5, type CallContext, type PolicyDecision, type Tx } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { expectPgError, missingId } from "../../../../test/support/db/evidence-constraints.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedApprovalFixtureRun,
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { GovernanceServiceStandIn, m4Runs } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { policyRulesSchema } from "../domain/policy-rules.schema.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
import { runApprovals } from "../infra/tables/run-approvals.table.js";
import { runGovernance } from "../infra/tables/run-governance.table.js";

const projectId = fx.project.chainVault.id;
const ctx: CallContext = {
  ...userCtx(fx.user.developer.id),
  actor: { kind: "system", component: "m1.run-executor" },
};
const rules = policyRulesSchema.parse({
  schemaVersion: 1,
  blockOnSeverities: ["high"],
  reviewOnSeverities: ["medium"],
  extraRules: [],
});
const none = { approvalEntryCreated: false, approvalStatus: null, approvalSource: null };
const pending = {
  approvalEntryCreated: true,
  approvalStatus: "pending_approval",
  approvalSource: null,
};

type Scenario = {
  summary: m4.RunFinalizedSummary;
  finalize: (overrides?: Partial<m4.RunFinalizedSummary>) => Promise<m4.RunFinalizedResult>;
  read: m4.GovernanceService["getRunGovernance"];
};

const contract = defineContractSuite<Scenario>("C-010 / C-011 GovernanceService", (scenario) => {
  it("[C-010] skips failed and non-main runs", async () => {
    await expect(scenario().finalize({ outcome: "test_failed" })).resolves.toEqual(none);
    await expect(scenario().finalize({ branch: "feature/example" })).resolves.toEqual(none);
  });
  it("[C-010] repeats the same result for a duplicate", async () => {
    await expect(scenario().finalize()).resolves.toEqual(pending);
    await expect(scenario().finalize()).resolves.toEqual(pending);
  });
  it("[C-011] reads the committed entry and omits unknown runs", async () => {
    await scenario().finalize();
    const { summary, read } = scenario();
    const views = await read(ctx, [summary.runId, m4Runs.unknown, summary.runId]);
    expect([...views.keys()]).toEqual([summary.runId]);
    expect(views.get(summary.runId)).toMatchObject({
      approvalStatus: "pending_approval",
      approvalSource: null,
      localEligible: false,
      sepoliaEligible: false,
    });
  });
});

contract("stand-in", () => {
  const standIn = new GovernanceServiceStandIn();
  const summary: m4.RunFinalizedSummary = {
    runId: m4Runs.r128,
    runNumber: 128,
    projectId,
    outcome: "passed",
    branch: "main",
    triggeredByUserId: fx.user.developer.id,
    policyEvaluationId: null,
  };
  return {
    summary,
    finalize: (overrides) =>
      standIn.onRunFinalizedInTx({} as Tx, ctx, { ...summary, ...overrides }),
    read: standIn.getRunGovernance.bind(standIn),
  };
});

describe("real provider on PostgreSQL 18", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let service: m4.GovernanceService;
  let runNumber = 12_000;
  let version = 0;
  let otherRunId = m4Runs.unknown;

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "auto");
    app = await createApi();
    db = app.get(DatabaseService);
    service = app.get(m4.GOVERNANCE_SERVICE);
    await app.get(QueueService).start();
    otherRunId = await db.withTransaction(async (tx) => (await seedGovernanceRuns(tx)).other.runId);
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.unstubAllEnvs();
  });

  function fixture(
    decision: PolicyDecision = "allowed",
    requireHumanApproval = true,
    branch = "main",
  ) {
    return db.withTransaction(async (tx) => {
      const run = await seedApprovalFixtureRun(tx, ++runNumber, {
        branch,
        outcome: decision === "blocked" ? "policy_blocked" : "passed",
      });
      const [policy] = await tx
        .insert(policyVersions)
        .values({
          projectId,
          version: ++version,
          rules,
          requireHumanApproval,
          reevaluatePendingRequested: false,
          createdByUserId: fx.user.pm.id,
        })
        .returning();
      if (!policy) throw new Error("Missing policy fixture");
      const [evaluation] = await tx
        .insert(policyEvaluations)
        .values({
          ...run,
          policyVersionId: policy.id,
          decision,
          trigger: "stage",
          reasons: decision === "review_required" ? ["Review medium findings"] : [],
        })
        .returning();
      if (!evaluation) throw new Error("Missing evaluation fixture");
      return { summary: { ...run, policyEvaluationId: evaluation.id }, policy, evaluation };
    });
  }

  async function effects(runId: string) {
    const { rows } = await db.db.execute<{
      entries: number;
      decisions: number;
      audits: number;
      jobs: number;
    }>(sql`
      SELECT
        (SELECT count(*)::int FROM governance.run_governance WHERE run_id = ${runId}) AS entries,
        (SELECT count(*)::int FROM governance.run_approvals WHERE run_id = ${runId}) AS decisions,
        (SELECT count(*)::int FROM platform.audit_events WHERE action = 'm4.run.auto_approved' AND resource_id = ${runId}) AS audits,
        (SELECT count(*)::int FROM pgboss.job WHERE name = 'm5.deliver-notification' AND data->'data'->>'runId' = ${runId}) AS jobs
    `);
    return rows[0];
  }

  contract("real", async () => {
    const { summary } = await fixture();
    return {
      summary,
      finalize: (overrides) =>
        db.withTransaction((tx) =>
          service.onRunFinalizedInTx(tx, ctx, { ...summary, ...overrides }),
        ),
      read: service.getRunGovernance.bind(service),
    };
  });

  it("[F-06] creates one System decision and audit under concurrent finalization, using the bound historical version", async () => {
    const { summary, policy } = await fixture("allowed", false);
    await fixture("allowed", true); // a newer policy must not override the older evaluation
    const finalize = () => db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    const results = await Promise.all([finalize(), finalize()]);
    expect(results).toEqual(
      Array(2).fill({
        approvalEntryCreated: true,
        approvalStatus: "approved",
        approvalSource: "system",
      }),
    );
    expect(await effects(summary.runId)).toEqual({ entries: 1, decisions: 1, audits: 1, jobs: 0 });
    expect((await service.getRunGovernance(ctx, [summary.runId])).get(summary.runId)).toMatchObject(
      {
        approvalSource: "system",
        localEligible: true,
        sepoliaEligible: false,
        decidedByUserId: null,
        policyVersion: policy.version,
      },
    );
  });

  it("[F-06] skips blocked and non-main runs and queues Review required only once", async () => {
    for (const { summary } of [
      await fixture("blocked"),
      await fixture("allowed", false, "feature/example"),
    ]) {
      await expect(
        db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary)),
      ).resolves.toEqual(none);
      expect(await effects(summary.runId)).toEqual({
        entries: 0,
        decisions: 0,
        audits: 0,
        jobs: 0,
      });
    }
    const { summary } = await fixture("review_required", false);
    await db.withTransaction(async (tx) => {
      await expect(service.onRunFinalizedInTx(tx, ctx, summary)).resolves.toEqual(pending);
      await expect(service.onRunFinalizedInTx(tx, ctx, summary)).resolves.toEqual(pending);
    });
    expect(await effects(summary.runId)).toEqual({ entries: 1, decisions: 0, audits: 0, jobs: 1 });
  });

  it("[C-010] rolls back on notification refusal or a caller transaction failure", async () => {
    const { summary } = await fixture();
    const notifications = app.get<m5.NotificationService>(m5.NOTIFICATION_SERVICE);
    const stub = vi
      .spyOn(notifications, "publishInTx")
      .mockRejectedValueOnce(new UnavailableError("database"));
    try {
      await expect(
        db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary)),
      ).rejects.toBeInstanceOf(UnavailableError);
    } finally {
      stub.mockRestore();
    }
    expect(await effects(summary.runId)).toEqual({ entries: 0, decisions: 0, audits: 0, jobs: 0 });
    const { summary: auto } = await fixture("allowed", false);
    await expect(
      db.withTransaction(async (tx) => {
        await service.onRunFinalizedInTx(tx, ctx, auto);
        throw new Error("caller rollback");
      }),
    ).rejects.toThrow("caller rollback");
    expect(await effects(auto.runId)).toEqual({ entries: 0, decisions: 0, audits: 0, jobs: 0 });
  });

  it("[C-010/C-011] enforces scope and refuses missing or substituted evaluation evidence", async () => {
    const { summary } = await fixture();
    const { evaluation } = await fixture();
    for (const policyEvaluationId of [null, evaluation.id]) {
      await expect(
        db.withTransaction((tx) =>
          service.onRunFinalizedInTx(tx, ctx, { ...summary, policyEvaluationId }),
        ),
      ).rejects.toBeInstanceOf(UnavailableError);
    }
    await expect(
      db.withTransaction((tx) =>
        service.onRunFinalizedInTx(tx, ctx, { ...summary, runId: otherRunId }),
      ),
    ).rejects.toBeInstanceOf(UnavailableError);
    const wrongOrg = { ...ctx, organizationId: missingId as CallContext["organizationId"] };
    await expect(
      db.withTransaction((tx) => service.onRunFinalizedInTx(tx, wrongOrg, summary)),
    ).rejects.toBeInstanceOf(UnavailableError);
    expect((await service.getRunGovernance(wrongOrg, [summary.runId])).size).toBe(0);
    expect((await service.getRunGovernance(ctx, [otherRunId])).size).toBe(0);
    expect(await effects(summary.runId)).toEqual({ entries: 0, decisions: 0, audits: 0, jobs: 0 });
  });

  it("[C-010/C-011] reads D1 closure and replays an archived pending finalization as a no-op", async () => {
    const { summary, evaluation, policy } = await fixture("allowed", false);
    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      await expect(
        db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary)),
      ).resolves.toEqual(pending);
      await db.withTransaction(async (tx) => {
        const [closed] = await tx
          .insert(policyEvaluations)
          .values({
            projectId,
            runId: summary.runId,
            policyVersionId: policy.id,
            decision: "blocked",
            trigger: "reevaluation",
            supersedesEvaluationId: evaluation.id,
            reasons: [],
          })
          .returning();
        if (!closed) throw new Error("Missing D1 fixture");
        await tx
          .update(runGovernance)
          .set({
            currentPolicyEvaluationId: closed.id,
            closedByEvaluationId: closed.id,
            closedByReevaluationAt: new Date(),
            rowVersion: 2,
          })
          .where(eq(runGovernance.runId, summary.runId));
      });
      expect(
        (await service.getRunGovernance(ctx, [summary.runId])).get(summary.runId),
      ).toMatchObject({
        approvalStatus: "pending_approval",
        policyDecision: "blocked",
        localEligible: false,
        sepoliaEligible: false,
        closedByReevaluation: true,
      });

      const before = await effects(summary.runId);
      await expect(
        db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary)),
      ).resolves.toEqual(pending);
      expect(await effects(summary.runId)).toEqual(before);
      const [entry] = await db.db
        .select()
        .from(runGovernance)
        .where(eq(runGovernance.runId, summary.runId));
      expect(entry).toMatchObject({ rowVersion: 2, approvalStatus: "pending_approval" });
      expect(entry?.closedByReevaluationAt).not.toBeNull();
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
  });

  it("[T-27/C-011] preserves System and Human rejection evidence and denies inconsistent state", async () => {
    const { summary, policy } = await fixture("allowed", false);
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    const decidedAt = new Date();
    const human = {
      projectId,
      runId: summary.runId,
      source: "human",
      decision: "rejected",
      reviewerUserId: fx.user.pm.id,
      isSelfApproval: false,
      reason: "Insufficient release evidence",
      policyVersionId: policy.id,
      createdAt: decidedAt,
    } as const;
    await db.withTransaction(async (tx) => {
      await expectPgError(
        tx,
        (sp) => sp.insert(runApprovals).values({ ...human, reason: "  " }),
        "23514",
        "run_approvals_reason_check",
      );
      await expectPgError(tx, (sp) => sp.update(runApprovals).set({ note: "edited" }), "42501");
      await expectPgError(tx, (sp) => sp.delete(runApprovals), "42501");
      await expectPgError(tx, (sp) => sp.execute(sql`TRUNCATE governance.run_approvals`), "42501");
      await tx.insert(runApprovals).values(human);
      await expectPgError(
        tx,
        (sp) => sp.insert(runApprovals).values(human),
        "23505",
        "run_approvals_human_run_key",
      );
    });
    await expect(service.getRunGovernance(ctx, [summary.runId])).rejects.toBeInstanceOf(
      UnavailableError,
    );
    // The human command is downstream. Assemble its final persisted shape as a fixture.
    await db.withTransaction((tx) =>
      tx
        .update(runGovernance)
        .set({
          approvalSource: "human",
          approvalStatus: "rejected",
          decidedAt,
          rowVersion: 2,
        })
        .where(eq(runGovernance.runId, summary.runId)),
    );
    expect((await service.getRunGovernance(ctx, [summary.runId])).get(summary.runId)).toMatchObject(
      {
        approvalSource: "human",
        approvalStatus: "rejected",
        localEligible: false,
        sepoliaEligible: false,
        decidedByUserId: fx.user.pm.id,
      },
    );
    expect(await effects(summary.runId)).toEqual({ entries: 1, decisions: 2, audits: 1, jobs: 0 });
  });
  it("[#221/F-06] pages the guarded read API, including archived reads for an unlisted Developer", async () => {
    const { summary: earlierAuto } = await fixture("allowed", false);
    const { summary: auto } = await fixture("allowed", false);
    const { summary: wait } = await fixture("allowed");
    for (const summary of [earlierAuto, auto, wait]) {
      await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    }
    const cookie = await db.withTransaction((tx) =>
      approvalFixtureCookie(app, tx, fx.user.developer.id),
    );
    const memberCookie = await db.withTransaction((tx) =>
      approvalFixtureCookie(app, tx, fx.user.member.id),
    );
    await app.listen(0, "127.0.0.1");
    const url = `${await app.getUrl()}/api/v1/projects/${projectId}/approvals`;
    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      const get = (query: string) => fetch(`${url}?${query}`, { headers: { cookie } });
      const page = await get("filter=auto_approved_local_only&limit=1");
      expect(page.status).toBe(200);
      const first = (await page.json()) as { items: unknown[]; nextCursor: string };
      expect(first.items).toMatchObject([
        { runId: auto.runId, status: "approved", source: "system" },
      ]);
      const next = await get(`filter=auto_approved_local_only&limit=1&cursor=${first.nextCursor}`);
      expect(next.status).toBe(200);
      expect(await next.json()).toMatchObject({
        items: [{ status: "approved", source: "system" }],
      });
      expect((await get("cursor=invalid")).status).toBe(400);
      expect((await fetch(url, { headers: { cookie: memberCookie } })).status).toBe(404);
      expect((await fetch(url)).status).toBe(401);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
  });
});
