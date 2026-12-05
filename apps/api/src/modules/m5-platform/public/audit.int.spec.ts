// C-004 contract suite: M5 audit service (ADR-021, ADR-028, TST-11).
// Runs against the stand-in now; the real-service ticket adds the real side (withRollbackTx).
import type { CallContext, CorrelationId, m5, RunId, Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  AuditStandIn,
  developerCtx,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";

type AuditService = m5.AuditService;

const projectId = fx.project.chainVault.id;
const organizationId = fx.org.chainOpsTeam.id;
const tx = {} as Tx;
const pmCtx: CallContext = {
  ...userCtx(fx.user.pm.id),
  correlationId: "019ae000-0000-7000-8000-000000000c05" as CorrelationId,
};
const archived: m5.AuditEventInput<"m5.project.archived"> = {
  action: "m5.project.archived",
  resource: { type: "project", id: projectId },
  organizationId,
  projectId,
  details: { cancelledQueuedRunIds: [], cause: "user" },
  detailsSchemaVersion: 1,
};
const restored: m5.AuditEventInput<"m5.project.restored"> = {
  action: "m5.project.restored",
  resource: { type: "project", id: projectId },
  organizationId,
  projectId,
  details: {},
  detailsSchemaVersion: 1,
};

const auditContract = defineContractSuite<AuditService>("AuditService", (audit) => {
  it("[C-004] recordInTx stores the event with actor and correlation ID from ctx", async () => {
    const id = await audit().recordInTx(tx, pmCtx, archived);
    const [event] = await audit().listRecentForProject(pmCtx, projectId, 10);
    expect(event).toMatchObject({
      ...archived,
      id,
      actor: pmCtx.actor,
      correlationId: pmCtx.correlationId,
    });
    expect(event?.occurredAt).toMatch(/Z$/);
  });

  it("[C-004] listRecentForProject returns newest first and honours the limit", async () => {
    await audit().recordInTx(tx, pmCtx, archived);
    const restoredId = await audit().recordInTx(tx, pmCtx, restored);
    const recent = await audit().listRecentForProject(pmCtx, projectId, 1);
    expect(recent.map((e) => e.id)).toEqual([restoredId]);
  });

  it("[C-004] recordStandalone stores an approval refusal", async () => {
    const id = await audit().recordStandalone(developerCtx, {
      action: "m4.run.approval_refused",
      resource: { type: "run", id: "019ae000-0000-7000-8000-000000000e02" },
      organizationId,
      projectId,
      details: {
        runId: "019ae000-0000-7000-8000-000000000e02" as RunId,
        runNumber: 128,
        attemptedDecision: "approve",
        reason: "SELF_APPROVAL_DISABLED",
      },
      detailsSchemaVersion: 1,
    });
    const [event] = await audit().listRecentForProject(developerCtx, projectId, 1);
    expect(event).toMatchObject({ id, action: "m4.run.approval_refused" });
  });
});

auditContract("stand-in", () => new AuditStandIn());

// Stand-in only: the helpers another module's test uses to assert "audit X recorded".
it("[C-004] stand-in exposes recorded events by action", async () => {
  const audit = new AuditStandIn();
  await audit.recordInTx(tx, pmCtx, archived);
  expect(audit.actions()).toEqual(["m5.project.archived"]);
  expect(audit.recorded("m5.project.archived")[0]?.details.cause).toBe("user");
  expect(audit.recorded("m5.project.restored")).toEqual([]);
});

it("[C-004] stand-in stores one event per (action, operationKey)", async () => {
  const audit = new AuditStandIn();
  const first = await audit.recordInTx(tx, pmCtx, { ...archived, operationKey: "op-1" });
  const again = await audit.recordInTx(tx, pmCtx, { ...archived, operationKey: "op-1" });
  expect(again).toBe(first);
  expect(audit.events).toHaveLength(1);
});

it("[C-004] stand-in can fail writes so the caller's rollback is tested", async () => {
  const audit = new AuditStandIn().failWith(new Error("M5_AUDIT_WRITE_FAILED"));
  await expect(audit.recordInTx(tx, pmCtx, archived)).rejects.toThrow("M5_AUDIT_WRITE_FAILED");
  expect(audit.events).toEqual([]);
});
