// Integration tests for platform.notifications (Shared-Tables T-11; #133). Each test runs in a
// rolled-back transaction. Needs Docker (Testcontainers).
import type { NotificationEventId } from "@chainops/contracts";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { organizations } from "./organizations.table.js";
import { projects } from "./projects.table.js";
import { notifications } from "./notifications.table.js";
import { users } from "./users.table.js";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const eventId = "019ae000-0000-7000-8000-000000000f01" as NotificationEventId;
const runId = "019ae000-0000-7000-8000-000000000e02";

/** The PostgreSQL error code and constraint name behind a failed Drizzle query. */
async function pgFailure(
  action: Promise<unknown>,
): Promise<{ code?: string; constraint?: string }> {
  try {
    await action;
  } catch (error) {
    let cause: unknown = error;
    while (cause instanceof Error && !("code" in cause) && cause.cause !== undefined) {
      cause = cause.cause;
    }
    const { code, constraint } = cause as { code?: string; constraint?: string };
    return { code, constraint };
  }
  throw new Error("expected the query to fail");
}

/** Seeds the users, the organization and the project the notification rows point at. */
async function seed(tx: Tx): Promise<void> {
  await tx.insert(users).values(
    Object.values(fx.user).map((u) => ({
      id: u.id,
      fullName: u.displayName,
      email: u.email,
      // Placeholder string, not a real password hash (TST-07).
      passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
      termsAcceptedAt: new Date("2026-12-05T10:00:00.000Z"),
    })),
  );
  await tx.insert(organizations).values({
    id: org.id,
    name: org.name,
    slug: "chainops-team",
    teamSize: "2-10",
    createdByUserId: fx.user.owner.id,
  });
  await tx.insert(projects).values({
    id: project.id,
    organizationId: org.id,
    name: project.name,
    framework: "hardhat",
    createdByUserId: fx.user.pm.id,
  });
}

const row = (recipient = fx.user.pm.id) => ({
  recipientUserId: recipient,
  organizationId: org.id,
  projectId: project.id,
  type: "run.approved" as const,
  resourceType: "run" as const,
  resourceId: runId,
  title: "Run #128 approved",
  body: "Developer Two approved run #128.",
  link: "/orgs/chainops-team/projects/p/runs/128",
  sourceEventId: eventId,
});

describe("platform.notifications", () => {
  it("[T-11] stores an unread row with database defaults", async () => {
    const stored = await withRollbackTx(async (tx) => {
      await seed(tx);
      const [inserted] = await tx.insert(notifications).values(row()).returning();
      return inserted;
    });
    expect(stored).toMatchObject({ readAt: null, type: "run.approved", sourceEventId: eventId });
    expect(stored?.id).toEqual(expect.any(String));
    expect(stored?.createdAt).toBeInstanceOf(Date);
  });

  it("[T-11] refuses a second row for the same event and recipient", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      await tx.insert(notifications).values(row());
      return pgFailure(tx.insert(notifications).values(row()));
    });
    expect(failure).toEqual({
      code: "23505",
      constraint: "notifications_source_event_id_recipient_user_id_key",
    });
  });

  it("[T-11] ON CONFLICT DO NOTHING keeps one row per recipient when delivered twice", async () => {
    const count = await withRollbackTx(async (tx) => {
      await seed(tx);
      const rows = [row(fx.user.pm.id), row(fx.user.approverDeveloper.id)];
      await tx.insert(notifications).values(rows).onConflictDoNothing();
      await tx.insert(notifications).values(rows).onConflictDoNothing();
      return (await tx.select().from(notifications).where(eq(notifications.sourceEventId, eventId)))
        .length;
    });
    expect(count).toBe(2);
  });

  it("[T-11] refuses an unknown notification type", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      return pgFailure(
        tx.insert(notifications).values({ ...row(), type: "deployment.approved" as never }),
      );
    });
    expect(failure).toEqual({ code: "23514", constraint: "notifications_type_check" });
  });

  it("[T-11] refuses a recipient who is not a user", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      return pgFailure(
        tx
          .insert(notifications)
          .values(row("019ae000-0000-7000-8000-0000000000ff" as typeof fx.user.pm.id)),
      );
    });
    expect(failure).toEqual({
      code: "23503",
      constraint: "notifications_recipient_user_id_fkey",
    });
  });

  it("[T-11] allows read_at to change, since it is the only mutable field", async () => {
    const readAt = new Date("2026-12-06T12:00:00.000Z");
    const stored = await withRollbackTx(async (tx) => {
      await seed(tx);
      await tx.insert(notifications).values(row());
      const [updated] = await tx
        .update(notifications)
        .set({ readAt })
        .where(eq(notifications.sourceEventId, eventId))
        .returning();
      return updated;
    });
    expect(stored?.readAt).toEqual(readAt);
  });
});
