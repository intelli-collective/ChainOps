// Integration tests for invitations: POST/GET /orgs/{slug}/invitations, POST .../{id}/resend and
// DELETE .../{id} (M5.5.F02, ADR-027 rule 2, ADR-019 rule 9.4, #167). Real PostgreSQL (TST-04) and
// the real Nest pipeline: CSRF and session guards, schema pipe, permission service, audit service,
// pg-boss outbox. A private database: audit rows are append-only, so nothing is cleaned up.
import { createHash, randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { and, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { hashPassword } from "../application/password-hashing.js";
import { InvitationEmailTokenStore } from "../infra/invitation-email-token.store.js";
import { InvitationsRepository } from "../infra/invitations.repository.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { invitationTokens } from "../infra/tables/invitation-tokens.table.js";
import { invitations } from "../infra/tables/invitations.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class InvitationsTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const DOMAIN = "invitations.example.test";
const TEAM = "invite-team";
const OTHER = "invite-other";
const ROLES = ["owner", "admin", "member", "dev", "outsider"] as const;
type Who = (typeof ROLES)[number];

interface Issued {
  invitation: { id: string; email: string; role: string; status: string; expiresAt: string };
  link: string;
}

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest("hex");
const tokenOf = (link: string) => new URL(link).searchParams.get("token") ?? "";

describe("organization invitations: create, list, resend, revoke", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  let queue: QueueService;
  let teamId = "";
  let otherId = "";
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;
  const db = () => app.get(DatabaseService).db;
  // One e-mail per test keeps the cases independent in the shared organization.
  let counter = 0;
  const freshEmail = () => `person${++counter}.${randomUUID().slice(0, 6)}@${DOMAIN}`;

  const call = (
    method: "GET" | "POST" | "DELETE",
    path: string,
    who?: Who,
    body?: unknown,
  ): Promise<Response> =>
    fetch(`${base}/${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...(who ? { cookie: cookie[who] } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const invite = (who: Who, email: string, role = "member", slug = TEAM) =>
    call("POST", `orgs/${slug}/invitations`, who, { email, role });
  const issue = async (who: Who, email = freshEmail()): Promise<Issued> => {
    const response = await invite(who, email);
    expect(response.status).toBe(201);
    return (await response.json()) as Issued;
  };
  const listPending = async (who: Who) => {
    const response = await call("GET", `orgs/${TEAM}/invitations`, who);
    expect(response.status).toBe(200);
    return ((await response.json()) as { items: Issued["invitation"][] }).items;
  };
  const rowOf = async (id: string) => {
    const [row] = await db().select().from(invitations).where(eq(invitations.id, id));
    return row;
  };
  const tokensOf = (id: string) =>
    db().select().from(invitationTokens).where(eq(invitationTokens.invitationId, id));
  const auditsOf = (id: string) =>
    db()
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.resourceType, "invitation"), eq(auditEvents.resourceId, id)));
  const emailJobs = async (invitationId: string) => {
    const { rows } = await db().execute(
      sql`select data from pgboss.job where name = ${"m5.send-email"} and data->>'subjectId' = ${invitationId}`,
    );
    return rows.map((row) => row.data as Record<string, unknown>);
  };
  const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    app = await NestFactory.create(InvitationsTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    queue = app.get(QueueService);
    await queue.start();

    const passwordHash = await hashPassword(PASSWORD);
    await app.get(DatabaseService).withTransaction(async (tx) => {
      for (const name of ROLES) {
        const [row] = await tx
          .insert(users)
          .values({
            fullName: name,
            email: `${name}@${DOMAIN}`,
            passwordHash,
            termsAcceptedAt: new Date(),
            emailVerifiedAt: new Date(),
          })
          .returning({ id: users.id });
        userId[name] = row?.id ?? "";
      }
      const made = await tx
        .insert(organizations)
        .values([
          { name: "Team", slug: TEAM, teamSize: "2-10", createdByUserId: userId.owner },
          { name: "Other", slug: OTHER, teamSize: "2-10", createdByUserId: userId.outsider },
        ])
        .returning({ id: organizations.id, slug: organizations.slug });
      teamId = made.find((o) => o.slug === TEAM)?.id ?? "";
      otherId = made.find((o) => o.slug === OTHER)?.id ?? "";
      await tx.insert(organizationMembers).values([
        { organizationId: teamId, userId: userId.owner, role: "owner" },
        { organizationId: teamId, userId: userId.admin, role: "admin" },
        { organizationId: teamId, userId: userId.member, role: "member" },
        { organizationId: teamId, userId: userId.dev, role: "member" },
        { organizationId: otherId, userId: userId.outsider, role: "owner" },
      ]);
    });

    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    for (const name of ROLES) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: `${name}@${DOMAIN}`, password: PASSWORD }),
      });
      expect(response.status).toBe(200);
      cookie[name] = response.headers.get("set-cookie")?.split(";")[0] ?? "";
    }
  }, 120_000);

  afterAll(async () => {
    delete process.env.CHAINOPS_COOKIE_SECURE;
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  describe("create", () => {
    it("[#167] an Owner invites: pending, a copyable link, one audit event and one e-mail job", async () => {
      const email = freshEmail();
      const response = await invite("owner", email, "admin");
      expect(response.status).toBe(201);
      const issued = (await response.json()) as Issued;
      expect(issued.invitation).toMatchObject({ email, role: "admin", status: "pending" });
      expect(issued.link).toMatch(/^http:\/\/localhost:3000\/invitations\/accept\?token=.{20,}$/);

      const row = await rowOf(issued.invitation.id);
      expect(row).toMatchObject({
        organizationId: teamId,
        projectId: null,
        invitedByUserId: userId.owner,
        status: "pending",
      });
      // 7 days (ADR-027 rule 2.2).
      const days = (row!.expiresAt.getTime() - row!.createdAt.getTime()) / 86_400_000;
      expect(days).toBeGreaterThan(6.99);
      expect(days).toBeLessThan(7.01);

      // Only the hash is stored (ADR-021): the raw token is nowhere in the table.
      const tokens = await tokensOf(issued.invitation.id);
      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toMatchObject({ kind: "link", voidedAt: null });
      expect(tokens[0]?.tokenHash).toBe(sha256(tokenOf(issued.link)));
      expect(JSON.stringify(tokens)).not.toContain(tokenOf(issued.link));

      const audits = await auditsOf(issued.invitation.id);
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({
        action: "m5.invitation.sent",
        organizationId: teamId,
        actorUserId: userId.owner,
      });
      expect(audits[0]?.details).toEqual({
        invitationId: issued.invitation.id,
        scope: "organization",
        email,
        role: "admin",
      });

      // The e-mail job carries IDs only, never a token (ADR-019 rule 7.2).
      const jobs = await emailJobs(issued.invitation.id);
      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toMatchObject({
        emailKind: "invitation",
        subjectId: issued.invitation.id,
        orgId: teamId,
        actor: { kind: "system", component: "m5.email" },
      });
      expect(JSON.stringify(jobs[0])).not.toContain(tokenOf(issued.link));
    });

    it("[#167] an Admin can invite too", async () => {
      const response = await invite("admin", freshEmail());
      expect(response.status).toBe(201);
    });

    it("[#167] normalizes the e-mail (trim and lower case)", async () => {
      const email = freshEmail();
      const response = await invite("owner", `  ${email.toUpperCase()}  `);
      expect(response.status).toBe(201);
      expect(((await response.json()) as Issued).invitation.email).toBe(email);
    });

    it.each(["member", "dev"] as const)(
      "[#167] a %s (no org.manage) is refused with 403 M5_FORBIDDEN and nothing is written",
      async (who) => {
        const before = await db().$count(invitations);
        const response = await invite(who, freshEmail());
        expect(response.status).toBe(403);
        expect(await codeOf(response)).toBe("M5_FORBIDDEN");
        expect(await db().$count(invitations)).toBe(before);
      },
    );

    it("[#167] someone outside the organization gets the same 404 as an unknown organization", async () => {
      const foreign = await invite("outsider", freshEmail());
      const unknown = await invite("owner", freshEmail(), "member", "no-such-org");
      expect(foreign.status).toBe(404);
      expect(unknown.status).toBe(404);
      expect(await codeOf(foreign)).toBe(await codeOf(unknown));
    });

    it("[#167] needs a signed-in user", async () => {
      expect((await invite(undefined as unknown as Who, freshEmail())).status).toBe(401);
    });

    it.each([
      ["not an e-mail", { email: "not-an-email", role: "member" }],
      ["the Owner role", { email: "someone@example.test", role: "owner" }],
      ["an unknown field", { email: "someone@example.test", role: "member", extra: true }],
      ["no role", { email: "someone@example.test" }],
    ])("[#167] refuses %s with 400", async (_name, body) => {
      const before = await db().$count(invitations);
      const response = await call("POST", `orgs/${TEAM}/invitations`, "owner", body);
      expect(response.status).toBe(400);
      expect(await db().$count(invitations)).toBe(before);
    });

    it("[#167] refuses someone who is already a member, as a field error on e-mail", async () => {
      const response = await invite("owner", `Admin@${DOMAIN}`);
      expect(response.status).toBe(400);
      const body = (await response.json()) as { errors: { path: string }[] };
      expect(body.errors[0]?.path).toBe("email");
    });

    it("[#167] rolls back the invitation and its audit event when the queue fails (R11)", async () => {
      const email = freshEmail();
      const auditsBefore = await db().$count(auditEvents);
      const failing = vi.spyOn(queue, "sendInTx").mockRejectedValueOnce(new Error("queue down"));
      try {
        const response = await invite("owner", email);
        expect(response.status).toBe(500);
      } finally {
        failing.mockRestore();
      }
      expect(await db().$count(invitations, eq(invitations.email, email))).toBe(0);
      expect(await db().$count(auditEvents)).toBe(auditsBefore);
    });
  });

  describe("re-invite", () => {
    it("[#167] re-inviting the same e-mail replaces the pending one", async () => {
      const email = freshEmail();
      const first = await issue("owner", email);
      // Same address, written differently: still the same person.
      const second = await issue("admin", ` ${email.toUpperCase()} `);
      expect(second.invitation.id).not.toBe(first.invitation.id);

      const oldRow = await rowOf(first.invitation.id);
      expect(oldRow).toMatchObject({ status: "revoked", revokedByUserId: null });
      expect(oldRow?.revokedAt).toBeInstanceOf(Date);
      // The old link stops working; the new one is live.
      expect((await tokensOf(first.invitation.id)).every((t) => t.voidedAt !== null)).toBe(true);
      expect((await tokensOf(second.invitation.id)).every((t) => t.voidedAt === null)).toBe(true);

      const pending = (await listPending("owner")).filter((i) => i.email === email);
      expect(pending.map((i) => i.id)).toEqual([second.invitation.id]);

      expect((await auditsOf(first.invitation.id)).map((a) => [a.action, a.details])).toEqual([
        ["m5.invitation.sent", expect.anything()],
        ["m5.invitation.revoked", { invitationId: first.invitation.id, cause: "replaced" }],
      ]);
      const sent = (await auditsOf(second.invitation.id))[0];
      expect(sent?.details).toMatchObject({ replacedInvitationId: first.invitation.id });
    });

    it("[#167] two re-invites at once leave exactly one pending invitation", async () => {
      const email = freshEmail();
      await issue("owner", email);
      const results = await Promise.all([invite("owner", email), invite("admin", email)]);
      // The loser of the race replaces the winner's invitation: both succeed, one stays pending.
      expect(results.map((r) => r.status)).toEqual([201, 201]);
      const pending = await db()
        .select()
        .from(invitations)
        .where(and(eq(invitations.email, email), eq(invitations.status, "pending")));
      expect(pending).toHaveLength(1);
      expect(await db().$count(invitations, eq(invitations.email, email))).toBe(3);
    });
  });

  describe("list", () => {
    it("[#167] shows pending invitations with their inviter, never a link or a token", async () => {
      const issued = await issue("owner");
      const response = await call("GET", `orgs/${TEAM}/invitations`, "admin");
      expect(response.status).toBe(200);
      const text = await response.text();
      expect(text).not.toContain(tokenOf(issued.link));
      expect(text).not.toContain("link");
      const items = (
        JSON.parse(text) as { items: (Issued["invitation"] & { invitedByName: string })[] }
      ).items;
      expect(items.find((i) => i.id === issued.invitation.id)).toMatchObject({
        status: "pending",
        invitedByName: "owner",
      });
    });

    it("[#167] shows an invitation past its expiry as expired (derived, never stored)", async () => {
      const issued = await issue("owner");
      await db()
        .update(invitations)
        .set({ expiresAt: new Date(Date.now() - 60_000) })
        .where(eq(invitations.id, issued.invitation.id));
      const item = (await listPending("owner")).find((i) => i.id === issued.invitation.id);
      expect(item?.status).toBe("expired");
      expect((await rowOf(issued.invitation.id))?.status).toBe("pending");
    });

    it("[#167] omits revoked invitations", async () => {
      const issued = await issue("owner");
      expect(
        (await call("DELETE", `orgs/${TEAM}/invitations/${issued.invitation.id}`, "owner")).status,
      ).toBe(204);
      expect((await listPending("owner")).some((i) => i.id === issued.invitation.id)).toBe(false);
    });

    it.each(["member", "dev"] as const)("[#167] a %s is refused with 403", async (who) => {
      const response = await call("GET", `orgs/${TEAM}/invitations`, who);
      expect(response.status).toBe(403);
    });

    it("[#167] never lists another organization's invitations", async () => {
      const email = freshEmail();
      const response = await invite("outsider", email, "member", OTHER);
      expect(response.status).toBe(201);
      expect((await listPending("owner")).some((i) => i.email === email)).toBe(false);
    });
  });

  describe("resend", () => {
    it("[#167] gives a new link and a new 7 days; the old link stops working", async () => {
      const issued = await issue("owner");
      await db()
        .update(invitations)
        .set({ expiresAt: new Date(Date.now() - 60_000) })
        .where(eq(invitations.id, issued.invitation.id));

      const response = await call(
        "POST",
        `orgs/${TEAM}/invitations/${issued.invitation.id}/resend`,
        "admin",
      );
      expect(response.status).toBe(200);
      const resent = (await response.json()) as Issued;
      expect(resent.invitation).toMatchObject({ id: issued.invitation.id, status: "pending" });
      expect(tokenOf(resent.link)).not.toBe(tokenOf(issued.link));

      const tokens = await tokensOf(issued.invitation.id);
      const live = tokens.filter((t) => t.voidedAt === null);
      expect(live).toHaveLength(1);
      expect(live[0]?.tokenHash).toBe(sha256(tokenOf(resent.link)));
      expect(
        tokens.find((t) => t.tokenHash === sha256(tokenOf(issued.link)))?.voidedAt,
      ).not.toBeNull();

      const row = await rowOf(issued.invitation.id);
      expect(row!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6.99 * 86_400_000);
      expect((await auditsOf(issued.invitation.id)).map((a) => a.action)).toEqual([
        "m5.invitation.sent",
        "m5.invitation.resent",
      ]);
      expect(await emailJobs(issued.invitation.id)).toHaveLength(2);
    });

    it("[#167] is refused for a revoked invitation with 409 M5_INVITATION_REVOKED", async () => {
      const issued = await issue("owner");
      await call("DELETE", `orgs/${TEAM}/invitations/${issued.invitation.id}`, "owner");
      const response = await call(
        "POST",
        `orgs/${TEAM}/invitations/${issued.invitation.id}/resend`,
        "owner",
      );
      expect(response.status).toBe(409);
      expect(await codeOf(response)).toBe("M5_INVITATION_REVOKED");
    });

    it("[#167] is refused for an accepted invitation with 409 M5_INVITATION_ALREADY_ACCEPTED", async () => {
      const issued = await issue("owner");
      await db()
        .update(invitations)
        .set({ status: "accepted", acceptedAt: new Date(), acceptedByUserId: userId.dev })
        .where(eq(invitations.id, issued.invitation.id));
      const response = await call(
        "POST",
        `orgs/${TEAM}/invitations/${issued.invitation.id}/resend`,
        "owner",
      );
      expect(response.status).toBe(409);
      expect(await codeOf(response)).toBe("M5_INVITATION_ALREADY_ACCEPTED");
    });

    it.each(["member", "dev"] as const)("[#167] a %s is refused with 403", async (who) => {
      const issued = await issue("owner");
      const response = await call(
        "POST",
        `orgs/${TEAM}/invitations/${issued.invitation.id}/resend`,
        who,
      );
      expect(response.status).toBe(403);
    });
  });

  describe("revoke", () => {
    it("[#167] revokes: the link stops working, the invitation leaves the list, one audit event", async () => {
      const issued = await issue("owner");
      const response = await call(
        "DELETE",
        `orgs/${TEAM}/invitations/${issued.invitation.id}`,
        "admin",
      );
      expect(response.status).toBe(204);

      expect(await rowOf(issued.invitation.id)).toMatchObject({
        status: "revoked",
        revokedByUserId: userId.admin,
      });
      expect((await tokensOf(issued.invitation.id)).every((t) => t.voidedAt !== null)).toBe(true);
      expect((await auditsOf(issued.invitation.id)).map((a) => [a.action, a.details])).toEqual([
        ["m5.invitation.sent", expect.anything()],
        ["m5.invitation.revoked", { invitationId: issued.invitation.id, cause: "user" }],
      ]);
    });

    it("[#167] revoking twice is safe and writes no second audit event", async () => {
      const issued = await issue("owner");
      const path = `orgs/${TEAM}/invitations/${issued.invitation.id}`;
      expect((await call("DELETE", path, "owner")).status).toBe(204);
      expect((await call("DELETE", path, "owner")).status).toBe(204);
      expect(await auditsOf(issued.invitation.id)).toHaveLength(2);
    });

    it("[#167] a new invitation to the same e-mail works after a revoke", async () => {
      const email = freshEmail();
      const first = await issue("owner", email);
      await call("DELETE", `orgs/${TEAM}/invitations/${first.invitation.id}`, "owner");
      const again = await issue("owner", email);
      expect(again.invitation.id).not.toBe(first.invitation.id);
    });

    it("[#167] is refused for an accepted invitation with 409", async () => {
      const issued = await issue("owner");
      await db()
        .update(invitations)
        .set({ status: "accepted", acceptedAt: new Date(), acceptedByUserId: userId.dev })
        .where(eq(invitations.id, issued.invitation.id));
      const response = await call(
        "DELETE",
        `orgs/${TEAM}/invitations/${issued.invitation.id}`,
        "owner",
      );
      expect(response.status).toBe(409);
      expect(await codeOf(response)).toBe("M5_INVITATION_ALREADY_ACCEPTED");
    });

    it.each(["member", "dev"] as const)(
      "[#167] a %s is refused with 403 and nothing changes",
      async (who) => {
        const issued = await issue("owner");
        const response = await call(
          "DELETE",
          `orgs/${TEAM}/invitations/${issued.invitation.id}`,
          who,
        );
        expect(response.status).toBe(403);
        expect((await rowOf(issued.invitation.id))?.status).toBe("pending");
      },
    );

    it("[#167] another organization's owner cannot revoke or resend it: 404", async () => {
      const issued = await issue("owner");
      const revoke = await call(
        "DELETE",
        `orgs/${OTHER}/invitations/${issued.invitation.id}`,
        "outsider",
      );
      const resend = await call(
        "POST",
        `orgs/${OTHER}/invitations/${issued.invitation.id}/resend`,
        "outsider",
      );
      expect(revoke.status).toBe(404);
      expect(resend.status).toBe(404);
      expect(await codeOf(revoke)).toBe("M5_INVITATION_NOT_FOUND");
      expect((await rowOf(issued.invitation.id))?.status).toBe("pending");
    });

    it("[#167] a malformed or unknown invitation ID is 404, not a server error", async () => {
      for (const id of ["not-a-uuid", randomUUID()]) {
        const response = await call("DELETE", `orgs/${TEAM}/invitations/${id}`, "owner");
        expect(response.status, id).toBe(404);
        expect(await codeOf(response)).toBe("M5_INVITATION_NOT_FOUND");
      }
    });
  });

  describe("e-mail token store (the m5.send-email job, ADR-019 rule 9.4)", () => {
    const store = () => new InvitationEmailTokenStore(new InvitationsRepository());
    const inTx = <T>(body: Parameters<DatabaseService["withTransaction"]>[0]) =>
      app.get(DatabaseService).withTransaction(body) as Promise<T>;

    it("[#167] names the recipient and the organization for a pending invitation", async () => {
      const issued = await issue("owner");
      const subject = await inTx((tx) => store().prepareInTx(tx, issued.invitation.id, new Date()));
      expect(subject).toMatchObject({
        recipient: { email: issued.invitation.email, scopeName: "Team" },
      });
    });

    it("[#167] sends nothing for a revoked, expired or unknown invitation", async () => {
      const revoked = await issue("owner");
      await call("DELETE", `orgs/${TEAM}/invitations/${revoked.invitation.id}`, "owner");
      const expired = await issue("owner");
      await db()
        .update(invitations)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(invitations.id, expired.invitation.id));
      for (const id of [revoked.invitation.id, expired.invitation.id, randomUUID()]) {
        expect(await inTx((tx) => store().prepareInTx(tx, id, new Date()))).toBeNull();
      }
    });

    it("[#167] a retry voids the earlier e-mail token and leaves the copyable link valid", async () => {
      const issued = await issue("owner");
      const id = issued.invitation.id;
      const expiresAt = new Date(Date.now() + 86_400_000);
      await inTx((tx) => store().issueInTx(tx, id, "a".repeat(64), expiresAt));
      await inTx((tx) => store().issueInTx(tx, id, "b".repeat(64), expiresAt));
      const tokens = await tokensOf(id);
      const live = tokens.filter((t) => t.voidedAt === null).map((t) => [t.kind, t.tokenHash]);
      expect(live).toEqual(
        expect.arrayContaining([
          ["link", sha256(tokenOf(issued.link))],
          ["email", "b".repeat(64)],
        ]),
      );
      expect(live).toHaveLength(2);
      expect(tokens.find((t) => t.tokenHash === "a".repeat(64))?.voidedAt).not.toBeNull();
    });
  });
});
