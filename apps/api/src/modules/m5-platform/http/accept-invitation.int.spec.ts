// Integration tests for accepting an organization invitation: POST /invitations/preview, POST
// /invitations/accept and sign-up in `invite` mode (M5.5.F02, ADR-019 rules 8.1 and 9.4, ADR-027
// rule 2, #187). Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF and session guards,
// throttler, schema pipe, permission service, audit service, pg-boss outbox.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { hashPassword } from "../application/password-hashing.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { invitationTokens } from "../infra/tables/invitation-tokens.table.js";
import { invitations } from "../infra/tables/invitations.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class AcceptTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const DOMAIN = "accept.example.test";
const TEAM = "accept-team";

const tokenOf = (link: string) => new URL(link).searchParams.get("token") ?? "";

interface Issued {
  invitation: { id: string; email: string };
  token: string;
}

describe("accepting an organization invitation", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  let teamId = "";
  let ownerId = "";
  let passwordHash = "";
  let ownerCookie = "";
  let counter = 0;
  const db = () => app.get(DatabaseService).db;
  const freshEmail = () => `invitee${++counter}.${randomUUID().slice(0, 6)}@${DOMAIN}`;

  const post = (path: string, body: unknown, cookie?: string): Promise<Response> =>
    fetch(`${base}/${path}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...(cookie ? { cookie } : {}),
      },
      body: JSON.stringify(body),
    });
  const preview = (token: string) => post("invitations/preview", { token });
  const accept = (token: string, cookie?: string) => post("invitations/accept", { token }, cookie);
  const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;

  const signIn = async (email: string): Promise<string> => {
    const response = await post("auth/sign-in", { email, password: PASSWORD });
    expect(response.status).toBe(200);
    return response.headers.get("set-cookie")?.split(";")[0] ?? "";
  };
  const createUser = async (email: string, verified = true): Promise<string> => {
    const [row] = await db()
      .insert(users)
      .values({
        fullName: "Invited Person",
        email,
        passwordHash,
        termsAcceptedAt: new Date(),
        emailVerifiedAt: verified ? new Date() : null,
      })
      .returning({ id: users.id });
    return row?.id ?? "";
  };
  const issue = async (email = freshEmail(), role = "member"): Promise<Issued> => {
    const response = await post(`orgs/${TEAM}/invitations`, { email, role }, ownerCookie);
    expect(response.status).toBe(201);
    const issued = (await response.json()) as { invitation: Issued["invitation"]; link: string };
    return { invitation: issued.invitation, token: tokenOf(issued.link) };
  };
  const membershipsOf = (userId: string) =>
    db()
      .select()
      .from(organizationMembers)
      .where(
        and(eq(organizationMembers.organizationId, teamId), eq(organizationMembers.userId, userId)),
      );
  const rowOf = async (id: string) => {
    const [row] = await db().select().from(invitations).where(eq(invitations.id, id));
    return row;
  };
  const acceptedAuditsOf = (id: string) =>
    db()
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.resourceId, id), eq(auditEvents.action, "m5.invitation.accepted")));

  /** A fresh app per test: the routes are throttled per IP in memory (ADR-019 r5.5). */
  const start = async (): Promise<void> => {
    app = await NestFactory.create(AcceptTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.get(QueueService).start();
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
  };

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    process.env.CHAINOPS_SIGNUP_MODE = "invite";
    passwordHash = await hashPassword(PASSWORD);
    await start();
    ownerId = await createUser(`owner@${DOMAIN}`);
    const [team] = await db()
      .insert(organizations)
      .values({ name: "Accept Team", slug: TEAM, teamSize: "2-10", createdByUserId: ownerId })
      .returning({ id: organizations.id });
    teamId = team?.id ?? "";
    await db()
      .insert(organizationMembers)
      .values({ organizationId: teamId, userId: ownerId, role: "owner" });
    await app.close();
  }, 120_000);

  beforeEach(async () => {
    await start();
    ownerCookie = await signIn(`owner@${DOMAIN}`);
  });

  afterEach(async () => {
    await app?.close();
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_COOKIE_SECURE;
    delete process.env.CHAINOPS_SIGNUP_MODE;
    await database?.stop();
  });

  it("[#187] preview without a session shows the inviter and the organization only", async () => {
    const { token } = await issue();
    const response = await preview(token);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      inviterName: "Invited Person",
      organizationName: "Accept Team",
    });
  });

  it("[#187] accept: membership with the invited role, one audit event, links voided", async () => {
    const email = freshEmail();
    const userId = await createUser(email);
    const { invitation, token } = await issue(email, "admin");
    const response = await accept(token, await signIn(email));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      organizationSlug: TEAM,
      organizationName: "Accept Team",
      role: "admin",
    });

    const [member] = await membershipsOf(userId);
    expect(member).toMatchObject({ role: "admin", addedByUserId: ownerId });
    expect(await rowOf(invitation.id)).toMatchObject({
      status: "accepted",
      acceptedByUserId: userId,
    });
    const tokens = await db()
      .select()
      .from(invitationTokens)
      .where(eq(invitationTokens.invitationId, invitation.id));
    expect(tokens.every((row) => row.voidedAt !== null)).toBe(true);
    const audits = await acceptedAuditsOf(invitation.id);
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({ organizationId: teamId, actorUserId: userId });
    expect(audits[0]?.details).toEqual({
      invitationId: invitation.id,
      scope: "organization",
      role: "admin",
    });
    expect(JSON.stringify(audits)).not.toContain(token);
  });

  it("[#187] accepting twice gives one membership and says the link was used", async () => {
    const email = freshEmail();
    const userId = await createUser(email);
    const { invitation, token } = await issue(email);
    const cookie = await signIn(email);
    expect((await accept(token, cookie)).status).toBe(200);
    const again = await accept(token, cookie);
    expect(again.status).toBe(409);
    expect(await codeOf(again)).toBe("M5_INVITATION_ALREADY_ACCEPTED");
    expect(await membershipsOf(userId)).toHaveLength(1);
    expect(await acceptedAuditsOf(invitation.id)).toHaveLength(1);
    expect(await codeOf(await preview(token))).toBe("M5_INVITATION_ALREADY_ACCEPTED");
  });

  it("[#187] two accepts at the same moment give one membership", async () => {
    const email = freshEmail();
    const userId = await createUser(email);
    const { invitation, token } = await issue(email);
    const cookie = await signIn(email);
    const statuses = (await Promise.all([accept(token, cookie), accept(token, cookie)])).map(
      (response) => response.status,
    );
    expect(statuses.sort()).toEqual([200, 409]);
    expect(await membershipsOf(userId)).toHaveLength(1);
    expect(await acceptedAuditsOf(invitation.id)).toHaveLength(1);
  });

  it("[#187] another signed-in e-mail is refused and nothing changes", async () => {
    const other = freshEmail();
    const otherId = await createUser(other);
    const { invitation, token } = await issue();
    const response = await accept(token, await signIn(other));
    expect(response.status).toBe(403);
    expect(await codeOf(response)).toBe("M5_INVITATION_EMAIL_MISMATCH");
    expect(await membershipsOf(otherId)).toHaveLength(0);
    expect((await rowOf(invitation.id))?.status).toBe("pending");
  });

  it("[#187] accept without a session is 401", async () => {
    const { token } = await issue();
    expect((await accept(token)).status).toBe(401);
  });

  it("[#187] an expired link is refused by preview and accept", async () => {
    const email = freshEmail();
    const userId = await createUser(email);
    const { invitation, token } = await issue(email);
    await db()
      .update(invitations)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(invitations.id, invitation.id));
    expect(await codeOf(await preview(token))).toBe("M5_INVITATION_EXPIRED");
    const response = await accept(token, await signIn(email));
    expect(response.status).toBe(409);
    expect(await codeOf(response)).toBe("M5_INVITATION_EXPIRED");
    expect(await membershipsOf(userId)).toHaveLength(0);
  });

  it("[#187] a revoked link, and the old link after a resend, are refused", async () => {
    const email = freshEmail();
    const userId = await createUser(email);
    const cookie = await signIn(email);
    const revoked = await issue(email);
    const gone = await fetch(`${base}/orgs/${TEAM}/invitations/${revoked.invitation.id}`, {
      method: "DELETE",
      headers: { "sec-fetch-site": "same-origin", cookie: ownerCookie },
    });
    expect(gone.status).toBe(204);
    expect(await codeOf(await preview(revoked.token))).toBe("M5_INVITATION_REVOKED");
    expect(await codeOf(await accept(revoked.token, cookie))).toBe("M5_INVITATION_REVOKED");

    const first = await issue(email);
    const resent = await post(
      `orgs/${TEAM}/invitations/${first.invitation.id}/resend`,
      {},
      ownerCookie,
    );
    expect(resent.status).toBe(200);
    expect(await codeOf(await accept(first.token, cookie))).toBe("M5_INVITATION_REVOKED");
    expect(await membershipsOf(userId)).toHaveLength(0);
    const next = tokenOf(((await resent.json()) as { link: string }).link);
    expect((await accept(next, cookie)).status).toBe(200);
  });

  it("[#187] an unknown token is not found", async () => {
    const response = await preview("not-a-real-token");
    expect(response.status).toBe(404);
    expect(await codeOf(response)).toBe("M5_INVITATION_NOT_FOUND");
  });

  it("[#187] an existing member keeps their role and gets no second membership", async () => {
    const email = freshEmail();
    const userId = await createUser(email);
    const { token } = await issue(email, "admin");
    await db()
      .insert(organizationMembers)
      .values({ organizationId: teamId, userId, role: "member" });
    const response = await accept(token, await signIn(email));
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ role: "member" });
    expect(await membershipsOf(userId)).toHaveLength(1);
  });

  describe("sign-up in invite mode (ADR-019 rule 8.1)", () => {
    const signUp = (email: string, invitationToken?: string) =>
      post("auth/sign-up", {
        fullName: "New Person",
        email,
        password: PASSWORD,
        termsAccepted: true,
        ...(invitationToken === undefined ? {} : { invitationToken }),
      });
    const exists = async (email: string) =>
      (await db().select().from(users).where(eq(users.email, email))).length > 0;

    it("[#187] sign up with the invitation, sign in and accept", async () => {
      const email = freshEmail();
      const { token } = await issue(email);
      expect((await signUp(email.toUpperCase(), token)).status).toBe(201);
      const response = await accept(token, await signIn(email));
      expect(response.status).toBe(200);
    });

    it("[#187] refuses without a usable invitation", async () => {
      const email = freshEmail();
      for (const token of [undefined, "not-a-real-token"]) {
        const response = await signUp(email, token);
        expect(response.status).toBe(403);
        expect(await codeOf(response)).toBe("M5_SIGNUP_INVITE_REQUIRED");
      }
      expect(await exists(email)).toBe(false);
    });

    it("[#187] refuses another e-mail than the invited one", async () => {
      const { token } = await issue();
      const email = freshEmail();
      const response = await signUp(email, token);
      expect(response.status).toBe(403);
      expect(await codeOf(response)).toBe("M5_INVITATION_EMAIL_MISMATCH");
      expect(await exists(email)).toBe(false);
    });
  });
});
