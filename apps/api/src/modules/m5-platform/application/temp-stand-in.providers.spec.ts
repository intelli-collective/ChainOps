// TEMP-STAND-IN bindings (#114) must fail closed (R1) and resolve for every M5 token.
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  m5,
  type OrganizationId,
  type Tx,
} from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ForbiddenError, NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { PlatformAccessModule } from "../platform-access.module.js";

const orgId = "019ae000-0000-7000-8000-000000000201" as OrganizationId;
const ctx: CallContext = {
  actor: { kind: "system", component: "platform.maintenance" },
  organizationId: orgId,
  correlationId: "019ae000-0000-7000-8000-000000000c09" as CorrelationId,
};
const resource: m5.Resource = { type: "organization", id: orgId, organizationId: orgId };

describe("M5 TEMP-STAND-IN bindings", () => {
  let app: INestApplicationContext;
  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(PlatformAccessModule, { logger: false });
  });
  afterAll(async () => {
    await app.close();
  });

  it("resolves every M5 facade token from PlatformAccessModule", () => {
    for (const token of [
      m5.PERMISSION_SERVICE,
      m5.PROJECT_LIFECYCLE_SERVICE,
      m5.MEMBERS_DIRECTORY,
      m5.CALL_CONTEXT_FACTORY,
      m5.AUDIT_SERVICE,
      m5.NOTIFICATION_SERVICE,
      m5.PROJECT_LIFECYCLE_COMMANDS,
      m5.MEMBERSHIP_COMMANDS,
    ]) {
      expect(app.get(token)).toBeDefined();
    }
  });

  it("denies every permission check (fail closed)", async () => {
    const perms = app.get<m5.PermissionService>(m5.PERMISSION_SERVICE);
    expect((await perms.can(ctx, "org.view", resource)).allowed).toBe(false);
    await expect(perms.assertCan(ctx, "org.view", resource)).rejects.toBeInstanceOf(ForbiddenError);
    const envelope = { v: 1, correlationId: ctx.correlationId, actor: ctx.actor, orgId } as const;
    await expect(perms.forJob(envelope, "system.maintenance.cleanup")).rejects.toBeInstanceOf(
      NonRetryableJobError,
    );
    const many = await perms.evaluateMany(ctx, ["org.view"], resource);
    expect(many.get("org.view")?.allowed).toBe(false);
  });

  it("rejects audit writes, so no unaudited change can commit (C-004)", async () => {
    const audit = app.get<m5.AuditService>(m5.AUDIT_SERVICE);
    await expect(audit.recordInTx({} as Tx, ctx, {} as never)).rejects.toThrow(/TEMP-STAND-IN/);
  });

  it("throws synchronously from the synchronous forSystem", () => {
    const factory = app.get<m5.CallContextFactory>(m5.CALL_CONTEXT_FACTORY);
    expect(() =>
      factory.forSystem("m3.watcher", { organizationId: orgId }, ctx.correlationId),
    ).toThrow(/TEMP-STAND-IN/);
  });
});
