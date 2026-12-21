// Integration tests for the organization member routes (C-030, ADR-027 rule 4, #150): real
// PostgreSQL (TST-04), the real CSRF and session guards, permission and audit services, and M3's
// real member hook. A private database: audit rows are append-only, so nothing is cleaned up.
// The tests share one organization and run in order.
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { and, eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  MembersTestModule,
  ruleRecipients,
  seedMembersAndRule,
} from "../../../../test/support/m5/members-http.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { hashPassword } from "../application/password-hashing.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projectRunApprovers } from "../infra/tables/project-run-approvers.table.js";
import { users } from "../infra/tables/users.table.js";

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const TEAM = "chainops-team";
const WHO = ["owner", "admin", "member", "pm", "developer", "approverDeveloper"] as const;
type Who = (typeof WHO)[number];
const id = (who: Who) => fx.user[who].id;
const projectId = fx.project.chainVault.id;

interface Member {
  userId: string;
  name: string;
  email: string;
  role: string;
  joinedAt: string;
  self: boolean;
  projects: { projectId: string; name: string; role: string }[];
}
interface Page {
  items: Member[];
  nextCursor: string | null;
  roleCounts: { owner: number; admin: number; member: number };
}

describe("organization members: list, change role, remove, leave", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  const cookie = {} as Record<Who, string>;
  const db = () => app.get(DatabaseService).db;

  const call = (
    method: "GET" | "POST" | "DELETE",
    path: string,
    who: Who,
    body?: unknown,
  ): Promise<Response> =>
    fetch(`${base}/${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        cookie: cookie[who],
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const list = async (who: Who, query = ""): Promise<Page> => {
    const response = await call("GET", `orgs/${TEAM}/members${query}`, who);
    expect(response.status).toBe(200);
    return (await response.json()) as Page;
  };
  const setRole = (who: Who, target: string, role: string) =>
    call("POST", `orgs/${TEAM}/members/${target}/set-role`, who, { role });
  const remove = (who: Who, target: string) =>
    call("DELETE", `orgs/${TEAM}/members/${target}`, who);
  const leave = (who: Who) => call("POST", `orgs/${TEAM}/leave`, who);
  const problem = async (response: Response) =>
    (await response.json()) as { code: string; detail?: string };
  const auditsOf = (target: string) =>
    db()
      .select()
      .from(auditEvents)
      .where(and(eq(auditEvents.resourceType, "member"), eq(auditEvents.resourceId, target)));

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    app = await NestFactory.create(MembersTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.get(QueueService).start();

    const passwordHash = await hashPassword(PASSWORD);
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await seedMembersAndRule(tx, [id("approverDeveloper"), id("pm")]);
      await tx.update(users).set({ passwordHash, emailVerifiedAt: new Date() });
    });

    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    for (const who of WHO) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: fx.user[who].email, password: PASSWORD }),
      });
      expect(response.status).toBe(200);
      cookie[who] = response.headers.get("set-cookie")?.split(";")[0] ?? "";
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

  it("[AC-M5.5.F03-12] lists members with roles, projects and role counts", async () => {
    const page = await list("admin");
    expect(page.roleCounts).toEqual({ owner: 1, admin: 1, member: 4 });
    expect(page.items).toHaveLength(6);
    const developer = page.items.find((item) => item.userId === id("developer"));
    expect(developer).toMatchObject({
      role: "member",
      self: false,
      projects: [{ projectId, name: "ChainVault", role: "developer", solePm: false }],
    });
    expect(page.items.find((item) => item.userId === id("pm"))?.projects).toEqual([
      { projectId, name: "ChainVault", role: "pm", solePm: true },
    ]);
    expect(page.items.find((item) => item.userId === id("admin"))?.self).toBe(true);
    expect(JSON.stringify(page)).not.toMatch(/password|argon2/i);
  });

  it("[AC-M5.5.F03-13] a Member sees only the projects they are in themselves", async () => {
    const page = await list("member");
    expect(page.items).toHaveLength(6);
    expect(page.items.flatMap((item) => item.projects)).toEqual([]);
  });

  it("[AC-M5.5.F03-14] searches, filters by role and pages with a cursor", async () => {
    expect((await list("owner", "?q=DEV1%40")).items.map((item) => item.userId)).toEqual([
      id("developer"),
    ]);
    // A `%` is a literal character, not a wildcard.
    expect((await list("owner", "?q=%25")).items).toEqual([]);
    expect((await list("owner", "?role=admin")).items.map((item) => item.userId)).toEqual([
      id("admin"),
    ]);

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const page: Page = await list("owner", `?limit=4${cursor ? `&cursor=${cursor}` : ""}`);
      seen.push(...page.items.map((item) => item.userId));
      cursor = page.nextCursor;
    } while (cursor);
    expect(new Set(seen).size).toBe(6);
    expect(seen).toHaveLength(6);

    const bad = await call("GET", `orgs/${TEAM}/members?cursor=nope`, "owner");
    expect(bad.status).toBe(400);
  });

  it("[AC-M5.5.F03-15] a role change takes effect on the person's next request", async () => {
    const invitations = () => call("GET", `orgs/${TEAM}/invitations`, "member");
    expect((await invitations()).status).toBe(403);
    expect((await setRole("admin", id("member"), "admin")).status).toBe(204);
    expect((await invitations()).status).toBe(200);
    // The same role again: nothing changes and no second event.
    expect((await setRole("admin", id("member"), "admin")).status).toBe(204);
    expect((await setRole("admin", id("member"), "member")).status).toBe(204);
    expect((await invitations()).status).toBe(403);
    expect((await auditsOf(id("member"))).map((row) => row.action)).toEqual([
      "m5.member.role_changed",
      "m5.member.role_changed",
    ]);
  });

  it("[AC-M5.5.F03-16] refuses a role change by a Member, of the Owner, or to owner", async () => {
    expect((await setRole("member", id("developer"), "admin")).status).toBe(403);
    const onOwner = await setRole("admin", id("owner"), "member");
    expect(onOwner.status).toBe(403);
    expect((await problem(onOwner)).code).toBe("M5_FORBIDDEN");
    expect((await setRole("admin", id("developer"), "owner")).status).toBe(400);
    expect((await setRole("admin", "not-a-uuid", "admin")).status).toBe(404);
    expect((await remove("admin", id("owner"))).status).toBe(403);
    expect((await remove("member", id("developer"))).status).toBe(403);
  });

  it("[AC-M5.5.F03-17] a removed, signed-in member is refused on their next request", async () => {
    const projects = () => call("GET", `orgs/${TEAM}/projects`, "approverDeveloper");
    expect((await projects()).status).toBe(200);

    expect((await remove("admin", id("approverDeveloper"))).status).toBe(204);

    expect((await projects()).status).toBe(404);
    expect((await call("GET", `orgs/${TEAM}/members`, "approverDeveloper")).status).toBe(404);
    expect(await db().select().from(projectRunApprovers)).toEqual([]);
    expect(await app.get(DatabaseService).withTransaction(ruleRecipients)).toEqual([id("pm")]);
    const memberships = await db()
      .select()
      .from(projectMembers)
      .where(eq(projectMembers.userId, id("approverDeveloper")));
    expect(memberships).toEqual([]);
    // A second click is a no-op success with no second event (C-030).
    expect((await remove("admin", id("approverDeveloper"))).status).toBe(204);
    expect((await auditsOf(id("approverDeveloper"))).map((row) => row.action)).toEqual([
      "m5.member.removed",
    ]);
  });

  it("[AC-M5.5.F03-18] the sole PM can't be removed, and the Owner can't leave", async () => {
    const removed = await remove("admin", id("pm"));
    expect(removed.status).toBe(409);
    expect(await problem(removed)).toMatchObject({ code: "M5_SOLE_PM" });
    expect((await leave("pm")).status).toBe(409);
    const owner = await leave("owner");
    expect(owner.status).toBe(403);
    expect(await problem(owner)).toMatchObject({ code: "M5_FORBIDDEN" });
    expect((await list("owner")).items).toHaveLength(5);
  });

  it("[AC-M5.5.F03-19] two PMs leaving at once never leave the project without one", async () => {
    await db()
      .update(projectMembers)
      .set({ role: "pm" })
      .where(eq(projectMembers.userId, id("developer")));

    const answers = await Promise.all([leave("pm"), leave("developer")]);

    expect(answers.map((response) => response.status).sort()).toEqual([204, 409]);
    const pms = await db()
      .select()
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.role, "pm")));
    expect(pms).toHaveLength(1);
  });

  it("[AC-M5.5.F03-20] leaving ends the person's own access", async () => {
    expect((await leave("member")).status).toBe(204);
    expect((await call("GET", `orgs/${TEAM}/members`, "member")).status).toBe(404);
    expect((await auditsOf(id("member"))).map((row) => row.action)).toContain("m5.member.left");
    const rows = await db()
      .select()
      .from(organizationMembers)
      .where(eq(organizationMembers.userId, id("member")));
    expect(rows).toEqual([]);
  });

  it("[AC-M5.5.F03-25] two Admins removing each other at once: only one removal happens", async () => {
    // Whoever stayed after the two PMs tried to leave becomes the second Admin.
    const [stayed] = await db()
      .select({ userId: projectMembers.userId })
      .from(projectMembers)
      .where(and(eq(projectMembers.projectId, projectId), eq(projectMembers.role, "pm")));
    const other: Who = stayed?.userId === id("pm") ? "pm" : "developer";
    // A third PM, so that removing either of the two is otherwise allowed.
    await db()
      .insert(projectMembers)
      .values({ projectId, userId: id("owner"), role: "pm" });
    expect((await setRole("owner", id(other), "admin")).status).toBe(204);

    const answers = await Promise.all([remove("admin", id(other)), remove(other, id("admin"))]);

    expect(answers.map((response) => response.status).sort()).toEqual([204, 404]);
    const left = await db()
      .select()
      .from(organizationMembers)
      .where(inArray(organizationMembers.userId, [id("admin"), id(other)]));
    expect(left).toHaveLength(1);
  });

  it("[AC-M5.5.F03-26] a role change for someone who is not a member is not found", async () => {
    const stranger = "019ae000-0000-7000-8000-000000000199";
    const response = await setRole("owner", stranger, "admin");
    expect(response.status).toBe(404);
  });
});
