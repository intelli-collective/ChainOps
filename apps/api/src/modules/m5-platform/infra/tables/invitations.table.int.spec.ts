// Integration tests for platform.invitations and platform.invitation_tokens (Shared-Tables T-06;
// #167). Each test runs in a rolled-back transaction. Needs Docker (Testcontainers).
import { describe, expect, it } from "vitest";
import { fx } from "../../../../../test/support/fixtures/index.js";
import { withRollbackTx } from "../../../../../test/support/db/test-database.js";
import type { Tx } from "../../../../platform/db/database.service.js";
import { invitationTokens } from "./invitation-tokens.table.js";
import { invitations } from "./invitations.table.js";
import { organizations } from "./organizations.table.js";
import { projects } from "./projects.table.js";
import { users } from "./users.table.js";

const org = fx.org.chainOpsTeam;
const project = fx.project.chainVault;
const expiresAt = new Date("2026-12-22T10:00:00.000Z");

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

/** Seeds the users, the organization and the project the invitation rows point at. */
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

const orgInvite = (email = "new.person@example.test") => ({
  organizationId: org.id,
  email,
  role: "member",
  invitedByUserId: fx.user.owner.id,
  expiresAt,
});

describe("platform.invitations", () => {
  it("[T-06] stores a pending organization invitation with database defaults", async () => {
    const stored = await withRollbackTx(async (tx) => {
      await seed(tx);
      const [inserted] = await tx.insert(invitations).values(orgInvite()).returning();
      return inserted;
    });
    expect(stored).toMatchObject({ status: "pending", projectId: null, acceptedAt: null });
    expect(stored?.id).toEqual(expect.any(String));
  });

  it("[#167] refuses a second pending invitation for the same organization and e-mail", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      await tx.insert(invitations).values(orgInvite());
      return pgFailure(tx.insert(invitations).values(orgInvite()));
    });
    expect(failure).toEqual({ code: "23505", constraint: "invitations_pending_org_email_key" });
  });

  it("[#167] allows a new pending invitation once the old one is revoked", async () => {
    const pending = await withRollbackTx(async (tx) => {
      await seed(tx);
      await tx.insert(invitations).values({ ...orgInvite(), status: "revoked" });
      await tx.insert(invitations).values(orgInvite());
      return tx.select().from(invitations);
    });
    expect(pending.map((r) => r.status).sort()).toEqual(["pending", "revoked"]);
  });

  it("[T-06] refuses the owner role on an organization invitation", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      return pgFailure(tx.insert(invitations).values({ ...orgInvite(), role: "owner" }));
    });
    expect(failure).toEqual({ code: "23514", constraint: "invitations_role_scope_check" });
  });

  it("[T-06] ties project roles to a project invitation", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      return pgFailure(
        tx.insert(invitations).values({ ...orgInvite(), projectId: project.id, role: "admin" }),
      );
    });
    expect(failure).toEqual({ code: "23514", constraint: "invitations_role_scope_check" });
  });

  it("[T-06] refuses an e-mail that is not normalized", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      return pgFailure(tx.insert(invitations).values(orgInvite("New.Person@Example.test")));
    });
    expect(failure).toEqual({ code: "23514", constraint: "invitations_email_check" });
  });

  it("[T-06] refuses `expired` as a stored status", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      return pgFailure(tx.insert(invitations).values({ ...orgInvite(), status: "expired" }));
    });
    expect(failure).toEqual({ code: "23514", constraint: "invitations_status_check" });
  });
});

describe("platform.invitation_tokens", () => {
  it("[ADR-019 r9.4] refuses the same token hash twice", async () => {
    const failure = await withRollbackTx(async (tx) => {
      await seed(tx);
      const [invitation] = await tx.insert(invitations).values(orgInvite()).returning();
      const token = {
        invitationId: invitation!.id,
        kind: "link",
        tokenHash: "a".repeat(64),
        expiresAt,
      };
      await tx.insert(invitationTokens).values(token);
      return pgFailure(tx.insert(invitationTokens).values({ ...token, kind: "email" }));
    });
    expect(failure).toEqual({ code: "23505", constraint: "invitation_tokens_token_hash_key" });
  });
});
