// C-005 contract suite: M5 notification API (ADR-028 rules 5–7, TST-11).
// Runs against the stand-in and the real service (#133). The real side uses a recording queue:
// pg-boss needs the whole worker, and the queue itself is tested in platform/queue.
import type { m5, NotificationEventId, RunId, Tx } from "@chainops/contracts";
import { links } from "@chainops/contracts";
import { expect, it, vi } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { NotificationStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { NotificationService as RealNotificationService } from "../application/notification.service.js";
import { NotificationFacade } from "./notification.facade.js";

type NotificationService = m5.NotificationService;

const projectId = fx.project.chainVault.id;
const runId = "019ae000-0000-7000-8000-000000000e02" as RunId;
const tx = {} as Tx;
const ctx = userCtx(fx.user.approverDeveloper.id);
const approved: m5.NotificationPublishInput<"run.approved"> = {
  eventId: "019ae000-0000-7000-8000-000000000f01" as NotificationEventId,
  type: "run.approved",
  organizationId: fx.org.chainOpsTeam.id,
  projectId,
  resource: { type: "run", id: runId },
  hints: { actorUserId: fx.user.approverDeveloper.id, authorUserId: fx.user.developer.id },
  display: { title: "Run #128 approved", body: "Developer Two approved run #128." },
  link: links.run("chainops-team", projectId, 128),
  data: { runId, runNumber: 128, decidedByUserId: fx.user.approverDeveloper.id },
};

const notificationContract = defineContractSuite<NotificationService>(
  "NotificationService",
  (notifications) => {
    it("[C-005] publishInTx queues delivery and returns its job ID", async () => {
      const jobId = await notifications().publishInTx(tx, ctx, approved);
      expect(typeof jobId).toBe("string");
      expect(jobId.length).toBeGreaterThan(0);
    });
  },
);

notificationContract("stand-in", () => new NotificationStandIn());
notificationContract("real", () => {
  const queue = { sendInTx: vi.fn().mockResolvedValue("019ae000-0000-7000-8000-000000000a99") };
  const none = undefined as never;
  return new NotificationFacade(
    new RealNotificationService(queue as never, none, none, none, none),
  );
});

// Stand-in only: the helpers another module's test uses to assert "notification Y published".
it("[C-005] stand-in exposes published notifications by type", async () => {
  const notifications = new NotificationStandIn();
  await notifications.publishInTx(tx, ctx, approved);
  expect(notifications.publishedOf("run.approved")).toEqual([approved]);
  expect(notifications.publishedOf("run.rejected")).toEqual([]);
  expect(notifications.published[0]?.ctx).toBe(ctx);
});

it("[C-005] stand-in keeps one entry per eventId (singletonKey)", async () => {
  const notifications = new NotificationStandIn();
  const first = await notifications.publishInTx(tx, ctx, approved);
  expect(await notifications.publishInTx(tx, ctx, approved)).toBe(first);
  expect(notifications.eventIds()).toEqual([approved.eventId]);
});

it("[C-005] stand-in can fail publishes so the caller's rollback is tested", async () => {
  const notifications = new NotificationStandIn().failWith(new Error("enqueue failed"));
  await expect(notifications.publishInTx(tx, ctx, approved)).rejects.toThrow("enqueue failed");
  expect(notifications.published).toEqual([]);
});
