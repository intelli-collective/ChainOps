// Integration tests for the project member routes of the Team page (#168, C-030, ADR-027 rule 4):
// real PostgreSQL (TST-04), the real CSRF and session guards, permission and audit services. A
// private database: audit rows are append-only, so nothing is cleaned up. Tests run in order.
import type { INestApplication } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { MembersTestModule, seedMembersAndRule } from "../../../../test/support/m5/members-http.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { QueueService } from "../../../platform/queue/queue.service.js";
import { hashPassword } from "../application/password-hashing.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { users } from "../infra/tables/users.table.js";

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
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
  solePm: boolean;
}
interface Team {
  project: { id: string; name: string; lifecycle: string };
  items: Member[];
}

describe("project team: list, change role, remove", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  const cookie = {} as Record<Who, string>;
  const db = () => app.get(DatabaseService).db;

  const call = (method: "GET" | "POST" | "DELETE", path: string, who: Who, body?: unknown) =>
    fetch(`${base}/${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        cookie: cookie[who],
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  const team = async (who: Who): Promise<Team> => {
    const response = await call("GET", `projects/${projectId}/members`, who);
    expect(response.status).toBe(200);
    return (await response.json()) as Team;
  };
  const setRole = (who: Who, target: string, role: string) =>
    call("POST", `projects/${projectId}/members/${target}/set-role`, who, { role });
  const remove = (who: Who, target: string) =>
    call("DELETE", `projects/${projectId}/members/${target}`, who);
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

  it("[AC-M5.5.F03-27] lists the members with roles, the PM first, and marks the sole PM", async () => {
    const result = await team("developer");
    expect(result.project).toMatchObject({
      id: projectId,
      name: "ChainVault",
      lifecycle: "active",
    });
    expect(result.items[0]).toMatchObject({ userId: id("pm"), role: "pm", solePm: true });
    expect(result.items.map((item) => item.userId).sort()).toEqual(
      [id("pm"), id("developer"), id("approverDeveloper")].sort(),
    );
    expect(result.items.find((item) => item.self)?.userId).toBe(id("developer"));
    expect(JSON.stringify(result)).not.toMatch(/password|argon2/i);
  });

  it("[AC-M5.5.F03-28] an Owner or Admin reads it; an org Member without a role gets 404", async () => {
    expect((await team("owner")).items).toHaveLength(3);
    expect((await team("admin")).items.some((item) => item.self)).toBe(false);
    expect((await call("GET", `projects/${projectId}/members`, "member")).status).toBe(404);
    expect((await call("GET", "projects/not-a-uuid/members", "pm")).status).toBe(400);
  });

  it("[AC-M5.5.F03-29] a Developer can't change or remove anyone", async () => {
    const changed = await setRole("developer", id("approverDeveloper"), "pm");
    expect(changed.status).toBe(403);
    expect((await problem(changed)).code).toBe("M5_FORBIDDEN");
    expect((await remove("developer", id("approverDeveloper"))).status).toBe(403);
    expect((await team("pm")).items.find((i) => i.userId === id("approverDeveloper"))?.role).toBe(
      "developer",
    );
  });

  it("[AC-M5.5.F03-30] the PM changes a role and the list shows it, with one audit event", async () => {
    expect((await setRole("pm", id("developer"), "pm")).status).toBe(204);
    const after = await team("pm");
    expect(after.items.find((item) => item.userId === id("developer"))?.role).toBe("pm");
    expect(after.items.find((item) => item.userId === id("pm"))?.solePm).toBe(false);
    // The same role again: nothing changes and no second event.
    expect((await setRole("pm", id("developer"), "pm")).status).toBe(204);
    const events = (await auditsOf(id("developer"))).filter(
      (row) => row.action === "m5.member.role_changed",
    );
    expect(events).toHaveLength(1);
    expect((await setRole("pm", id("developer"), "developer")).status).toBe(204);
  });

  it("[AC-M5.5.F03-31] refuses to demote or remove the only PM, and a bad role", async () => {
    const demote = await setRole("admin", id("pm"), "developer");
    expect(demote.status).toBe(409);
    expect((await problem(demote)).code).toBe("M5_SOLE_PM");
    expect((await remove("admin", id("pm"))).status).toBe(409);
    expect((await setRole("pm", id("developer"), "owner")).status).toBe(400);
    expect((await setRole("pm", "not-a-uuid", "pm")).status).toBe(400);
    expect((await setRole("pm", id("member"), "pm")).status).toBe(404);
  });

  it("[AC-M5.5.F03-32] the PM removes a member, who then gets 404 on the project", async () => {
    expect((await remove("pm", id("approverDeveloper"))).status).toBe(204);
    expect((await team("pm")).items.map((item) => item.userId)).not.toContain(
      id("approverDeveloper"),
    );
    expect((await call("GET", `projects/${projectId}/members`, "approverDeveloper")).status).toBe(
      404,
    );
    // Removing someone who is already gone succeeds (C-030).
    expect((await remove("pm", id("approverDeveloper"))).status).toBe(204);
  });

  it("[AC-M5.5.F03-34] an archived project can be read but not changed", async () => {
    await db().update(projects).set({ archivedAt: new Date() }).where(eq(projects.id, projectId));
    expect((await team("pm")).project.lifecycle).toBe("archived");
    const changed = await setRole("pm", id("developer"), "pm");
    expect(changed.status).toBe(409);
    expect((await problem(changed)).code).toBe("M5_PROJECT_ARCHIVED");
    const removed = await remove("pm", id("developer"));
    expect(removed.status).toBe(409);
    expect((await problem(removed)).code).toBe("M5_PROJECT_ARCHIVED");
  });

  it("[AC-M5.5.F03-35] a person in another organization gets 404 on all three routes", async () => {
    const email = "outsider@project-team.example.test";
    await app.get(DatabaseService).withTransaction(async (tx) => {
      const [row] = await tx
        .insert(users)
        .values({
          fullName: "Outsider",
          email,
          passwordHash: await hashPassword(PASSWORD),
          termsAcceptedAt: new Date(),
          emailVerifiedAt: new Date(),
        })
        .returning({ id: users.id });
      const [org] = await tx
        .insert(organizations)
        .values({
          name: "Other",
          slug: "other-team",
          teamSize: "2-10",
          createdByUserId: row?.id ?? "",
        })
        .returning({ id: organizations.id });
      await tx
        .insert(organizationMembers)
        .values({ organizationId: org?.id ?? "", userId: row?.id ?? "", role: "owner" });
    });
    const response = await fetch(`${base}/auth/sign-in`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({ email, password: PASSWORD }),
    });
    expect(response.status).toBe(200);
    cookie.owner = response.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect((await call("GET", `projects/${projectId}/members`, "owner")).status).toBe(404);
    expect((await setRole("owner", id("developer"), "pm")).status).toBe(404);
    expect((await remove("owner", id("developer"))).status).toBe(404);
  });
});
