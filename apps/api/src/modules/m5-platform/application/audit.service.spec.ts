// Unit tests for the C-004 audit service (ADR-028 rules 1-4, ADR-021). No database: the
// repository and DatabaseService are fakes. Database behaviour is in public/audit.int.spec.ts.
import type {
  CallContext,
  CorrelationId,
  m5,
  OrganizationId,
  ProjectId,
  RunId,
  UserId,
} from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { AuditEventRow, NewAuditEventRow } from "../infra/audit-events.repository.js";
import {
  AuditService,
  AuditWriteFailedError,
  MAX_RECENT_AUDIT_EVENTS,
  toAuditEvent,
  toRow,
} from "./audit.service.js";

const ORG = "019ae000-0000-7000-8000-000000000201" as OrganizationId;
const PROJECT = "019ae000-0000-7000-8000-000000000301" as ProjectId;
const PM = "019ae000-0000-7000-8000-000000000103" as UserId;
const RUN = "019ae000-0000-7000-8000-000000000e02" as RunId;
const CORRELATION = "019ae000-0000-7000-8000-000000000c05" as CorrelationId;
const tx = {} as Tx;

const pmCtx: CallContext = {
  actor: { kind: "user", userId: PM },
  organizationId: ORG,
  projectId: PROJECT,
  correlationId: CORRELATION,
};
const archiveCtx: CallContext = {
  actor: { kind: "system", component: "m5.archive", onBehalfOfUserId: PM },
  organizationId: ORG,
  correlationId: CORRELATION,
};
const archived: m5.AuditEventInput<"m5.project.archived"> = {
  action: "m5.project.archived",
  resource: { type: "project", id: PROJECT },
  organizationId: ORG,
  projectId: PROJECT,
  details: { cancelledQueuedRunIds: [], cause: "user" },
  detailsSchemaVersion: 1,
};
const refused: m5.AuditEventInput<"m4.run.approval_refused"> = {
  action: "m4.run.approval_refused",
  resource: { type: "run", id: RUN },
  organizationId: ORG,
  projectId: PROJECT,
  details: {
    runId: RUN,
    runNumber: 128,
    attemptedDecision: "approve",
    reason: "SELF_APPROVAL_DISABLED",
  },
  detailsSchemaVersion: 1,
};

function setup(insert: (row: NewAuditEventRow) => Promise<string> = () => Promise.resolve("e-1")) {
  const repo = {
    insert: vi.fn((_db: unknown, row: NewAuditEventRow) => insert(row)),
    listRecentForProject: vi.fn((): Promise<AuditEventRow[]> => Promise.resolve([])),
    listPageForProject: vi.fn((): Promise<AuditEventRow[]> => Promise.resolve([])),
  };
  const ownTx = { own: true } as unknown as Tx;
  const database = {
    db: { pool: true },
    withTransaction: vi.fn(<T>(op: (t: Tx) => Promise<T>) => op(ownTx)),
  };
  const service = new AuditService(database as unknown as DatabaseService, repo);
  return { service, repo, database, ownTx };
}

describe("AuditService", () => {
  it("[AC-T-M5-009-01] recordInTx writes in the caller's transaction, not a new one", async () => {
    const { service, repo, database } = setup();
    await expect(service.recordInTx(tx, pmCtx, archived)).resolves.toBe("e-1");
    expect(repo.insert).toHaveBeenCalledWith(tx, expect.any(Object));
    expect(database.withTransaction).not.toHaveBeenCalled();
  });

  it("[ADR-028 r2.1] takes actor and correlation ID from ctx, never from the input", () => {
    const spoofed = { ...archived, actor: { kind: "user", userId: "x" }, correlationId: "y" };
    expect(toRow(pmCtx, spoofed as typeof archived)).toEqual({
      actorType: "user",
      actorUserId: PM,
      actorComponent: null,
      onBehalfOfUserId: null,
      action: "m5.project.archived",
      resourceType: "project",
      resourceId: PROJECT,
      organizationId: ORG,
      projectId: PROJECT,
      details: { cancelledQueuedRunIds: [], cause: "user" },
      detailsSchemaVersion: 1,
      correlationId: CORRELATION,
      operationKey: null,
    });
  });

  it("[ADR-028 r2.2] stores a system actor with its component and on-behalf-of user", () => {
    expect(toRow(archiveCtx, { ...archived, operationKey: "op-1" })).toMatchObject({
      actorType: "system",
      actorUserId: null,
      actorComponent: "m5.archive",
      onBehalfOfUserId: PM,
      operationKey: "op-1",
    });
  });

  it("[ADR-028 r2.1] maps a stored row back to the envelope", () => {
    const row = {
      id: "e-9",
      occurredAt: new Date("2026-12-05T10:00:00.000Z"),
      ...toRow(archiveCtx, archived),
    } as AuditEventRow;
    expect(toAuditEvent(row)).toEqual({
      ...archived,
      id: "e-9",
      occurredAt: "2026-12-05T10:00:00.000Z",
      actor: { kind: "system", component: "m5.archive", onBehalfOfUserId: PM },
      correlationId: CORRELATION,
    });
  });

  it("[AC-T-M5-009-03] an unknown action name does not compile and is refused at run time", async () => {
    const { service, repo } = setup();
    const unknown = { ...archived, action: "m5.project.renamed" };
    // @ts-expect-error -- "m5.project.renamed" is not in the closed AuditAction catalogue.
    const typed: m5.AuditEventInput = unknown;
    await expect(service.recordInTx(tx, pmCtx, typed)).rejects.toBeInstanceOf(
      AuditWriteFailedError,
    );
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it("[AC-T-M5-009-03] recordStandalone accepts only the three ADR-028 rule 3 actions", async () => {
    const { service, repo } = setup();
    // @ts-expect-error -- m5.project.archived must be written with recordInTx.
    const call = service.recordStandalone(pmCtx, archived);
    await expect(call).rejects.toBeInstanceOf(AuditWriteFailedError);
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it("[ADR-028 r3.1] recordStandalone writes in its own transaction", async () => {
    const { service, repo, database, ownTx } = setup();
    await expect(service.recordStandalone(pmCtx, refused)).resolves.toBe("e-1");
    expect(database.withTransaction).toHaveBeenCalledOnce();
    expect(repo.insert).toHaveBeenCalledWith(ownTx, expect.any(Object));
  });

  it("[ADR-028 r1.1] a failed insert throws M5_AUDIT_WRITE_FAILED so the change fails", async () => {
    const dbError = new Error("connection lost");
    const { service } = setup(() => Promise.reject(dbError));
    const failure = service.recordInTx(tx, pmCtx, archived);
    await expect(failure).rejects.toMatchObject({ code: "M5_AUDIT_WRITE_FAILED", cause: dbError });
  });

  it("[C-004] listRecentForProject scopes to ctx's organization and caps the limit", async () => {
    const { service, repo, database } = setup();
    await service.listRecentForProject(pmCtx, PROJECT, 10_000);
    expect(repo.listRecentForProject).toHaveBeenCalledWith(
      database.db,
      ORG,
      PROJECT,
      MAX_RECENT_AUDIT_EVENTS,
    );
  });

  it("[C-004] listRecentForProject returns nothing for a zero or negative limit", async () => {
    const { service, repo } = setup();
    await expect(service.listRecentForProject(pmCtx, PROJECT, 0)).resolves.toEqual([]);
    await expect(service.listRecentForProject(pmCtx, PROJECT, -3)).resolves.toEqual([]);
    await expect(service.listRecentForProject(pmCtx, PROJECT, Number.NaN)).resolves.toEqual([]);
    expect(repo.listRecentForProject).not.toHaveBeenCalled();
  });
});
