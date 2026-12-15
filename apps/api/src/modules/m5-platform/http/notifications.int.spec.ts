// Integration tests for GET /notifications and POST /notifications/{id}/read (M5.7.F02, #146).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF guard, session guard, schema pipe,
// permission service (`account.self`, K2), problem filter.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { eq, inArray, like, sql } from "drizzle-orm";
import { links, type ProjectId } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { testDatabase } from "../../../../test/support/db/test-database.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashPassword } from "../application/password-hashing.js";
import { notifications } from "../infra/tables/notifications.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class NotificationsTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
// Committed rows (the app uses its own pool): a unique suffix per run, removed afterwards.
const run = randomUUID();
const tag = run.slice(0, 8);
const emailDomain = `inbox-${run}.example.test`;
const PEOPLE = ["alice", "bob", "carol", "unverified"] as const;
type Who = (typeof PEOPLE)[number];

interface Item {
  id: string;
  title: string;
  link: string;
  readAt: string | null;
  projectId: string | null;
}
interface ListBody {
  items: Item[];
  nextCursor: string | null;
  unreadCount: number;
}

describe("notification inbox: list and mark read", () => {
  let app: INestApplication;
  let base: string;
  let orgId: string;
  let projectId: string;
  let archivedProjectId: string;
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;
  /** Alice's rows, oldest first: a1 (read), a2, a3. Bob has b1. Carol has c1 (archived project). */
  const id = {} as Record<"a1" | "a2" | "a3" | "b1" | "c1", string>;

  const call = (method: "GET" | "POST", path: string, who?: Who): Promise<Response> =>
    fetch(`${base}/${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        ...(who ? { cookie: cookie[who] } : {}),
      },
    });
  const list = async (who: Who, query = ""): Promise<ListBody> => {
    const response = await call("GET", `notifications${query}`, who);
    expect(response.status).toBe(200);
    return (await response.json()) as ListBody;
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    // K2 applies, so the unverified user is refused (ADR-019 r9.3).
    process.env.CHAINOPS_EMAIL_VERIFICATION = "required";
    const db = testDatabase();
    const passwordHash = await hashPassword(PASSWORD);
    for (const name of PEOPLE) {
      const [row] = await db
        .insert(users)
        .values({
          fullName: name,
          email: `${name}@${emailDomain}`,
          passwordHash,
          termsAcceptedAt: new Date(),
          emailVerifiedAt: name === "unverified" ? null : new Date(),
        })
        .returning({ id: users.id });
      userId[name] = row?.id ?? "";
    }
    const [org] = await db
      .insert(organizations)
      .values({
        name: "Inbox",
        slug: `inbox-${tag}`,
        teamSize: "2-10",
        createdByUserId: userId.alice,
      })
      .returning({ id: organizations.id });
    orgId = org?.id ?? "";
    await db.insert(organizationMembers).values([
      { organizationId: orgId, userId: userId.alice, role: "owner" },
      { organizationId: orgId, userId: userId.bob, role: "member" },
      { organizationId: orgId, userId: userId.carol, role: "member" },
    ]);
    const [project] = await db
      .insert(projects)
      .values({
        organizationId: orgId,
        name: "Vault",
        framework: "hardhat",
        createdByUserId: userId.alice,
      })
      .returning({ id: projects.id });
    projectId = project?.id ?? "";
    const [archived] = await db
      .insert(projects)
      .values({
        organizationId: orgId,
        name: "Old",
        framework: "hardhat",
        createdByUserId: userId.alice,
        archivedAt: new Date(),
        archivedByUserId: userId.alice,
      })
      .returning({ id: projects.id });
    archivedProjectId = archived?.id ?? "";

    const row = (
      recipient: Who,
      title: string,
      minutesAgo: number,
      read: boolean,
      onProject = projectId,
    ) => ({
      recipientUserId: userId[recipient],
      organizationId: orgId,
      projectId: onProject,
      type: "run.failed" as const,
      resourceType: "run" as const,
      resourceId: randomUUID(),
      title,
      body: `${title} body`,
      link: links.run(`inbox-${tag}`, onProject as ProjectId, minutesAgo),
      sourceEventId: randomUUID(),
      createdAt: new Date(Date.now() - minutesAgo * 60_000),
      readAt: read ? new Date() : null,
    });
    const made = await db
      .insert(notifications)
      .values([
        row("alice", "a1", 30, true),
        row("alice", "a2", 20, false),
        row("alice", "a3", 10, false),
        row("bob", "b1", 5, false),
        row("carol", "c1", 5, false, archivedProjectId),
      ])
      .returning({ id: notifications.id, title: notifications.title });
    for (const m of made) id[m.title as keyof typeof id] = m.id;

    app = await NestFactory.create(NotificationsTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    for (const name of PEOPLE) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: `${name}@${emailDomain}`, password: PASSWORD }),
      });
      expect(response.status).toBe(200);
      cookie[name] = response.headers.get("set-cookie")?.split(";")[0] ?? "";
    }
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.CHAINOPS_COOKIE_SECURE;
    delete process.env.CHAINOPS_EMAIL_VERIFICATION;
    const db = testDatabase();
    const ours = db
      .select({ id: users.id })
      .from(users)
      .where(like(users.email, `%@${emailDomain}`));
    await db.delete(notifications).where(inArray(notifications.recipientUserId, ours));
    if (orgId) {
      await db.delete(projects).where(eq(projects.organizationId, orgId));
      await db.delete(organizationMembers).where(eq(organizationMembers.organizationId, orgId));
      await db.delete(organizations).where(eq(organizations.id, orgId));
    }
    await db.delete(sessions).where(inArray(sessions.userId, ours));
    await db.delete(users).where(like(users.email, `%@${emailDomain}`));
  });

  describe("GET /notifications", () => {
    it("[AC-M5.7.F02] lists only the caller's own rows, newest first, with the unread count", async () => {
      const body = await list("alice");
      expect(body.items.map((i) => i.title)).toEqual(["a3", "a2", "a1"]);
      expect(body.unreadCount).toBe(2);
      expect(body.nextCursor).toBeNull();
      expect(body.items[0]).toMatchObject({
        id: id.a3,
        projectId,
        readAt: null,
        link: expect.stringMatching(/^\/orgs\//) as unknown,
      });
      expect((await list("bob")).items.map((i) => i.title)).toEqual(["b1"]);
    });

    it("[API-15] limit trims the items but not the unread count", async () => {
      const body = await list("alice", "?limit=1");
      expect(body.items.map((i) => i.title)).toEqual(["a3"]);
      expect(body.unreadCount).toBe(2);
    });

    it("[API-15] a limit outside 1–100 or an unknown parameter is 400", async () => {
      for (const query of ["?limit=0", "?limit=101", "?limit=x", "?recipient=bob"]) {
        const response = await call("GET", `notifications${query}`, "alice");
        expect(response.status).toBe(400);
      }
    });

    it("[R1] without a session it is 401", async () => {
      expect((await call("GET", "notifications")).status).toBe(401);
    });

    it("[K2] an unverified account is refused while verification is required", async () => {
      const response = await call("GET", "notifications", "unverified");
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ code: "M5_EMAIL_NOT_VERIFIED" });
    });
  });

  describe("POST /notifications/{id}/read", () => {
    it("[AC-T-M5-018-02] opening a notification marks it read and lowers the count", async () => {
      const response = await call("POST", `notifications/${id.a2}/read`, "alice");
      expect(response.status).toBe(204);
      const body = await list("alice");
      expect(body.unreadCount).toBe(1);
      expect(body.items.find((i) => i.id === id.a2)?.readAt).not.toBeNull();
    });

    it("[AC-T-M5-018-02] marking it again keeps the first read time", async () => {
      const before = (await list("alice")).items.find((i) => i.id === id.a1)?.readAt;
      expect(before).not.toBeNull();
      expect((await call("POST", `notifications/${id.a1}/read`, "alice")).status).toBe(204);
      const after = (await list("alice")).items.find((i) => i.id === id.a1)?.readAt;
      expect(after).toBe(before);
    });

    it("[TST-09] a notification on an archived project can still be listed and marked read", async () => {
      // account.self does not mutate the project, so archiving does not lock the inbox.
      const before = await list("carol");
      expect(before.items).toMatchObject([
        { id: id.c1, projectId: archivedProjectId, readAt: null },
      ]);
      expect(before.unreadCount).toBe(1);
      expect((await call("POST", `notifications/${id.c1}/read`, "carol")).status).toBe(204);
      expect((await list("carol")).unreadCount).toBe(0);
    });

    it("[API-06] another user's notification is 404 and stays unread", async () => {
      const response = await call("POST", `notifications/${id.b1}/read`, "alice");
      expect(response.status).toBe(404);
      expect(await response.json()).toMatchObject({ code: "PLATFORM_NOT_FOUND" });
      expect((await list("bob")).unreadCount).toBe(1);
    });

    it("[API-06] an unknown or malformed id is 404", async () => {
      for (const unknown of [randomUUID(), "not-a-uuid"]) {
        const response = await call("POST", `notifications/${unknown}/read`, "alice");
        expect(response.status).toBe(404);
      }
    });

    it("[R1] without a session it is 401; an unverified account is 403", async () => {
      expect((await call("POST", `notifications/${id.a3}/read`)).status).toBe(401);
      const response = await call("POST", `notifications/${id.a3}/read`, "unverified");
      expect(response.status).toBe(403);
    });

    it("[AC-172] unreadOnly=true returns only unread rows and cursor pages without overlap", async () => {
      const db = testDatabase();
      const rowIds = [randomUUID(), randomUUID(), randomUUID()];
      try {
        await db.execute(sql`
          INSERT INTO platform.notifications (
            id, recipient_user_id, organization_id, project_id, type,
            resource_type, resource_id, title, body, link, source_event_id, created_at, read_at
          ) VALUES
            (${rowIds[0]}::uuid, ${userId.carol}::uuid, ${orgId}::uuid, ${projectId}::uuid, 'run.approved', 'run', ${randomUUID()}::uuid, 'Seeded read', 'Body', '/orgs/inbox/projects/p/runs/1', ${randomUUID()}::uuid, now() + interval '1 day', now()),
            (${rowIds[1]}::uuid, ${userId.carol}::uuid, ${orgId}::uuid, ${projectId}::uuid, 'run.approved', 'run', ${randomUUID()}::uuid, 'Seeded unread 1', 'Body', '/orgs/inbox/projects/p/runs/2', ${randomUUID()}::uuid, now() + interval '2 day', NULL),
            (${rowIds[2]}::uuid, ${userId.carol}::uuid, ${orgId}::uuid, ${projectId}::uuid, 'run.approved', 'run', ${randomUUID()}::uuid, 'Seeded unread 2', 'Body', '/orgs/inbox/projects/p/runs/3', ${randomUUID()}::uuid, now() + interval '3 day', NULL)
        `);

        const page1Res = await call("GET", "notifications?limit=2", "carol");
        expect(page1Res.status).toBe(200);
        const page1 = (await page1Res.json()) as ListBody;
        expect(page1.items.map((i) => i.id)).toEqual([rowIds[2], rowIds[1]]);
        expect(page1.nextCursor).not.toBeNull();

        const page2Res = await call(
          "GET",
          `notifications?limit=2&cursor=${encodeURIComponent(page1.nextCursor!)}`,
          "carol",
        );
        expect(page2Res.status).toBe(200);
        const page2 = (await page2Res.json()) as ListBody;
        expect(page2.items.map((i) => i.id)).toEqual([rowIds[0], id.c1]);
        expect(page2.nextCursor).toBeNull();

        const unreadRes = await call("GET", "notifications?unreadOnly=true", "carol");
        expect(unreadRes.status).toBe(200);
        const unread = (await unreadRes.json()) as ListBody;
        expect(unread.items.every((i) => i.readAt === null)).toBe(true);
        expect(unread.items.some((i) => i.id === rowIds[0])).toBe(false);
        expect(unread.items.some((i) => i.id === rowIds[1])).toBe(true);
        expect(unread.items.some((i) => i.id === rowIds[2])).toBe(true);
      } finally {
        await db.delete(notifications).where(inArray(notifications.id, rowIds));
      }
    });

    it("[AC-172] GET notifications with a bad cursor returns 400", async () => {
      const badCursor = await call("GET", "notifications?cursor=not-valid-base64", "alice");
      expect(badCursor.status).toBe(400);
    });

    it("[AC-172] GET notifications rejects non-canonical cursor timestamps with 400", async () => {
      const sampleId = "019ae000-0000-7000-8000-000000000099";
      for (const t of ["1", "tomorrow", "2026-12-15", "2026-13-45T00:00:00.000000Z"]) {
        const cursor = Buffer.from(JSON.stringify({ t, id: sampleId })).toString("base64url");
        const res = await call(
          "GET",
          `notifications?cursor=${encodeURIComponent(cursor)}`,
          "alice",
        );
        expect(res.status, `cursor t=${t}`).toBe(400);
      }
    });

    it("[AC-172] POST notifications/read-all clears only the caller's unread rows", async () => {
      expect((await list("bob")).unreadCount).toBe(1);
      const res = await call("POST", "notifications/read-all", "alice");
      expect(res.status).toBe(204);
      expect((await list("alice")).unreadCount).toBe(0);
      // Another user's inbox does not change.
      expect((await list("bob")).unreadCount).toBe(1);
    });

    it("[AC-172] POST notifications/read-all with zero unread rows returns 204 and changes nothing", async () => {
      await call("POST", "notifications/read-all", "alice");
      const before = await list("alice");
      expect(before.unreadCount).toBe(0);
      const res = await call("POST", "notifications/read-all", "alice");
      expect(res.status).toBe(204);
      const after = await list("alice");
      expect(after.unreadCount).toBe(0);
      expect(after.items).toEqual(before.items);
    });

    it("[AC-172] cursor paging does not skip rows with identical microsecond created_at", async () => {
      const db = testDatabase();
      const ids = [
        "019ae000-0000-7000-8000-000000000001",
        "019ae000-0000-7000-8000-000000000002",
        "019ae000-0000-7000-8000-000000000003",
      ];
      const sameTs = sql`'2026-12-01T10:00:00.123456Z'::timestamptz`;
      try {
        await db.execute(sql`
          INSERT INTO platform.notifications (
            id, recipient_user_id, organization_id, project_id, type,
            resource_type, resource_id, title, body, link, source_event_id, created_at
          ) VALUES
            (${ids[0]}::uuid, ${userId.carol}::uuid, ${orgId}::uuid, ${projectId}::uuid, 'run.approved', 'run', ${randomUUID()}::uuid, 'Same ts 1', 'Body 1', '/orgs/inbox/projects/p/runs/1', ${randomUUID()}::uuid, ${sameTs}),
            (${ids[1]}::uuid, ${userId.carol}::uuid, ${orgId}::uuid, ${projectId}::uuid, 'run.approved', 'run', ${randomUUID()}::uuid, 'Same ts 2', 'Body 2', '/orgs/inbox/projects/p/runs/2', ${randomUUID()}::uuid, ${sameTs}),
            (${ids[2]}::uuid, ${userId.carol}::uuid, ${orgId}::uuid, ${projectId}::uuid, 'run.approved', 'run', ${randomUUID()}::uuid, 'Same ts 3', 'Body 3', '/orgs/inbox/projects/p/runs/3', ${randomUUID()}::uuid, ${sameTs})
        `);

        const seen: string[] = [];
        let cursor: string | null = null;
        for (let i = 0; i < 5; i += 1) {
          const query = cursor
            ? `notifications?limit=1&cursor=${encodeURIComponent(cursor)}`
            : "notifications?limit=1";
          const page = await list("carol", query.replace("notifications", ""));
          for (const item of page.items) seen.push(item.id);
          cursor = page.nextCursor;
          if (!cursor) break;
        }
        for (const rowId of ids) {
          expect(seen.filter((s) => s === rowId)).toHaveLength(1);
        }
      } finally {
        await db.delete(notifications).where(inArray(notifications.id, ids));
      }
    });
  });
});
