// C-004 contract suite: M5 audit service (ADR-021, ADR-028, TST-11).
// Runs against the stand-in and the real service (#132). The real side writes in one transaction
// that is rolled back after the suite. The database tests below check the table itself:
// rollback, append-only grants and trigger, the closed catalogue.
// The file seeds its own tenant (IDs and e-mails no other file uses): parallel files that insert
// the shared fixture users in open transactions can deadlock on users_pkey (R132-01).
import type {
  CallContext,
  CorrelationId,
  m5,
  OrganizationId,
  ProjectId,
  RunId,
  Tx,
  UserId,
} from "@chainops/contracts";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import {
  openRollbackTx,
  type RollbackFixture,
} from "../../../../test/support/m5/permission-real.js";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { users } from "../infra/tables/users.table.js";
import { AuditStandIn } from "../../../../test/support/stand-ins/m5/index.js";

type AuditService = m5.AuditService;

// Test-only tenant for this file.
const organizationId = "019ae000-0000-7000-8000-0000000a0201" as OrganizationId;
const projectId = "019ae000-0000-7000-8000-0000000a0301" as ProjectId;
const pmUserId = "019ae000-0000-7000-8000-0000000a0101" as UserId;
const developerUserId = "019ae000-0000-7000-8000-0000000a0102" as UserId;
/** The stand-in ignores `tx`; the real side swaps in its open test transaction. */
const placeholderTx = {} as Tx;
let tx: Tx = placeholderTx;
const pmCtx: CallContext = {
  actor: { kind: "user", userId: pmUserId },
  organizationId,
  projectId,
  correlationId: "019ae000-0000-7000-8000-000000000c05" as CorrelationId,
};
const developerCtx: CallContext = {
  ...pmCtx,
  actor: { kind: "user", userId: developerUserId },
  correlationId: "019ae000-0000-7000-8000-000000000c06" as CorrelationId,
};

/** The two users, the organization and the project the audit rows point at. */
async function seedAuditTenant(db: DbTx): Promise<void> {
  await db.insert(users).values(
    [
      { id: pmUserId, fullName: "Audit PM", email: "audit-pm@chainops.example" },
      { id: developerUserId, fullName: "Audit Dev", email: "audit-dev@chainops.example" },
    ].map((u) => ({
      ...u,
      // Placeholder string, not a real password hash (TST-07).
      passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
      termsAcceptedAt: new Date("2026-12-05T10:00:00.000Z"),
    })),
  );
  await db.insert(organizations).values({
    id: organizationId,
    name: "Audit Test Org",
    slug: "audit-test-org",
    teamSize: "2-10",
    createdByUserId: pmUserId,
  });
  await db.insert(projects).values({
    id: projectId,
    organizationId,
    name: "Audit Test Project",
    framework: "hardhat",
    createdByUserId: pmUserId,
  });
}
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

describe("real side", () => {
  let fixture: RollbackFixture | undefined;
  beforeAll(async () => {
    fixture = await openRollbackTx();
    await seedAuditTenant(fixture.tx);
    tx = fixture.tx;
  });
  afterAll(async () => {
    tx = placeholderTx;
    await fixture?.rollback();
  });
  auditContract("real", () => realAudit(fixture?.tx));
});

/** The PostgreSQL error code behind a failed query, run in a savepoint so `tx` stays usable. */
async function pgErrorCode(tx: DbTx, statement: ReturnType<typeof sql>): Promise<string> {
  try {
    await tx.transaction((sp) => sp.execute(statement));
  } catch (error) {
    let cause: unknown = error;
    while (cause instanceof Error && !("code" in cause) && cause.cause !== undefined) {
      cause = cause.cause;
    }
    return String((cause as { code?: unknown }).code);
  }
  throw new Error("expected the statement to fail");
}

class BusinessFailure extends Error {}

describe("platform.audit_events (database)", () => {
  const countFor = async (tx: DbTx, correlationId: string): Promise<number> => {
    const rows = await tx
      .select({ id: auditEvents.id })
      .from(auditEvents)
      .where(sql`${auditEvents.correlationId} = ${correlationId}`);
    return rows.length;
  };

  it("[AC-T-M5-009-01] rollback of the business transaction leaves no audit row", async () => {
    await withRollbackTx(async (tx) => {
      await seedAuditTenant(tx);
      const ctx = { ...pmCtx, correlationId: "corr-rollback" as CorrelationId };
      const business = tx.transaction(async (businessTx) => {
        await realAudit(tx).recordInTx(businessTx as DbTx, ctx, archived);
        throw new BusinessFailure("the change failed after its audit write");
      });
      await expect(business).rejects.toBeInstanceOf(BusinessFailure);
      expect(await countFor(tx, "corr-rollback")).toBe(0);
    });
  });

  it("[AC-T-M5-009-01] a committed business transaction keeps its audit row", async () => {
    await withRollbackTx(async (tx) => {
      await seedAuditTenant(tx);
      const ctx = { ...pmCtx, correlationId: "corr-commit" as CorrelationId };
      await tx.transaction(async (businessTx) => {
        await realAudit(tx).recordInTx(businessTx as DbTx, ctx, archived);
      });
      expect(await countFor(tx, "corr-commit")).toBe(1);
    });
  });

  it("[AC-T-M5-009-02] the app role cannot UPDATE, DELETE or TRUNCATE audit rows", async () => {
    await withRollbackTx(async (tx) => {
      await seedAuditTenant(tx);
      await realAudit(tx).recordInTx(tx, pmCtx, archived);
      // 42501 insufficient_privilege: the grant is missing (ADR-021 rule 1.1).
      expect(
        await pgErrorCode(tx, sql`UPDATE platform.audit_events SET correlation_id = 'changed'`),
      ).toBe("42501");
      expect(await pgErrorCode(tx, sql`DELETE FROM platform.audit_events`)).toBe("42501");
      expect(await pgErrorCode(tx, sql`TRUNCATE platform.audit_events`)).toBe("42501");
      const privileges = await tx.execute<{ privilege: string; granted: boolean }>(sql`
        SELECT p AS privilege, has_table_privilege('platform.audit_events', p) AS granted
        FROM unnest(ARRAY['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE']) AS p`);
      expect(Object.fromEntries(privileges.rows.map((r) => [r.privilege, r.granted]))).toEqual({
        SELECT: true,
        INSERT: true,
        UPDATE: false,
        DELETE: false,
        TRUNCATE: false,
      });
    });
  });

  it("[ADR-021 r1.2] triggers refuse UPDATE, DELETE and TRUNCATE for every role", async () => {
    await withRollbackTx(async (tx) => {
      const triggers = await tx.execute<{ name: string }>(sql`
        SELECT tgname AS name FROM pg_trigger
        WHERE tgrelid = 'platform.audit_events'::regclass AND NOT tgisinternal AND tgenabled = 'O'
        ORDER BY tgname`);
      expect(triggers.rows.map((r) => r.name)).toEqual([
        "audit_events_refuse_truncate",
        "audit_events_refuse_update_delete",
      ]);
    });
  });

  it("[ADR-028 r2.1] a retried write with the same operationKey stores one row", async () => {
    await withRollbackTx(async (tx) => {
      await seedAuditTenant(tx);
      const audit = realAudit(tx);
      const ctx = { ...pmCtx, correlationId: "corr-retry" as CorrelationId };
      const first = await audit.recordInTx(tx, ctx, { ...archived, operationKey: "op-1" });
      const again = await audit.recordInTx(tx, ctx, { ...archived, operationKey: "op-1" });
      expect(again).toBe(first);
      expect(await countFor(tx, "corr-retry")).toBe(1);
    });
  });

  it("[AC-T-M5-009-03] the table refuses an action outside the closed catalogue", async () => {
    await withRollbackTx(async (tx) => {
      await seedAuditTenant(tx);
      // 23514 check_violation: second guard behind the AuditAction type (ADR-028 rule 4).
      const code = await pgErrorCode(
        tx,
        sql`INSERT INTO platform.audit_events (actor_type, actor_user_id, action, resource_type,
              resource_id, organization_id, details, details_schema_version, correlation_id)
            VALUES ('user', ${pmUserId}, 'm5.project.renamed', 'project', ${projectId},
              ${organizationId}, '{}', 1, 'corr-unknown')`,
      );
      expect(code).toBe("23514");
    });
  });

  it("[API-06] listRecentForProject finds nothing through another organization's ctx", async () => {
    await withRollbackTx(async (tx) => {
      await seedAuditTenant(tx);
      const audit = realAudit(tx);
      await audit.recordInTx(tx, pmCtx, archived);
      const otherTenant: CallContext = {
        ...pmCtx,
        organizationId: "019ae000-0000-7000-8000-000000000202" as CallContext["organizationId"],
      };
      expect(await audit.listRecentForProject(otherTenant, projectId, 10)).toEqual([]);
    });
  });
});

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
