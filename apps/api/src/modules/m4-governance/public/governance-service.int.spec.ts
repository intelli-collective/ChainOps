import {
  m4,
  m5,
  type CallContext,
  type PolicyDecision,
  type RequestKey,
  type RunId,
  type Tx,
} from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { approvalServiceContract } from "../../../../test/support/approval-service-contract.js";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { expectPgError, missingId } from "../../../../test/support/db/evidence-constraints.js";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedApprovalFixtureRun,
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
  setGovernanceFixtureSelfApproval,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { GovernanceServiceStandIn, m4Runs } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ConsistencyError, UnavailableError } from "../../../platform/errors/platform.error.js";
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
  let approvals: m4.ApprovalService;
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
    approvals = app.get(m4.APPROVAL_SERVICE);
    await app.get(QueueService).start();
    otherRunId = await db.withTransaction(async (tx) => (await seedGovernanceRuns(tx)).other.runId);
    await app.listen(0, "127.0.0.1");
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
    triggeredByUserId = fx.user.developer.id,
  ) {
    return db.withTransaction(async (tx) => {
      const run = await seedApprovalFixtureRun(tx, ++runNumber, {
        branch,
        triggeredByUserId,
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

  approvalServiceContract("real", async () => {
    const { summary } = await fixture();
    const missing = await fixture();
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    return {
      service: approvals,
      ctx: userCtx(fx.user.approverDeveloper.id),
      runId: summary.runId,
      missingRunId: missing.summary.runId,
      reviewerUserId: fx.user.approverDeveloper.id,
    };
  });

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
    expect(await effects(summary.runId)).toEqual({
      entries: 1,
      decisions: 1,
      audits: 1,
      jobs: 0,
    });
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
      ).rejects.toBeInstanceOf(ConsistencyError);
    }
    await expect(
      db.withTransaction((tx) =>
        service.onRunFinalizedInTx(tx, ctx, { ...summary, runId: otherRunId }),
      ),
    ).rejects.toBeInstanceOf(ConsistencyError);
    const wrongOrg = { ...ctx, organizationId: missingId as CallContext["organizationId"] };
    await expect(
      db.withTransaction((tx) => service.onRunFinalizedInTx(tx, wrongOrg, summary)),
    ).rejects.toBeInstanceOf(ConsistencyError);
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
    await expect(decide(summary.runId)).resolves.toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_BLOCKED" },
    });
    expect(await approvalEffects(summary.runId)).toMatchObject({ human: 0, decisions: 0 });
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
      ConsistencyError,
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

  it("[#184] filters decisions by reviewer, UTC date, and run search before paging", async () => {
    const { summary: human } = await fixture();
    const { summary: auto } = await fixture("allowed", false);
    for (const summary of [human, auto]) {
      await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    }
    expect((await decide(human.runId)).ok).toBe(true);
    const cookie = await db.withTransaction((tx) => approvalFixtureCookie(app, tx, fx.user.pm.id));
    const url = `${await app.getUrl()}/api/v1/projects/${projectId}/approvals`;
    const get = (params: Record<string, string>) =>
      fetch(`${url}?${new URLSearchParams(params).toString()}`, { headers: { cookie } });
    const date = new Date().toISOString().slice(0, 10);
    const result = await get({ reviewer: fx.user.pm.id, decidedFrom: date, decidedThrough: date });
    expect(result.status).toBe(200);
    const page = (await result.json()) as {
      items: { runId: string; runNumber: number; commitSha: string; decidedBy: string }[];
      reviewers: { id: string; name: string }[];
    };
    const item = page.items.find(({ runId }) => runId === human.runId);
    expect(item).toBeDefined();
    expect(page.items.some(({ runId }) => runId === auto.runId)).toBe(false);
    if (!item) throw new Error("Human decision fixture is missing");
    expect(page.reviewers).toContainEqual({ id: fx.user.pm.id, name: item.decidedBy });

    const search = await get({ search: `Run #${item.runNumber}`, limit: "1" });
    expect(search.status).toBe(200);
    expect(await search.json()).toMatchObject({ items: [{ runId: human.runId }] });
    const system = await get({ reviewer: "system", limit: "1" });
    expect(await system.json()).toMatchObject({ items: [{ runId: auto.runId, source: "system" }] });
    const older = await get({ decidedThrough: "2000-01-01" });
    expect(await older.json()).toMatchObject({ items: [], nextCursor: null });
    expect((await get({ decidedFrom: date, decidedThrough: "2000-01-01" })).status).toBe(400);
  });

  function decide(
    runId: RunId,
    overrides: Partial<m4.DecideRunInput> = {},
    actor = userCtx(fx.user.pm.id),
  ) {
    return approvals.decideRun(actor, {
      runId,
      decision: "approve",
      requestKey: globalThis.crypto.randomUUID() as RequestKey,
      ...overrides,
    });
  }

  async function approvalEffects(runId: RunId) {
    const { rows } = await db.db.execute<{
      human: number;
      decisions: number;
      refused: number;
      jobs: number;
    }>(sql`
      SELECT
        (SELECT count(*)::int FROM governance.run_approvals WHERE run_id = ${runId} AND source = 'human') AS human,
        (SELECT count(*)::int FROM platform.audit_events WHERE resource_id = ${runId} AND action IN ('m4.run.approved', 'm4.run.rejected')) AS decisions,
        (SELECT count(*)::int FROM platform.audit_events WHERE resource_id = ${runId} AND action = 'm4.run.approval_refused') AS refused,
        (SELECT count(*)::int FROM pgboss.job WHERE name = 'm5.deliver-notification'
          AND data->'data'->>'runId' = ${runId} AND data->>'type' IN ('run.approved', 'run.rejected')) AS jobs
    `);
    return rows[0];
  }

  const newKey = () => globalThis.crypto.randomUUID() as RequestKey;
  async function keyRows(...keys: string[]) {
    const { rows } = await db.db.execute<{ key: string; state: string; method: string }>(
      sql`SELECT key, state, method FROM platform.idempotency_keys WHERE key IN (${sql.join(
        keys.map((key) => sql`${key}`),
        sql`, `,
      )})`,
    );
    return rows;
  }
  async function pendingRun(selfApproval = false) {
    // The initiator is the PM only for the self-approval case; otherwise the PM is a third party.
    const initiator = selfApproval ? fx.user.pm.id : fx.user.developer.id;
    const { summary } = await fixture("allowed", true, "main", initiator);
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    if (selfApproval) {
      await db.withTransaction((tx) => setGovernanceFixtureSelfApproval(tx, projectId, true));
    }
    return summary;
  }

  it.each(["approve", "reject"] as const)(
    "[C-012] preserves System evidence and bound policy when a Human decides %s",
    async (decision) => {
      const { summary, policy } = await fixture("allowed", false);
      await fixture("allowed", true);
      await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
      const old = await db.db
        .select()
        .from(runApprovals)
        .where(eq(runApprovals.runId, summary.runId));
      const approved = decision === "approve";
      const approvalStatus = approved ? "approved" : "rejected";
      await expect(
        decide(summary.runId, approved ? { decision } : { decision, reason: "Fix the test." }),
      ).resolves.toMatchObject({ ok: true, value: { approvalStatus, policyVersionId: policy.id } });
      const history = await db.db
        .select()
        .from(runApprovals)
        .where(eq(runApprovals.runId, summary.runId));
      expect(history).toHaveLength(2);
      expect(history.filter((row) => row.source === "system")).toEqual(old);
      expect(history.find((row) => row.source === "human")).toMatchObject({
        policyVersionId: policy.id,
        reviewerUserId: fx.user.pm.id,
        decision: approvalStatus,
      });
      expect(
        (await service.getRunGovernance(ctx, [summary.runId])).get(summary.runId),
      ).toMatchObject({
        approvalStatus,
        approvalSource: "human",
        localEligible: approved,
        sepoliaEligible: approved,
      });
      expect(await approvalEffects(summary.runId)).toEqual({
        human: 1,
        decisions: 1,
        refused: 0,
        jobs: 1,
      });
    },
  );

  it("[C-012] serializes two eligible reviewers and writes exactly one set of effects", async () => {
    const { summary } = await fixture();
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    const results = await Promise.all([
      decide(summary.runId),
      decide(
        summary.runId,
        { decision: "reject", reason: "Fix the test." },
        userCtx(fx.user.approverDeveloper.id),
      ),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({
      ok: false,
      error: { code: "M4_ALREADY_DECIDED" },
    });
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 1,
      decisions: 1,
      refused: 0,
      jobs: 1,
    });
  });

  it("[C-012] rolls back the Human decision and audit if notification publication fails", async () => {
    const { summary } = await fixture();
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    const requestKey = newKey();
    const publish = vi.spyOn(
      app.get<m5.NotificationService>(m5.NOTIFICATION_SERVICE),
      "publishInTx",
    );
    publish.mockRejectedValueOnce(new UnavailableError("database"));
    try {
      await expect(decide(summary.runId, { requestKey })).rejects.toBeInstanceOf(UnavailableError);
    } finally {
      publish.mockRestore();
    }
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 0,
      decisions: 0,
      refused: 0,
      jobs: 0,
    });
    const [entry] = await db.db
      .select()
      .from(runGovernance)
      .where(eq(runGovernance.runId, summary.runId));
    expect(entry).toMatchObject({ approvalStatus: "pending_approval", rowVersion: 1 });
    // The claim rolled back with the decision, so the same key runs the command afresh.
    expect(await keyRows(requestKey)).toEqual([]);
    await expect(decide(summary.runId, { requestKey })).resolves.toMatchObject({ ok: true });
    expect(await keyRows(requestKey)).toMatchObject([{ state: "completed", method: "COMMAND" }]);
  });

  it("[C-012] rolls back the decision when its replay response cannot be stored", async () => {
    const summary = await pendingRun();
    const requestKey = newKey();
    const complete = vi.spyOn(app.get<m5.IdempotencyStore>(m5.IDEMPOTENCY_STORE), "completeInTx");
    complete.mockResolvedValueOnce(false);
    try {
      await expect(decide(summary.runId, { requestKey })).rejects.toBeInstanceOf(UnavailableError);
    } finally {
      complete.mockRestore();
    }
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 0,
      decisions: 0,
      refused: 0,
      jobs: 0,
    });
    const [entry] = await db.db
      .select()
      .from(runGovernance)
      .where(eq(runGovernance.runId, summary.runId));
    expect(entry).toMatchObject({ approvalStatus: "pending_approval", rowVersion: 1 });
    expect(await keyRows(requestKey)).toEqual([]);

    // A retry uses the same key because the failed transaction left no decision or claim behind.
    const retry = await decide(summary.runId, { requestKey });
    expect(retry).toMatchObject({ ok: true });
    await expect(decide(summary.runId, { requestKey })).resolves.toEqual(retry);
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 1,
      decisions: 1,
      refused: 0,
      jobs: 1,
    });
  });

  it("[C-012] replays the original success for a direct same-key retry and writes nothing twice", async () => {
    const summary = await pendingRun();
    const requestKey = newKey();
    const first = await decide(summary.runId, { requestKey, note: "Looks right." });
    expect(first).toMatchObject({ ok: true, value: { approvalStatus: "approved" } });
    await expect(decide(summary.runId, { requestKey, note: "Looks right." })).resolves.toEqual(
      first,
    );
    // Whitespace around text is not a different request.
    await expect(decide(summary.runId, { requestKey, note: "  Looks right. " })).resolves.toEqual(
      first,
    );
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 1,
      decisions: 1,
      refused: 0,
      jobs: 1,
    });
    expect(await keyRows(requestKey)).toMatchObject([{ state: "completed", method: "COMMAND" }]);
  });

  it("[C-012] same-key concurrency: both callers get the one original success", async () => {
    const summary = await pendingRun();
    const requestKey = newKey();
    const [a, b] = await Promise.all([
      decide(summary.runId, { requestKey }),
      decide(summary.runId, { requestKey }),
    ]);
    expect(a).toMatchObject({ ok: true });
    expect(b).toEqual(a);
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 1,
      decisions: 1,
      refused: 0,
      jobs: 1,
    });
    expect(await keyRows(requestKey)).toHaveLength(1);
  });

  it("[C-012] different-key decisions race: one wins and the loser leaves no claim", async () => {
    const summary = await pendingRun();
    const [k1, k2] = [newKey(), newKey()];
    const results = await Promise.all([
      decide(summary.runId, { requestKey: k1 }),
      decide(summary.runId, { decision: "reject", reason: "Not yet.", requestKey: k2 }),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({
      error: { code: "M4_ALREADY_DECIDED" },
    });
    const winner = results[0]?.ok ? k1 : k2;
    expect(await keyRows(k1, k2)).toMatchObject([{ key: winner, state: "completed" }]);
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 1,
      decisions: 1,
      refused: 0,
      jobs: 1,
    });
  });

  it("[C-012] refuses the same key for a different decision, with no second effect", async () => {
    const summary = await pendingRun();
    const requestKey = newKey();
    await expect(decide(summary.runId, { requestKey })).resolves.toMatchObject({ ok: true });
    await expect(
      decide(summary.runId, { requestKey, decision: "reject", reason: "Changed my mind." }),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "PLATFORM_IDEMPOTENCY_KEY_REUSED", category: "invalidInput" },
    });
    // The same key on another run is another scope, also refused.
    const other = await pendingRun();
    await expect(decide(other.runId, { requestKey })).resolves.toMatchObject({
      ok: false,
      error: { code: "PLATFORM_IDEMPOTENCY_KEY_REUSED" },
    });
    expect(await approvalEffects(summary.runId)).toMatchObject({ human: 1, decisions: 1 });
    expect(await approvalEffects(other.runId)).toMatchObject({ human: 0, decisions: 0 });
  });

  it("[C-012] never replays across actors, and replay checks the current permission", async () => {
    const summary = await pendingRun(true);
    try {
      const requestKey = newKey();
      const first = await decide(summary.runId, { requestKey });
      expect(first).toMatchObject({ ok: true, value: { isSelfApproval: true } });
      // Another user with the same key does not see the original response.
      await expect(
        decide(summary.runId, { requestKey }, userCtx(fx.user.approverDeveloper.id)),
      ).resolves.toMatchObject({ ok: false, error: { code: "M4_ALREADY_DECIDED" } });
      expect(await keyRows(requestKey)).toHaveLength(1);
      // The initiator loses the right to approve their own run: the replay is refused and audited.
      await db.withTransaction((tx) => setGovernanceFixtureSelfApproval(tx, projectId, false));
      await expect(decide(summary.runId, { requestKey })).resolves.toMatchObject({
        ok: false,
        error: { code: "M4_APPROVAL_NOT_ALLOWED", reasons: [{ code: "SELF_APPROVAL_DISABLED" }] },
      });
      expect(await approvalEffects(summary.runId)).toMatchObject({ human: 1, refused: 1 });
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureSelfApproval(tx, projectId, false));
    }
  });

  it("[C-012] a refused request leaves no claim, and its key works for a later valid one", async () => {
    const summary = await pendingRun();
    const requestKey = newKey();
    await expect(
      decide(summary.runId, { requestKey }, userCtx(fx.user.owner.id)),
    ).resolves.toMatchObject({ ok: false, error: { code: "M4_APPROVAL_NOT_ALLOWED" } });
    await expect(
      decide(summary.runId, { requestKey, decision: "reject", reason: "  " }),
    ).resolves.toMatchObject({ ok: false, error: { code: "M4_REASON_REQUIRED" } });
    expect(await keyRows(requestKey)).toEqual([]);
    await expect(decide(summary.runId, { requestKey })).resolves.toMatchObject({ ok: true });
    expect(await keyRows(requestKey)).toMatchObject([{ state: "completed" }]);
  });

  it("[C-012] audits project-role, approver-list and self-approval refusals", async () => {
    const { summary } = await fixture("allowed", true, "main", fx.user.pm.id);
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    for (const [actor, code] of [
      [fx.user.owner, "ROLE_INSUFFICIENT"],
      [fx.user.developer, "NOT_ON_APPROVER_LIST"],
      [fx.user.pm, "SELF_APPROVAL_DISABLED"],
    ] as const) {
      await expect(decide(summary.runId, {}, userCtx(actor.id))).resolves.toMatchObject({
        ok: false,
        error: { code: "M4_APPROVAL_NOT_ALLOWED", reasons: [{ code }] },
      });
    }
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 0,
      decisions: 0,
      refused: 3,
      jobs: 0,
    });
    const wrongOrg = {
      ...userCtx(fx.user.pm.id),
      organizationId: missingId as CallContext["organizationId"],
    };
    await expect(decide(summary.runId, {}, wrongOrg)).resolves.toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
  });

  it("[C-012] records and audits self-approval when the project enables it", async () => {
    const { summary } = await fixture("allowed", true, "main", fx.user.pm.id);
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    await db.withTransaction((tx) => setGovernanceFixtureSelfApproval(tx, projectId, true));
    try {
      await expect(decide(summary.runId, { note: "  Reviewed.  " })).resolves.toMatchObject({
        ok: true,
        value: { approvalStatus: "approved", isSelfApproval: true },
      });
      const [decision] = await db.db
        .select()
        .from(runApprovals)
        .where(eq(runApprovals.runId, summary.runId));
      expect(decision).toMatchObject({ isSelfApproval: true, note: "Reviewed." });
      const audit = await db.db.execute(sql`
        SELECT action FROM platform.audit_events WHERE resource_id = ${summary.runId} ORDER BY action
      `);
      expect(audit.rows).toEqual([
        { action: "m4.run.approved" },
        { action: "m4.run.self_approval_used" },
      ]);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureSelfApproval(tx, projectId, false));
    }
  });

  it("[C-012] rejects non-release runs, blocked policy, missing entries and blank reasons", async () => {
    const eligible = await fixture();
    const blocked = await fixture("blocked");
    const nonRelease = await fixture("allowed", true, "feature/review");
    await expect(decide(eligible.summary.runId)).resolves.toMatchObject({
      ok: false,
      error: { code: "M4_NO_APPROVAL_ENTRY" },
    });
    await expect(decide(blocked.summary.runId)).resolves.toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_BLOCKED" },
    });
    await expect(decide(nonRelease.summary.runId)).resolves.toMatchObject({
      ok: false,
      error: { code: "M4_NOT_RELEASE_BRANCH" },
    });
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, eligible.summary));
    await expect(
      decide(eligible.summary.runId, { decision: "reject", reason: "\u0085 \t" }),
    ).resolves.toMatchObject({ ok: false, error: { code: "M4_REASON_REQUIRED" } });
    expect(await approvalEffects(eligible.summary.runId)).toMatchObject({ human: 0, decisions: 0 });
  });

  it("[F-07] serves guarded review and decision HTTP endpoints with structured validation and HTTP replay", async () => {
    const { summary, policy } = await fixture();
    await db.withTransaction((tx) => service.onRunFinalizedInTx(tx, ctx, summary));
    const pm = await db.withTransaction((tx) => approvalFixtureCookie(app, tx, fx.user.pm.id));
    const developer = await db.withTransaction((tx) =>
      approvalFixtureCookie(app, tx, fx.user.developer.id),
    );
    const outsider = await db.withTransaction((tx) =>
      approvalFixtureCookie(app, tx, fx.user.member.id),
    );
    const base = `${await app.getUrl()}/api/v1/projects/${projectId}`;
    const review = (cookie: string) =>
      fetch(`${base}/approvals/${summary.runId}`, { headers: { cookie } });
    const post = (
      cookie: string,
      body: { decision: string; reason?: string },
      key: string = globalThis.crypto.randomUUID(),
    ) =>
      fetch(`${base}/runs/${summary.runId}/approvals`, {
        method: "POST",
        headers: {
          cookie,
          "Idempotency-Key": key,
          "Content-Type": "application/json",
          "Sec-Fetch-Site": "same-origin",
          Origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      });

    expect(await (await review(pm)).json()).toMatchObject({
      runId: summary.runId,
      canDecide: true,
      policyVersion: policy.version,
    });
    expect(await (await review(developer)).json()).toMatchObject({ canDecide: false });
    expect((await review(outsider)).status).toBe(404);
    expect((await post(outsider, { decision: "approve" })).status).toBe(404);
    const denied = await post(developer, { decision: "approve" });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ code: "M4_APPROVAL_NOT_ALLOWED" });
    const invalid = await post(pm, { decision: "reject", reason: "  " });
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toMatchObject({
      code: "M4_REASON_REQUIRED",
      errors: [{ path: "reason" }],
    });

    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      expect(await (await review(pm)).json()).toMatchObject({
        canDecide: false,
        restriction: "archived",
      });
      const archived = await post(pm, { decision: "approve" });
      expect(archived.status).toBe(409);
      expect(await archived.json()).toMatchObject({ code: "M5_PROJECT_ARCHIVED" });
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
    const key = globalThis.crypto.randomUUID();
    const body = { decision: "reject", reason: "Fix and rerun." };
    const response = await post(pm, body, key);
    expect(response.status).toBe(200);
    const saved = await response.json();
    expect(saved).toMatchObject({ approvalSource: "human", approvalStatus: "rejected" });
    expect(await (await post(pm, body, key)).json()).toEqual(saved);
    // Mixed entry points: the facade replays what the HTTP route stored, under the same key.
    await expect(
      approvals.decideRun(userCtx(fx.user.pm.id), {
        runId: summary.runId,
        decision: "reject",
        reason: "Fix and rerun.",
        requestKey: key as RequestKey,
      }),
    ).resolves.toEqual({ ok: true, value: saved });
    // The route owns its key: M5's interceptor did not store a POST row for it.
    expect(await keyRows(key)).toMatchObject([{ state: "completed", method: "COMMAND" }]);
    // A changed body under the same key is refused with the documented code.
    const changed = await post(pm, { decision: "approve" }, key);
    expect(changed.status).toBe(422);
    expect(await changed.json()).toMatchObject({ code: "PLATFORM_IDEMPOTENCY_KEY_REUSED" });
    expect(await (await review(pm)).json()).toMatchObject({
      status: "rejected",
      source: "human",
      canDecide: false,
      note: "Fix and rerun.",
    });
    expect(await approvalEffects(summary.runId)).toEqual({
      human: 1,
      decisions: 1,
      refused: 2,
      jobs: 1,
    });
  });
});
