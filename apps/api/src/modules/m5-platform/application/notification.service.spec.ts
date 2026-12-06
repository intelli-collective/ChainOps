// publishInTx (C-005): what it enqueues and what it refuses. Delivery is in the .int spec.
import type {
  CallContext,
  CorrelationId,
  m1,
  m5,
  NotificationEventId,
  RunId,
  Tx,
} from "@chainops/contracts";
import { links } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { NotificationService } from "./notification.service.js";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const runId = "019ae000-0000-7000-8000-000000000e02" as RunId;
const tx = {} as Tx;
const ctx: CallContext = {
  actor: { kind: "user", userId: fx.user.approverDeveloper.id },
  organizationId: org.id,
  projectId: project.id,
  correlationId: "019ae000-0000-7000-8000-000000000c31" as CorrelationId,
};
const input: m5.NotificationPublishInput<"run.approved"> = {
  eventId: "019ae000-0000-7000-8000-000000000f01" as NotificationEventId,
  type: "run.approved",
  organizationId: org.id,
  projectId: project.id,
  resource: { type: "run", id: runId },
  hints: { actorUserId: fx.user.approverDeveloper.id, authorUserId: fx.user.developer.id },
  display: { title: "Run #128 approved", body: "Developer Two approved run #128." },
  link: links.run("chainops-team", project.id, 128),
  data: { runId, runNumber: 128, decidedByUserId: fx.user.approverDeveloper.id },
};

function service() {
  const sendInTx = vi.fn().mockResolvedValue("job-1");
  const queue = { sendInTx } as unknown as m1.QueueService;
  const subject = new NotificationService(
    queue,
    undefined as never,
    undefined as never,
    undefined as never,
    undefined as never,
  );
  return { subject, sendInTx };
}

describe("NotificationService.publishInTx", () => {
  it("[T-M5-010-AC1] enqueues m5.deliver-notification in the caller's transaction, keyed by eventId", async () => {
    const { subject, sendInTx } = service();
    await expect(subject.publishInTx(tx, ctx, input)).resolves.toBe("job-1");
    expect(sendInTx).toHaveBeenCalledOnce();
    const [passedTx, queue, payload, options] = sendInTx.mock.calls[0] as unknown[];
    expect(passedTx).toBe(tx);
    expect(queue).toBe("m5.deliver-notification");
    expect(options).toEqual({ singletonKey: input.eventId });
    expect(payload).toMatchObject({
      v: 1,
      correlationId: ctx.correlationId,
      actor: { kind: "system", component: "m5.notification-delivery" },
      orgId: org.id,
      projectId: project.id,
      eventId: input.eventId,
      type: "run.approved",
    });
  });

  it("[T-M5-010-AC1] writes no inbox row itself: only the job inserts", async () => {
    const { subject, sendInTx } = service();
    await subject.publishInTx(tx, ctx, input);
    expect(sendInTx).toHaveBeenCalledTimes(1);
  });

  it("[T-M5-010-AC1] refuses to publish into another organization", () => {
    const { subject, sendInTx } = service();
    const other = { ...input, organizationId: "019ae000-0000-7000-8000-000000000202" as never };
    expect(() => subject.publishInTx(tx, ctx, other)).toThrow(ValidationFailedError);
    expect(sendInTx).not.toHaveBeenCalled();
  });

  it("[T-M5-010-AC1] refuses to publish into another project than the call's", () => {
    const { subject, sendInTx } = service();
    const other = { ...input, projectId: "019ae000-0000-7000-8000-000000000302" as never };
    expect(() => subject.publishInTx(tx, ctx, other)).toThrow(ValidationFailedError);
    expect(sendInTx).not.toHaveBeenCalled();
  });

  it("[T-M5-010-AC1] lets the queue's failure fail the caller's transaction", async () => {
    const { subject, sendInTx } = service();
    sendInTx.mockRejectedValue(new Error("enqueue failed"));
    await expect(subject.publishInTx(tx, ctx, input)).rejects.toThrow("enqueue failed");
  });
});
