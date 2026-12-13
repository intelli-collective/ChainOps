import type {
  CallContext,
  CorrelationId,
  OrganizationId,
  ProjectId,
  UserId,
} from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import type { AuditEventRow, AuditEventsRepository } from "../infra/audit-events.repository.js";
import { AuditLogService, decodeAuditCursor, encodeAuditCursor } from "./audit-log.service.js";

const ORG = "01a270b9-0000-7000-8000-000000000001" as OrganizationId;
const PROJECT = "01a270b9-0000-7000-8000-000000000002" as ProjectId;
const PM = "01a270b9-0000-7000-8000-000000000003" as UserId;
const ctx: CallContext = {
  actor: { kind: "user", userId: PM },
  organizationId: ORG,
  projectId: PROJECT,
  correlationId: "corr-1" as CorrelationId,
};

const row = (n: number): AuditEventRow => ({
  id: `01a270b9-0000-7000-8000-0000000001${String(n).padStart(2, "0")}`,
  occurredAt: new Date(Date.UTC(2026, 11, 13, 10, n)),
  actorType: "user",
  actorUserId: PM,
  actorComponent: null,
  onBehalfOfUserId: null,
  action: "m4.run.approved",
  resourceType: "run",
  resourceId: "01a270b9-0000-7000-8000-000000000999",
  organizationId: ORG,
  projectId: PROJECT,
  details: { secretLookingField: "never shown" },
  detailsSchemaVersion: 1,
  correlationId: `corr-${n}`,
  operationKey: null,
});

function setup(rows: AuditEventRow[], denied = false) {
  const repo = { listPageForProject: vi.fn(() => Promise.resolve(rows)) };
  const permissions = {
    assertCan: vi.fn(() =>
      denied ? Promise.reject(new ForbiddenError("ROLE_INSUFFICIENT")) : Promise.resolve(),
    ),
  };
  const directory = {
    getUserSummaries: vi.fn(() =>
      Promise.resolve(new Map([[PM, { userId: PM, displayName: "Priya", email: "p@x.test" }]])),
    ),
  };
  const service = new AuditLogService(
    { db: { pool: true } } as unknown as DatabaseService,
    repo as unknown as AuditEventsRepository,
    permissions as never,
    directory as never,
  );
  return { service, repo, permissions };
}

describe("AuditLogService", () => {
  it("[AC-M5.8.F02-01] checks audit.view on the project before reading anything", async () => {
    const { service, repo, permissions } = setup([row(1)], true);
    await expect(service.listForProject(ctx, PROJECT, { limit: 25 })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
    expect(permissions.assertCan).toHaveBeenCalledWith(ctx, "audit.view", {
      type: "project",
      id: PROJECT,
      organizationId: ORG,
      projectId: PROJECT,
    });
    expect(repo.listPageForProject).not.toHaveBeenCalled();
  });

  it("[AC-M5.8.F01-03] returns a cursor only when a further row exists", async () => {
    const more = setup([row(3), row(2), row(1)]);
    const first = await more.service.listForProject(ctx, PROJECT, { limit: 2 });
    expect(first.ok && first.value.items.map((i) => i.id)).toEqual([row(3).id, row(2).id]);
    expect(first.ok && decodeAuditCursor(first.value.nextCursor ?? "")).toBe(row(2).id);

    const last = setup([row(1)]);
    const end = await last.service.listForProject(ctx, PROJECT, { limit: 2 });
    expect(end.ok && end.value.nextCursor).toBeNull();
  });

  it("[AC-M5.8.F01-01] shows the actor's name and leaves details out", async () => {
    const { service } = setup([row(1)]);
    const result = await service.listForProject(ctx, PROJECT, { limit: 25 });
    expect(result.ok && result.value.items[0]).toMatchObject({
      actor: { kind: "user", userId: PM, displayName: "Priya" },
      action: "m4.run.approved",
    });
    expect(JSON.stringify(result)).not.toContain("secretLookingField");
  });

  it("[API-15] passes the cursor position to the repository and scopes by organization", async () => {
    const { service, repo } = setup([]);
    await service.listForProject(ctx, PROJECT, {
      limit: 10,
      cursor: encodeAuditCursor(row(5).id),
    });
    expect(repo.listPageForProject).toHaveBeenCalledWith(expect.anything(), ORG, PROJECT, {
      limit: 10,
      afterId: row(5).id,
    });
  });
});

describe("audit cursor", () => {
  it("round-trips an event id and rejects anything else", () => {
    expect(decodeAuditCursor(encodeAuditCursor(row(1).id))).toBe(row(1).id);
    for (const bad of ["", "nope", Buffer.from("{}").toString("base64url"), "e30", "bnVsbA"]) {
      expect(decodeAuditCursor(bad)).toBeNull();
    }
    expect(
      decodeAuditCursor(Buffer.from(JSON.stringify({ id: "' or 1=1 --" })).toString("base64url")),
    ).toBeNull();
  });
});
