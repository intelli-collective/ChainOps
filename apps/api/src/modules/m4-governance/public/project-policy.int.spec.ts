import { randomUUID } from "node:crypto";
import { m1, m4, m5, type PolicyVersionId, type RequestKey, type RunId } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { desc, eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedApprovalFixtureRun,
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { run128Evidence } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createApi } from "../../../main.js";
import { createDatabasePool } from "../../../platform/db/database.pool.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { GovernanceRepository } from "../infra/governance.repository.js";
import { ApprovalsQueryService } from "../application/approvals-query.service.js";
import { runApprovals } from "../infra/tables/run-approvals.table.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { runGovernance } from "../infra/tables/run-governance.table.js";
import { policyEvaluations } from "../infra/tables/policy-evaluations.table.js";
import { policyVersions } from "../infra/tables/policy-versions.table.js";
import type { ProjectPolicy } from "../http/project-policy.schema.js";
import { PolicyStageService } from "../application/policy-stage.service.js";
import { PolicyEvaluationRepository } from "../infra/policy-evaluation.repository.js";
import { securityScans } from "../infra/tables/security-scans.table.js";
import { finishSucceededScanInTx } from "../infra/scan-observations.repository.js";
import { normalizeDetectors } from "../domain/finding-normalization.js";
import golden from "../../../../test/fixtures/slither/chainvault-slither-0.11.6.json" with { type: "json" };
import { policySaveContract } from "../../../../test/support/m4/policy-service-contract.js";

describe("project policy save", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let db: DatabaseService;
  let service: m4.PolicyService;
  let base: string;
  let pm: string;
  let developer: string;
  let outsider: string;
  let seededRunId: m1.RunEvidence["runId"];
  const finishedFixtures = new Set<RunId>();
  const projectId = fx.project.chainVault.id;
  const ctx = userCtx(fx.user.pm.id);
  const key = () => randomUUID() as RequestKey;
  const current = async () => {
    const [policy] = await db.db
      .select()
      .from(policyVersions)
      .where(eq(policyVersions.projectId, projectId))
      .orderBy(desc(policyVersions.version))
      .limit(1);
    if (!policy) throw new Error("Expected policy");
    return policy;
  };
  const input = async (
    changes: Partial<m4.ReleasePolicyDraft> = {},
  ): Promise<m4.PolicySaveInput> => {
    const row = await current();
    return {
      projectId,
      basePolicyVersionId: row.id,
      policy: {
        blockOnSeverities: row.rules.blockOnSeverities,
        reviewOnSeverities: row.rules.reviewOnSeverities,
        extraRules: [],
        requireHumanApproval: row.requireHumanApproval,
        ...changes,
      },
      reevaluatePending: false,
      requestKey: key(),
    };
  };
  const request = (path = "", cookie = pm, body?: unknown, requestKey = key()) =>
    fetch(base + path, {
      method: body === undefined ? "GET" : "POST",
      headers: {
        Cookie: cookie,
        Origin: "http://localhost:3000",
        "Content-Type": "application/json",
        "Idempotency-Key": requestKey,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const bodyOf = (command: m4.PolicySaveInput) => ({
    basePolicyVersionId: command.basePolicyVersionId,
    policy: command.policy,
    reevaluatePending: command.reevaluatePending,
  });

  policySaveContract("real", async () => {
    const row = await current();
    return { service, policyVersionId: row.id, policyVersion: row.version };
  });

  beforeAll(async () => {
    database = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", database.databaseUrl);
    vi.stubEnv("CHAINOPS_PUBLIC_URL", "http://localhost:3000");
    app = await createApi();
    db = app.get(DatabaseService);
    service = app.get(m4.POLICY_SERVICE);
    const reader = app.get<m1.RunReadService>(m1.RUN_READ_SERVICE);
    const read = reader.getEvidence.bind(reader);
    vi.spyOn(reader, "getEvidence").mockImplementation(async (scope, runId) => {
      const result = await read(scope, runId);
      // The M1 approval fixture seeds finished runs without stage rows.
      return result.ok && finishedFixtures.has(runId)
        ? {
            ok: true,
            value: {
              ...result.value,
              build: run128Evidence.build,
              tests: run128Evidence.tests,
            },
          }
        : result;
    });
    await db.withTransaction(async (tx) => {
      seededRunId = (await seedGovernanceRuns(tx)).first.runId;
      await service.createDefaultInTx(tx, ctx, projectId);
      pm = await approvalFixtureCookie(app, tx, fx.user.pm.id);
      developer = await approvalFixtureCookie(app, tx, fx.user.developer.id);
      outsider = await approvalFixtureCookie(app, tx, fx.user.member.id);
    });
    await app.get(QueueService).start();
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1/projects/${projectId}/security/policy`;
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("[C-014] saves an immutable next version and replays the original success", async () => {
    const before = await current();
    const command = await input({
      reviewOnSeverities: ["medium", "low"],
      requireHumanApproval: false,
    });
    const saved = await service.save(ctx, command);
    expect(saved).toMatchObject({
      ok: true,
      value: { policyVersion: before.version + 1, reevaluatedRunIds: [], newlyBlockedRunIds: [] },
    });
    expect(await service.save(ctx, command)).toEqual(saved);
    expect((await current()).version).toBe(before.version + 1);
    expect(
      await db.db.select().from(policyVersions).where(eq(policyVersions.id, before.id)),
    ).toEqual([before]);
    if (!saved.ok) throw new Error("Expected save");
    const events = await db.db.execute(
      sql`select action from platform.audit_events where resource_id = ${saved.value.policyVersionId} order by action`,
    );
    expect(events.rows).toEqual([
      { action: "m4.policy.changed" },
      { action: "m4.policy.human_approval_changed" },
    ]);
    const changed = await service.save(ctx, {
      ...command,
      policy: { ...command.policy, requireHumanApproval: true },
    });
    expect(changed).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_IDEMPOTENCY_KEY_REUSED" },
    });
  });

  it("[C-014] concurrent saves on one version produce one winner and one conflict", async () => {
    const command = await input();
    const results = await Promise.all([
      service.save(ctx, command),
      service.save(ctx, { ...command, requestKey: key() }),
    ]);
    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.find((result) => !result.ok)).toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_VERSION_CONFLICT" },
    });
  });

  it("[AC-M4.3.F01-02] the next Policy stage binds the saved stricter version", async () => {
    const reader = app.get<m1.RunReadService>(m1.RUN_READ_SERVICE);
    const system = {
      ...ctx,
      actor: { kind: "system" as const, component: "m1.run-executor" as const },
    };
    const evidence = await reader.getEvidence(system, seededRunId);
    if (!evidence.ok) throw new Error("Expected run evidence");
    const observations = normalizeDetectors(golden.results.detectors)?.filter(
      (item) => item.severity === "low",
    );
    if (!observations?.length) throw new Error("Expected low finding from golden output");
    const [scan] = await db.db
      .insert(securityScans)
      .values({
        projectId,
        runId: seededRunId,
        commitSha: evidence.value.commitSha,
        branch: evidence.value.branch,
      })
      .returning();
    if (!scan) throw new Error("Expected scan");
    await db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6"));
    const saved = await service.save(ctx, await input({ blockOnSeverities: ["high", "low"] }));
    if (!saved.ok) throw new Error("Expected saved stricter policy");
    const stage = new PolicyStageService(
      app.get(m5.PERMISSION_SERVICE),
      reader,
      db,
      new PolicyEvaluationRepository(db),
    );
    expect(
      await stage.evaluate(system, { evidence: evidence.value, scanId: scan.id }),
    ).toMatchObject({
      ok: true,
      value: {
        decision: "blocked",
        policyVersionId: saved.value.policyVersionId,
        policyVersion: saved.value.policyVersion,
      },
    });
  });

  it("[AC-M4.3.F01-04] developer reads the real policy but cannot save; outsiders see not found", async () => {
    const read = await request("", developer);
    expect(read.status).toBe(200);
    expect(await read.json()).toMatchObject({ canEdit: false, canChangeHumanApproval: false });
    expect((await request("", developer, bodyOf(await input()))).status).toBe(403);
    expect((await request("", outsider)).status).toBe(404);
    expect((await request("", "")).status).toBe(401);
    expect(await service.save(userCtx(fx.user.developer.id), await input())).toMatchObject({
      ok: false,
      error: { code: "M5_FORBIDDEN" },
    });
    for (const person of [fx.user.owner, fx.user.admin]) {
      expect(await service.save(userCtx(person.id), await input())).toMatchObject({
        ok: false,
        error: { code: "M5_FORBIDDEN" },
      });
    }
    expect(await service.save({ ...ctx, projectId: undefined }, await input())).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
  });

  it("[#234] rejects unsupported, duplicate and cross-project policy bases without writes", async () => {
    const before = await current();
    for (const changes of [
      { blockOnSeverities: ["high", "high"] },
      { extraRules: [{ invented: true }] },
    ]) {
      const command = {
        ...(await input()),
        policy: { ...(await input()).policy, ...changes },
      } as m4.PolicySaveInput;
      expect(await service.save(ctx, command)).toMatchObject({
        ok: false,
        error: { code: "M4_POLICY_INVALID" },
      });
    }
    expect(
      await service.save(ctx, {
        ...(await input()),
        basePolicyVersionId: "019ae000-0000-7000-8000-000000000999" as PolicyVersionId,
      }),
    ).toMatchObject({ ok: false, error: { code: "M4_POLICY_VERSION_CONFLICT" } });
    expect(await current()).toEqual(before);
  });

  it("[#234] archive preserves readable history but prevents saving", async () => {
    const command = await input();
    await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, new Date()));
    try {
      const read = await request();
      expect(read.status).toBe(200);
      expect(await read.json()).toMatchObject({ canEdit: false });
      expect(await service.save(ctx, command)).toMatchObject({
        ok: false,
        error: { code: "M5_PROJECT_ARCHIVED" },
      });
      expect((await request("", pm, bodyOf(command))).status).toBe(409);
    } finally {
      await db.withTransaction((tx) => setGovernanceFixtureArchived(tx, projectId, null));
    }
  });

  it("[#234] rechecks the separate human-approval permission before changing it", async () => {
    const before = await current();
    const permissions = app.get<m5.PermissionService>(m5.PERMISSION_SERVICE);
    const original = permissions.can.bind(permissions);
    const denied = vi
      .spyOn(permissions, "can")
      .mockImplementation((scope, action, resource, attrs) =>
        action === "policy.requireHumanApproval.edit"
          ? Promise.resolve({ allowed: false, reason: "ROLE_INSUFFICIENT" })
          : original(scope, action, resource, attrs),
      );
    try {
      expect(
        await service.save(
          ctx,
          await input({ requireHumanApproval: !before.requireHumanApproval }),
        ),
      ).toMatchObject({ ok: false, error: { code: "M5_FORBIDDEN" } });
      expect(await current()).toEqual(before);
    } finally {
      denied.mockRestore();
    }
  });

  it("[AC-M4.3.F01-03] failed audit or replay completion rolls back the policy and permits retry", async () => {
    const before = await current();
    const command = await input();
    const audit = vi
      .spyOn(app.get<m5.AuditService>(m5.AUDIT_SERVICE), "recordInTx")
      .mockRejectedValueOnce(new UnavailableError("database"));
    try {
      await expect(service.save(ctx, command)).rejects.toBeInstanceOf(UnavailableError);
    } finally {
      audit.mockRestore();
    }
    expect(await current()).toEqual(before);
    const complete = vi
      .spyOn(app.get<m5.IdempotencyStore>(m5.IDEMPOTENCY_STORE), "completeInTx")
      .mockResolvedValueOnce(false);
    try {
      await expect(service.save(ctx, command)).rejects.toBeInstanceOf(UnavailableError);
    } finally {
      complete.mockRestore();
    }
    expect(await current()).toEqual(before);
    expect(await service.save(ctx, command)).toMatchObject({ ok: true });
  });

  it("[#234] HTTP save exposes the new version", async () => {
    const read = await request();
    const row = (await read.json()) as ProjectPolicy;
    const command = {
      basePolicyVersionId: row.policyVersionId,
      policy: { ...row.policy, requireHumanApproval: true },
      reevaluatePending: false,
    };
    const response = await request("", pm, command);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ policyVersion: row.policyVersion + 1 });
    expect((await request("", pm, command)).status).toBe(409);
  });

  const system = {
    ...ctx,
    actor: { kind: "system" as const, component: "m1.run-executor" as const },
  };
  let runNumber = 13_000;
  const strict = async () => ({
    ...(await input({ blockOnSeverities: ["high", "low"] })),
    reevaluatePending: true,
  });
  async function loose(requireHumanApproval = true) {
    expect(
      await service.save(
        ctx,
        await input({
          blockOnSeverities: ["high"],
          reviewOnSeverities: ["medium"],
          requireHumanApproval,
        }),
      ),
    ).toMatchObject({ ok: true });
  }

  async function stageRun(severity: "low" | "medium" = "low") {
    const run = await db.withTransaction((tx) => seedApprovalFixtureRun(tx, ++runNumber));
    finishedFixtures.add(run.runId);
    const reader = app.get<m1.RunReadService>(m1.RUN_READ_SERVICE);
    const evidence = await reader.getEvidence(system, run.runId);
    if (!evidence.ok) throw new Error("Expected run evidence");
    const [scan] = await db.db
      .insert(securityScans)
      .values({
        projectId,
        runId: run.runId,
        commitSha: evidence.value.commitSha,
        branch: evidence.value.branch,
      })
      .returning();
    if (!scan) throw new Error("Expected scan");
    const observations = normalizeDetectors(golden.results.detectors)?.filter(
      (item) => item.severity === severity,
    );
    if (!observations?.length) throw new Error("Expected findings");
    await db.withTransaction((tx) => finishSucceededScanInTx(tx, scan, observations, "0.11.6"));
    const stage = new PolicyStageService(
      app.get(m5.PERMISSION_SERVICE),
      reader,
      db,
      new PolicyEvaluationRepository(db),
    );
    const evaluate = () => stage.evaluate(system, { evidence: evidence.value, scanId: scan.id });
    const original = await evaluate();
    if (!original.ok) throw new Error("Expected stage evaluation");
    return {
      runId: run.runId,
      evaluate,
      original,
      finalize: () =>
        db.withTransaction((tx) =>
          app.get<m4.GovernanceService>(m4.GOVERNANCE_SERVICE).onRunFinalizedInTx(tx, system, {
            ...run,
            policyEvaluationId: original.value.policyEvaluationId,
          }),
        ),
    };
  }

  async function waitingRun(severity?: "low" | "medium") {
    const run = await stageRun(severity);
    expect(await run.finalize()).toMatchObject({ approvalStatus: "pending_approval" });
    return run;
  }
  const history = (runId: RunId) =>
    db.db
      .select()
      .from(policyEvaluations)
      .where(eq(policyEvaluations.runId, runId))
      .orderBy(policyEvaluations.id);
  const entry = async (runId: RunId) =>
    (await db.db.select().from(runGovernance).where(eq(runGovernance.runId, runId)))[0];
  const approvals = () => app.get<m4.ApprovalService>(m4.APPROVAL_SERVICE);
  const decide = (runId: RunId, decision: "approve" | "reject" = "approve") =>
    approvals().decideRun(ctx, {
      runId,
      decision,
      requestKey: key(),
      ...(decision === "reject" ? { reason: "Needs fixes" } : {}),
    });
  const audit = (policyVersionId: PolicyVersionId) =>
    db.db.execute(sql`
      select action, details, actor_component, on_behalf_of_user_id from platform.audit_events
      where resource_id = ${policyVersionId} order by action
    `);
  const keyState = (requestKey: RequestKey) =>
    db.db.execute(sql`select state from platform.idempotency_keys where key = ${requestKey}`);
  const pending = () =>
    app.get(ApprovalsQueryService).list(ctx, projectId, {
      filter: "pending",
      limit: 100,
    });

  it("[AC-M4.3.F01-R2] saves both choices, closes only newly blocked runs, and replays through prefetch failure", async () => {
    await loose(false);
    const automatic = await stageRun();
    expect(await automatic.finalize()).toMatchObject({
      approvalStatus: "approved",
      approvalSource: "system",
    });
    await loose();
    const blocked = await waitingRun();
    const review = await waitingRun("medium");
    const human = await waitingRun();
    const rejected = await waitingRun();
    expect(await decide(human.runId)).toMatchObject({ ok: true });
    expect(await decide(rejected.runId, "reject")).toMatchObject({ ok: true });
    const excluded = [automatic.runId, human.runId, rejected.runId];
    const previous = await Promise.all(excluded.map(entry));
    const beforeBlocked = await entry(blocked.runId);
    const without = await service.save(ctx, { ...(await strict()), reevaluatePending: false });
    if (!without.ok) throw new Error("Expected save without re-check");
    expect(without.value.reevaluatedRunIds).toEqual([]);
    expect(await entry(blocked.runId)).toEqual(beforeBlocked);
    expect((await audit(without.value.policyVersionId)).rows.map((row) => row.action)).toEqual([
      "m4.policy.changed",
    ]);
    expect((await pending()).items.map(({ runId }) => runId)).toContain(blocked.runId);

    const command = await strict();
    const notifications = vi.spyOn(
      app.get<m5.NotificationService>(m5.NOTIFICATION_SERVICE),
      "publishInTx",
    );
    const response = await request("", pm, bodyOf(command), command.requestKey);
    expect(response.status).toBe(200);
    const saved = (await response.json()) as m4.PolicySaveResult;
    expect(saved.reevaluatedRunIds).toEqual([blocked.runId, review.runId].sort());
    expect(saved.newlyBlockedRunIds).toEqual([blocked.runId]);
    expect(notifications).not.toHaveBeenCalled();
    notifications.mockRestore();
    const closed = await entry(blocked.runId);
    expect(closed?.closedByReevaluationAt).toBeInstanceOf(Date);
    expect(closed).toMatchObject({
      approvalStatus: "pending_approval",
      closedByEvaluationId: closed?.currentPolicyEvaluationId,
    });
    expect(await history(blocked.runId)).toMatchObject([
      { trigger: "stage", id: blocked.original.value.policyEvaluationId, decision: "allowed" },
      {
        trigger: "reevaluation",
        decision: "blocked",
        supersedesEvaluationId: blocked.original.value.policyEvaluationId,
      },
    ]);
    expect(await blocked.evaluate()).toEqual(blocked.original);
    expect(await history(review.runId)).toMatchObject([
      { trigger: "stage" },
      {
        trigger: "reevaluation",
        decision: "review_required",
        policyVersionId: saved.policyVersionId,
      },
    ]);
    expect(await entry(review.runId)).toMatchObject({ closedByReevaluationAt: null });
    expect(await Promise.all(excluded.map(entry))).toEqual(previous);
    for (const runId of excluded) expect(await history(runId)).toHaveLength(1);
    const pendingIds = (await pending()).items.map(({ runId }) => runId);
    expect(pendingIds).not.toContain(blocked.runId);
    expect(pendingIds).toContain(review.runId);
    expect(await decide(blocked.runId)).toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_BLOCKED" },
    });
    for (const targetNetwork of ["local_hardhat", "sepolia"] as const) {
      const gate = await app.get<m4.DeploymentGate>(m4.DEPLOYMENT_GATE).checkRunForTarget(ctx, {
        runId: blocked.runId,
        targetNetwork,
      });
      if (!gate.ok) throw new Error("Expected a deployment gate answer");
      expect(gate.value.allowed).toBe(false);
      expect(gate.value.denialReasons.map(({ code }) => code)).toContain("POLICY_BLOCKED");
    }
    expect(
      (
        await app.get<m1.RunReadService>(m1.RUN_READ_SERVICE).getRunSummaries(ctx, [blocked.runId])
      ).get(blocked.runId)?.outcome,
    ).toBe("passed");
    const events = await audit(saved.policyVersionId);
    expect(events.rows).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          action: "m4.policy.pending_reevaluated",
          details: saved,
          actor_component: "m4.reevaluation",
          on_behalf_of_user_id: fx.user.pm.id,
        }),
      ]),
    );
    const prefetch = vi
      .spyOn(app.get(GovernanceRepository), "findOpenPendingRunIds")
      .mockRejectedValueOnce(new UnavailableError("database"));
    try {
      expect(await service.save(ctx, command)).toEqual({ ok: true, value: saved });
      expect(prefetch).toHaveBeenCalledOnce();
    } finally {
      prefetch.mockRestore();
    }
    expect((await audit(saved.policyVersionId)).rows).toEqual(events.rows);
    expect(await history(blocked.runId)).toHaveLength(2);
    expect(await history(review.runId)).toHaveLength(2);
    const next = await service.save(ctx, await strict());
    expect(next).toMatchObject({
      ok: true,
      value: { reevaluatedRunIds: [review.runId], newlyBlockedRunIds: [] },
    });
    expect(await entry(blocked.runId)).toEqual(closed);
  }, 30_000);

  it("[#253] rolls back reevaluation, audit, version and key when completion fails", async () => {
    await loose();
    const run = await waitingRun();
    const before = await current();
    const previous = await entry(run.runId);
    const command = await strict();
    const complete = vi
      .spyOn(app.get<m5.IdempotencyStore>(m5.IDEMPOTENCY_STORE), "completeInTx")
      .mockResolvedValueOnce(false);
    const writes = vi.spyOn(app.get<m5.AuditService>(m5.AUDIT_SERVICE), "recordInTx");
    try {
      await expect(service.save(ctx, command)).rejects.toBeInstanceOf(UnavailableError);
      const event = writes.mock.calls.find(
        ([, , event]) => event.action === "m4.policy.pending_reevaluated",
      )?.[2];
      expect(event).toBeDefined();
      expect((await audit(event!.resource.id as PolicyVersionId)).rows).toEqual([]);
    } finally {
      complete.mockRestore();
      writes.mockRestore();
    }
    expect(await current()).toEqual(before);
    expect(await entry(run.runId)).toEqual(previous);
    expect(await history(run.runId)).toHaveLength(1);
    expect((await keyState(command.requestKey)).rows).toEqual([]);
    const retried = await service.save(ctx, command);
    if (!retried.ok) throw new Error("Expected retry to save");
    expect(retried.value.newlyBlockedRunIds).toContain(run.runId);
  }, 30_000);

  it("[#253] locks the actual pending set and retries when a run enters after prefetch", async () => {
    await loose();
    const late = await stageRun();
    const repository = app.get(GovernanceRepository);
    const read = repository.findOpenPendingRunIds.bind(repository);
    const prefetch = vi
      .spyOn(repository, "findOpenPendingRunIds")
      .mockImplementationOnce(async (id) => {
        const ids = await read(id);
        await late.finalize();
        return ids;
      });
    try {
      expect(await service.save(ctx, await strict())).toMatchObject({
        ok: true,
        value: { newlyBlockedRunIds: [late.runId] },
      });
      expect(prefetch).toHaveBeenCalledTimes(2);
    } finally {
      prefetch.mockRestore();
    }
    expect(await history(late.runId)).toHaveLength(2);
  }, 30_000);

  it("[#253] returns a retryable policy conflict after three incomplete prefetches", async () => {
    await loose();
    const run = await waitingRun();
    const before = await current();
    const previous = await entry(run.runId);
    const command = await strict();
    const prefetch = vi
      .spyOn(app.get(GovernanceRepository), "findOpenPendingRunIds")
      .mockResolvedValue([]);
    try {
      const response = await request("", pm, bodyOf(command), command.requestKey);
      expect(response.status).toBe(409);
      expect(await response.json()).toMatchObject({
        code: "M4_POLICY_VERSION_CONFLICT",
        detail: "Runs waiting for approval changed while saving. Try saving again.",
      });
      expect(prefetch).toHaveBeenCalledTimes(3);
    } finally {
      prefetch.mockRestore();
    }
    expect(await current()).toEqual(before);
    expect(await entry(run.runId)).toEqual(previous);
    expect(await history(run.runId)).toHaveLength(1);
    expect((await keyState(command.requestKey)).rows).toEqual([]);
    expect(await service.save(ctx, command)).toMatchObject({ ok: true });
  }, 30_000);

  it.each(["approval", "save"] as const)(
    "[#253] %s locks first when approval races re-check",
    async (first) => {
      await loose();
      const run = await waitingRun();
      const command = await strict();
      const repository = app.get(GovernanceRepository);
      const locked = Promise.withResolvers<void>();
      const release = Promise.withResolvers<void>();
      const lockEntry = repository.lockEntryInTx.bind(repository);
      const lockPending = repository.lockOpenPendingInTx.bind(repository);
      const spy =
        first === "approval"
          ? vi.spyOn(repository, "lockEntryInTx").mockImplementationOnce(async (...args) => {
              const row = await lockEntry(...args);
              locked.resolve();
              await release.promise;
              return row;
            })
          : vi.spyOn(repository, "lockOpenPendingInTx").mockImplementationOnce(async (...args) => {
              const rows = await lockPending(...args);
              locked.resolve();
              await release.promise;
              return rows;
            });
      const start = first === "approval" ? decide(run.runId) : service.save(ctx, command);
      const settled = Promise.allSettled([start]);
      const waiting =
        first === "approval"
          ? vi.spyOn(repository, "lockOpenPendingInTx")
          : vi.spyOn(repository, "lockEntryInTx");
      try {
        await vi.waitFor(() => expect(spy).toHaveBeenCalledOnce(), { timeout: 8_000 });
        await locked.promise;
        const other = first === "approval" ? service.save(ctx, command) : decide(run.runId);
        const both = Promise.allSettled([start, other]);
        try {
          await vi.waitFor(() => expect(waiting).toHaveBeenCalledOnce(), { timeout: 8_000 });
        } finally {
          release.resolve();
          await both;
        }
        expect(await start).toMatchObject({ ok: true });
        if (first === "approval") {
          expect(await other).toMatchObject({ ok: true, value: { newlyBlockedRunIds: [] } });
          expect(await entry(run.runId)).toMatchObject({
            approvalStatus: "approved",
            closedByReevaluationAt: null,
          });
          expect(await history(run.runId)).toHaveLength(1);
          expect(
            await db.db.select().from(runApprovals).where(eq(runApprovals.runId, run.runId)),
          ).toHaveLength(1);
        } else {
          expect(await other).toMatchObject({ ok: false, error: { code: "M4_POLICY_BLOCKED" } });
          const closed = await entry(run.runId);
          expect(closed?.approvalStatus).toBe("pending_approval");
          expect(closed?.closedByReevaluationAt).toBeInstanceOf(Date);
          expect(await history(run.runId)).toHaveLength(2);
          expect(
            await db.db.select().from(runApprovals).where(eq(runApprovals.runId, run.runId)),
          ).toEqual([]);
        }
      } finally {
        release.resolve();
        await settled;
        spy.mockRestore();
        waiting.mockRestore();
      }
    },
    30_000,
  );

  it.each([false, true])(
    "[#253] small pool permission timeout rolls back and permits same-key retry (recheck=%s)",
    async (reevaluatePending) => {
      await loose();
      const run = await waitingRun();
      const before = await current();
      const previous = await entry(run.runId);
      const command = { ...(await strict()), reevaluatePending };
      const other = { ...command, requestKey: key() };
      const pool = createDatabasePool("api", database.databaseUrl, 2);
      const dbSpy = vi
        .spyOn(db, "db", "get")
        .mockReturnValue(drizzle({ client: pool, casing: "snake_case" }));
      const projects = app.get<m5.ProjectLifecycleService>(m5.PROJECT_LIFECYCLE_SERVICE);
      const active = projects.assertProjectActiveInTx.bind(projects);
      const enter = Promise.withResolvers<void>();
      let entered = 0;
      const rendezvous = async (...args: Parameters<typeof active>) => {
        entered += 1;
        await enter.promise;
        return active(...args);
      };
      const transactionSpy = vi
        .spyOn(projects, "assertProjectActiveInTx")
        .mockImplementationOnce(rendezvous)
        .mockImplementationOnce(rendezvous);
      // Hold both transaction connections until both real permission checkouts time out.
      const permissions = app.get<m5.PermissionService>(m5.PERMISSION_SERVICE);
      const can = permissions.can.bind(permissions);
      const releaseFailures = Promise.withResolvers<void>();
      let timedOut = 0;
      const permissionSpy = vi.spyOn(permissions, "can").mockImplementation(async (...args) => {
        try {
          return await can(...args);
        } catch (error) {
          if (args[1] === "policy.edit" && entered === 2) {
            timedOut += 1;
            await releaseFailures.promise;
          }
          throw error;
        }
      });
      const writes = vi.spyOn(app.get<m5.AuditService>(m5.AUDIT_SERVICE), "recordInTx");
      const saves = [service.save(ctx, command)];
      void Promise.allSettled(saves);
      try {
        await vi.waitFor(() => expect(entered).toBe(1), { timeout: 3_000 });
        saves.push(service.save(ctx, other));
        const resultsPromise = Promise.allSettled(saves);
        await vi.waitFor(() => expect(entered).toBe(2), { timeout: 3_000 });
        enter.resolve();
        await vi.waitFor(() => expect(timedOut).toBe(2), { timeout: 12_000 });
        releaseFailures.resolve();
        expect(await resultsPromise).toMatchObject([
          { status: "rejected", reason: { code: "PLATFORM_UNAVAILABLE" } },
          { status: "rejected", reason: { code: "PLATFORM_UNAVAILABLE" } },
        ]);
        expect(writes).not.toHaveBeenCalled();
        transactionSpy.mockRestore();
        permissionSpy.mockRestore();
        dbSpy.mockRestore();
        expect(await current()).toEqual(before);
        expect(await entry(run.runId)).toEqual(previous);
        expect(await history(run.runId)).toHaveLength(1);
        for (const attempt of [command, other]) {
          expect((await keyState(attempt.requestKey)).rows).toEqual([]);
        }
        expect(await service.save(ctx, command)).toMatchObject({ ok: true });
        expect((await keyState(command.requestKey)).rows).toEqual([{ state: "completed" }]);
      } finally {
        enter.resolve();
        releaseFailures.resolve();
        await Promise.allSettled(saves);
        transactionSpy.mockRestore();
        permissionSpy.mockRestore();
        writes.mockRestore();
        dbSpy.mockRestore();
        await pool.end();
      }
    },
    25_000,
  );
});
