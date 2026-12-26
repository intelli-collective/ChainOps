import { randomUUID } from "node:crypto";
import { m1, m4, m5, type PolicyVersionId, type RequestKey } from "@chainops/contracts";
import type { INestApplication } from "@nestjs/common";
import { desc, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  seedGovernanceRuns,
  setGovernanceFixtureArchived,
} from "../../../../test/support/m1/governance-runs.js";
import { approvalFixtureCookie } from "../../../../test/support/m5/approval-session.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { createApi } from "../../../main.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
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
    await db.withTransaction(async (tx) => {
      seededRunId = (await seedGovernanceRuns(tx)).first.runId;
      await service.createDefaultInTx(tx, ctx, projectId);
      pm = await approvalFixtureCookie(app, tx, fx.user.pm.id);
      developer = await approvalFixtureCookie(app, tx, fx.user.developer.id);
      outsider = await approvalFixtureCookie(app, tx, fx.user.member.id);
    });
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1/projects/${projectId}/security/policy`;
  });
  afterAll(async () => {
    await app?.close();
    await database?.stop();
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

  it("[#234] HTTP save exposes the new version; reevaluation remains explicitly unavailable", async () => {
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
    const before = await current();
    await expect(
      service.save(ctx, { ...(await input()), reevaluatePending: true }),
    ).rejects.toMatchObject({ code: "PLATFORM_UNAVAILABLE" });
    expect(await current()).toEqual(before);
  });
});
