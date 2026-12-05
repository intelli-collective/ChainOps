// C-001 contract suite: M5 permission service (ADR-020, TST-11).
// Runs against the stand-in and the real service (#131). The real side reads the shared fixtures
// in one transaction that is rolled back after the suite: the developer may `run.start` and may
// not `finding.acknowledge` (PM only), `project.archive` or system actions.
import type { CallContext, CorrelationId, JobEnvelope, m5 } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { developerCtx, PermissionStandIn } from "../../../../test/support/stand-ins/m5/index.js";
import { ForbiddenError, NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import {
  openRollbackTx,
  realPermissions,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";

type PermissionService = m5.PermissionService;

const ctx: CallContext = developerCtx;
const project: m5.Resource = {
  type: "project",
  id: fx.project.chainVault.id,
  organizationId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
};
const envelope: JobEnvelope = {
  v: 1,
  correlationId: "019ae000-0000-7000-8000-000000000c03" as CorrelationId,
  actor: { kind: "user", userId: fx.user.developer.id },
  orgId: fx.org.chainOpsTeam.id,
  projectId: fx.project.chainVault.id,
};

const permissionContract = defineContractSuite<PermissionService>("PermissionService", (perms) => {
  it("[C-001] allows an action the actor holds", async () => {
    expect(await perms().can(ctx, "run.start", project)).toMatchObject({ allowed: true });
  });

  it("[C-001] denies by default with a PermissionDenyReason, never throws", async () => {
    const decision = await perms().can(ctx, "finding.acknowledge", project);
    expect(decision.allowed).toBe(false);
    expect(decision).toHaveProperty("reason");
  });

  it("[C-001] denies a system action to a user actor", async () => {
    expect((await perms().can(ctx, "system.run.execute", project)).allowed).toBe(false);
  });

  it("[C-001] assertCan throws ForbiddenError with the denial reason", async () => {
    const denied = perms().assertCan(ctx, "project.archive", project);
    await expect(denied).rejects.toBeInstanceOf(ForbiddenError);
    await expect(denied).rejects.toHaveProperty("code", "M5_FORBIDDEN");
  });

  it("[C-001] assertCan resolves when allowed", async () => {
    await expect(perms().assertCan(ctx, "run.start", project)).resolves.toBeDefined();
  });

  it("[C-001] forJob builds ctx from the envelope", async () => {
    expect(await perms().forJob(envelope, "run.start")).toEqual({
      actor: envelope.actor,
      organizationId: envelope.orgId,
      projectId: envelope.projectId,
      correlationId: envelope.correlationId,
    });
  });

  it("[C-001] forJob throws NonRetryableJobError on denial", async () => {
    await expect(perms().forJob(envelope, "finding.acknowledge")).rejects.toBeInstanceOf(
      NonRetryableJobError,
    );
  });

  it("[C-001] evaluateMany answers every action asked", async () => {
    const decisions = await perms().evaluateMany(
      ctx,
      ["run.start", "finding.acknowledge"],
      project,
    );
    expect(decisions.get("run.start")?.allowed).toBe(true);
    expect(decisions.get("finding.acknowledge")?.allowed).toBe(false);
  });
});

permissionContract("stand-in", () => new PermissionStandIn({ allow: ["run.start"] }));

describe("real side", () => {
  let fixture: RollbackFixture | undefined;
  beforeAll(async () => {
    fixture = await openRollbackTx();
    await seedTenancy(fixture.tx);
  });
  afterAll(async () => {
    await fixture?.rollback();
  });
  permissionContract("real", () => realPermissions(fixture?.tx));
});

// Stand-in only: configurable answers and the recorded checks other modules assert on.
it("[C-001] stand-in returns the configured deny reason and records each check", async () => {
  const perms = new PermissionStandIn({ allow: "all", deny: { "run.start": "PROJECT_ARCHIVED" } });
  expect(await perms.can(ctx, "run.start", project)).toEqual({
    allowed: false,
    reason: "PROJECT_ARCHIVED",
  });
  expect(await perms.can(ctx, "run.cancel", project)).toEqual({ allowed: true });
  expect(perms.checkedActions()).toEqual(["run.start", "run.cancel"]);
});

it("[C-001] stand-in never allows a system action to a user actor, even with allow all (K17)", async () => {
  const perms = new PermissionStandIn({ allow: "all" });
  expect(await perms.can(ctx, "system.run.execute", project)).toEqual({
    allowed: false,
    reason: "SYSTEM_ACTION_NOT_ALLOWED",
  });
  const systemCtx: CallContext = {
    ...ctx,
    actor: { kind: "system", component: "m1.run-executor" },
  };
  expect((await perms.can(systemCtx, "system.run.execute", project)).allowed).toBe(true);
});

it("[C-001] stand-in reports self-approval on run.approve when configured", async () => {
  const perms = new PermissionStandIn({ allow: ["run.approve"], selfApproval: true });
  expect(await perms.assertCan(ctx, "run.approve", project)).toEqual({ isSelfApproval: true });
  perms.denyAll("NOT_PROJECT_MEMBER");
  expect(await perms.can(ctx, "run.approve", project)).toEqual({
    allowed: false,
    reason: "NOT_PROJECT_MEMBER",
  });
});
