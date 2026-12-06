// deliver (the m5.deliver-notification handler body) against real PostgreSQL (TST-04, #133).
// Each test seeds the shared fixtures in a rolled-back transaction.
import type {
  CorrelationId,
  DeliverNotificationPayload,
  NotificationEventId,
  OrganizationId,
  UserId,
} from "@chainops/contracts";
import { links } from "@chainops/contracts";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { NotificationsRepository } from "../infra/notifications.repository.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { PermissionFactsRepository } from "../infra/permission-facts.repository.js";
import { ProjectsRepository } from "../infra/projects.repository.js";
import { notifications } from "../infra/tables/notifications.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projectRunApprovers } from "../infra/tables/project-run-approvers.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { NotificationService } from "./notification.service.js";
import { PermissionService } from "./permission.service.js";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const eventId = "019ae000-0000-7000-8000-000000000f01" as NotificationEventId;
const otherOrgId = "019ae000-0000-7000-8000-000000000202" as OrganizationId;

const payload = (over: Partial<DeliverNotificationPayload> = {}): DeliverNotificationPayload => ({
  v: 1,
  correlationId: "019ae000-0000-7000-8000-000000000c31" as CorrelationId,
  actor: { kind: "system", component: "m5.notification-delivery" },
  orgId: org.id,
  projectId: project.id,
  eventId,
  type: "deployment.failed",
  resource: { type: "deployment", id: "019ae000-0000-7000-8000-000000000d01" },
  hints: { deployerUserId: fx.user.developer.id },
  display: { title: "Deployment failed", body: "The deployment did not confirm." },
  link: links.run("chainops-team", project.id, 128),
  data: {} as never,
  ...over,
});

function withService(body: (service: NotificationService, tx: Tx) => Promise<void>) {
  return withRollbackTx(async (tx) => {
    await seedTenancy(tx);
    // Its own transaction becomes the test's: nothing outlives the rollback.
    const database = {
      db: tx,
      withTransaction: <T>(operation: (inner: Tx) => Promise<T>) => operation(tx),
    } as unknown as DatabaseService;
    const projectsRepo = new ProjectsRepository();
    const permissions = new PermissionService(
      database,
      new OrganizationsRepository(),
      projectsRepo,
      new PermissionFactsRepository(),
      new ConfigService({ CHAINOPS_EMAIL_VERIFICATION: "off" }),
    );
    const service = new NotificationService(
      undefined as never,
      permissions,
      database,
      projectsRepo,
      new NotificationsRepository(),
    );
    await body(service, tx);
  });
}

const rowsFor = async (tx: Tx): Promise<UserId[]> =>
  (await tx.select().from(notifications).where(eq(notifications.sourceEventId, eventId)))
    .map((row) => row.recipientUserId as UserId)
    .sort();

describe("NotificationService.deliver (real database)", () => {
  it("[T-M5-010-AC1] a job delivered twice leaves one row per recipient (TST-08)", () =>
    withService(async (service, tx) => {
      const first = await service.deliver(payload());
      const second = await service.deliver(payload());
      // deployer (developer) + the one PM.
      expect(first).toBe(2);
      expect(second).toBe(0);
      expect(await rowsFor(tx)).toEqual([fx.user.developer.id, fx.user.pm.id].sort());
    }));

  it("[T-M5-010-AC2] a removed member receives nothing", () =>
    withService(async (service, tx) => {
      await tx.delete(projectMembers).where(eq(projectMembers.userId, fx.user.developer.id));
      await service.deliver(
        payload({ type: "run.approved", hints: { authorUserId: fx.user.developer.id } }),
      );
      expect(await rowsFor(tx)).toEqual([]);
    }));

  it("[T-M5-010-AC2] a removed deployer is skipped but the PMs are still notified", () =>
    withService(async (service, tx) => {
      await tx.delete(projectMembers).where(eq(projectMembers.userId, fx.user.developer.id));
      await service.deliver(payload());
      expect(await rowsFor(tx)).toEqual([fx.user.pm.id]);
    }));

  it("[T-M5-010-AC3] run.awaiting_approval reaches the PM and the listed developer, not the starter", () =>
    withService(async (service, tx) => {
      await service.deliver(
        payload({ type: "run.awaiting_approval", hints: { authorUserId: fx.user.pm.id } }),
      );
      expect(await rowsFor(tx)).toEqual([fx.user.approverDeveloper.id]);
    }));

  it("[T-M5-010-AC3] self-approval on keeps the starter among the recipients", () =>
    withService(async (service, tx) => {
      await tx.update(projects).set({ allowSelfApproval: true }).where(eq(projects.id, project.id));
      await service.deliver(
        payload({ type: "run.awaiting_approval", hints: { authorUserId: fx.user.pm.id } }),
      );
      expect(await rowsFor(tx)).toEqual([fx.user.approverDeveloper.id, fx.user.pm.id].sort());
    }));

  it("[T-M5-010-AC3] a developer removed from the approver list is not notified", () =>
    withService(async (service, tx) => {
      await tx.delete(projectRunApprovers).where(eq(projectRunApprovers.projectId, project.id));
      await service.deliver(
        payload({ type: "run.awaiting_approval", hints: { authorUserId: fx.user.developer.id } }),
      );
      expect(await rowsFor(tx)).toEqual([fx.user.pm.id]);
    }));

  it("[T-M5-010-AC1] copies display text, link and resource onto each row", () =>
    withService(async (service, tx) => {
      await service.deliver(payload());
      const [row] = await tx
        .select()
        .from(notifications)
        .where(eq(notifications.sourceEventId, eventId));
      expect(row).toMatchObject({
        organizationId: org.id,
        projectId: project.id,
        type: "deployment.failed",
        resourceType: "deployment",
        title: "Deployment failed",
        link: links.run("chainops-team", project.id, 128),
        readAt: null,
      });
    }));

  it("[T-M5-010-AC1] writes nothing for a project that is not in the job's organization", () =>
    withService(async (service, tx) => {
      // The ID-swap case (ADR-020 rule 7): the project exists, but not in this organization.
      await expect(service.deliver(payload({ orgId: otherOrgId }))).resolves.toBe(0);
      expect(await rowsFor(tx)).toEqual([]);
    }));

  it("[T-M5-010-AC1] refuses a job whose actor is not the delivery component", () =>
    withService(async (service, tx) => {
      const forged = payload({
        actor: { kind: "system", component: "m1.run-executor" },
      });
      await expect(service.deliver(forged)).rejects.toBeInstanceOf(NonRetryableJobError);
      expect(await rowsFor(tx)).toEqual([]);
    }));

  it("[T-M5-010-AC1] refuses, without retrying, a resource id that is not a UUID", () =>
    withService(async (service, tx) => {
      const bad = payload({ resource: { type: "deployment", id: "not-a-uuid" } });
      await expect(service.deliver(bad)).rejects.toBeInstanceOf(NonRetryableJobError);
      expect(await rowsFor(tx)).toEqual([]);
    }));

  it("[T-M5-010-AC1] still delivers for an archived project (lifecycle none for system.notification.deliver)", () =>
    withService(async (service, tx) => {
      await tx
        .update(projects)
        .set({ archivedAt: new Date(), archivedByUserId: fx.user.pm.id })
        .where(eq(projects.id, project.id));
      await expect(service.deliver(payload())).resolves.toBe(2);
      expect(await rowsFor(tx)).toEqual([fx.user.developer.id, fx.user.pm.id].sort());
    }));

  it("[T-M5-010-AC1] writes nothing for a deleted project", () =>
    withService(async (service, tx) => {
      await tx
        .update(projects)
        .set({ archivedAt: new Date(), archivedByUserId: fx.user.pm.id, deletedAt: new Date() })
        .where(eq(projects.id, project.id));
      await expect(service.deliver(payload())).resolves.toBe(0);
      expect(await rowsFor(tx)).toEqual([]);
    }));
});
