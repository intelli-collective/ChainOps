// Integration tests for GET /projects/{projectId}/audit (M5.8.F01, M5.8.F02, #147).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF guard, session guard, schema pipe,
// call context, permission service (`audit.view`, Permission-Catalogue #9), problem filter.
// The audit table is append-only (ADR-021), so seeded rows and the organizations they point at can
// never be deleted. The file therefore starts its own database and drops it afterwards: leaving
// them in the shared one breaks suites that count live organizations.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashPassword } from "../application/password-hashing.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class AuditTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const run = randomUUID();
const tag = run.slice(0, 8);
const emailDomain = `audit-${run}.example.test`;
const PEOPLE = ["owner", "pm", "otherPm", "developer", "stranger"] as const;
type Who = (typeof PEOPLE)[number];

interface Item {
  id: string;
  occurredAt: string;
  actor:
    | { kind: "user"; userId: string; displayName: string | null }
    | { kind: "system"; component: string; onBehalfOf: { userId: string } | null };
  action: string;
  resource: { type: string; id: string };
  details?: unknown;
}
interface PageBody {
  items: Item[];
  nextCursor: string | null;
}

describe("project audit log: GET /projects/{projectId}/audit", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  let orgId: string;
  let projectId: string;
  let otherProjectId: string;
  let archivedProjectId: string;
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;
  const deploymentId = randomUUID();
  const runId = randomUUID();

  const get = (path: string, who?: Who): Promise<Response> =>
    fetch(`${base}/${path}`, {
      headers: { "sec-fetch-site": "same-origin", ...(who ? { cookie: cookie[who] } : {}) },
    });
  const page = async (who: Who, query = "", project = projectId): Promise<PageBody> => {
    const response = await get(`projects/${project}/audit${query}`, who);
    expect(response.status).toBe(200);
    return (await response.json()) as PageBody;
  };

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    app = await NestFactory.create(AuditTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    const db = app.get(DatabaseService).db;
    const passwordHash = await hashPassword(PASSWORD);
    for (const name of PEOPLE) {
      const [row] = await db
        .insert(users)
        .values({
          fullName: `${name} ${tag}`,
          email: `${name.toLowerCase()}@${emailDomain}`,
          passwordHash,
          termsAcceptedAt: new Date(),
          emailVerifiedAt: new Date(),
        })
        .returning({ id: users.id });
      userId[name] = row?.id ?? "";
    }
    const [org] = await db
      .insert(organizations)
      .values({
        name: "Audit",
        slug: `audit-${tag}`,
        teamSize: "2-10",
        createdByUserId: userId.owner,
      })
      .returning({ id: organizations.id });
    orgId = org?.id ?? "";
    // "stranger" is in no organization of ours: its own organization is created below.
    await db.insert(organizationMembers).values([
      { organizationId: orgId, userId: userId.owner, role: "owner" },
      { organizationId: orgId, userId: userId.pm, role: "member" },
      { organizationId: orgId, userId: userId.otherPm, role: "member" },
      { organizationId: orgId, userId: userId.developer, role: "member" },
    ]);
    const [strangerOrg] = await db
      .insert(organizations)
      .values({
        name: "Elsewhere",
        slug: `elsewhere-${tag}`,
        teamSize: "2-10",
        createdByUserId: userId.stranger,
      })
      .returning({ id: organizations.id });
    await db
      .insert(organizationMembers)
      .values({ organizationId: strangerOrg?.id ?? "", userId: userId.stranger, role: "owner" });

    const makeProject = async (name: string, archived = false): Promise<string> => {
      const [row] = await db
        .insert(projects)
        .values({
          organizationId: orgId,
          name,
          framework: "hardhat",
          createdByUserId: userId.owner,
          ...(archived ? { archivedAt: new Date(), archivedByUserId: userId.owner } : {}),
        })
        .returning({ id: projects.id });
      return row?.id ?? "";
    };
    projectId = await makeProject("Vault");
    otherProjectId = await makeProject("Bridge");
    archivedProjectId = await makeProject("Old", true);
    await db.insert(projectMembers).values([
      { projectId, userId: userId.pm, role: "pm" },
      { projectId, userId: userId.developer, role: "developer" },
      { projectId: otherProjectId, userId: userId.otherPm, role: "pm" },
    ]);

    // Oldest first: approval, deployment, then a system event; plus one on another project.
    const at = (minutesAgo: number) => new Date(Date.now() - minutesAgo * 60_000);
    const common = { organizationId: orgId, detailsSchemaVersion: 1, details: {} };
    await db.insert(auditEvents).values([
      {
        ...common,
        projectId,
        occurredAt: at(30),
        actorType: "user",
        actorUserId: userId.pm,
        action: "m4.run.approved",
        resourceType: "run",
        resourceId: runId,
        correlationId: `corr-${tag}-1`,
      },
      {
        ...common,
        projectId,
        occurredAt: at(20),
        actorType: "user",
        actorUserId: userId.pm,
        action: "m2.deployment.requested",
        resourceType: "deployment",
        resourceId: deploymentId,
        correlationId: `corr-${tag}-2`,
      },
      {
        ...common,
        projectId,
        occurredAt: at(10),
        actorType: "system",
        actorComponent: "m2.submit-deployment",
        onBehalfOfUserId: userId.pm,
        action: "m2.deployment.submitted",
        resourceType: "deployment",
        resourceId: deploymentId,
        correlationId: `corr-${tag}-3`,
      },
      {
        ...common,
        projectId: otherProjectId,
        occurredAt: at(5),
        actorType: "user",
        actorUserId: userId.otherPm,
        action: "m4.run.rejected",
        resourceType: "run",
        resourceId: randomUUID(),
        correlationId: `corr-${tag}-other`,
      },
      {
        ...common,
        projectId: archivedProjectId,
        occurredAt: at(40),
        actorType: "user",
        actorUserId: userId.owner,
        action: "m5.project.archived",
        resourceType: "project",
        resourceId: archivedProjectId,
        correlationId: `corr-${tag}-archived`,
      },
    ]);

    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    for (const name of PEOPLE) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: `${name.toLowerCase()}@${emailDomain}`, password: PASSWORD }),
      });
      expect(response.status).toBe(200);
      cookie[name] = response.headers.get("set-cookie")?.split(";")[0] ?? "";
    }
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_COOKIE_SECURE;
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-M5.8.F01-01] lists approval and deployment entries newest first with actor names", async () => {
    const body = await page("pm");
    expect(body.items.map((i) => i.action)).toEqual([
      "m2.deployment.submitted",
      "m2.deployment.requested",
      "m4.run.approved",
    ]);
    expect(body.nextCursor).toBeNull();
    expect(body.items[1]).toMatchObject({
      actor: { kind: "user", userId: userId.pm, displayName: `pm ${tag}` },
      resource: { type: "deployment", id: deploymentId },
    });
    expect(body.items[0]?.actor).toMatchObject({
      kind: "system",
      component: "m2.submit-deployment",
      onBehalfOf: { userId: userId.pm },
    });
    // Details stay out of the list (ADR-021 rule 2).
    expect(body.items.every((i) => !("details" in i))).toBe(true);
  });

  it("[AC-M5.8.F01-02] the organization owner reads it too, and only this project's events", async () => {
    const body = await page("owner");
    expect(body.items).toHaveLength(3);
    expect(body.items.map((i) => i.action)).not.toContain("m4.run.rejected");
  });

  it("[AC-M5.8.F02-01] a developer is refused (403 M5_FORBIDDEN)", async () => {
    const response = await get(`projects/${projectId}/audit`, "developer");
    expect(response.status).toBe(403);
    const body = (await response.json()) as { code: string };
    expect(body.code).toBe("M5_FORBIDDEN");
  });

  it("[AC-M5.8.F02-02] another project's PM has no role here: same 404 as an unknown project", async () => {
    // A member with no role on the project cannot tell it exists (API-06, ADR-020 rule 1.7).
    const response = await get(`projects/${projectId}/audit`, "otherPm");
    expect(response.status).toBe(404);
  });

  it("[API-06] a project of another organization, an unknown ID and a bad ID are all 404", async () => {
    for (const id of [projectId, randomUUID(), "not-a-uuid"]) {
      const response = await get(`projects/${id}/audit`, "stranger");
      expect(response.status).toBe(404);
    }
  });

  it("[AC-M5.8.F01-03] pages with an opaque cursor and never repeats or skips a row", async () => {
    const first = await page("pm", "?limit=2");
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toEqual(expect.any(String));
    const second = await page("pm", `?limit=2&cursor=${first.nextCursor}`);
    expect(second.items.map((i) => i.action)).toEqual(["m4.run.approved"]);
    expect(second.nextCursor).toBeNull();
    const all = [...first.items, ...second.items].map((i) => i.id);
    expect(new Set(all).size).toBe(3);
  });

  it("[API-15] a malformed cursor or an out-of-range limit is a validation error", async () => {
    expect((await get(`projects/${projectId}/audit?cursor=nope`, "pm")).status).toBe(400);
    expect((await get(`projects/${projectId}/audit?limit=0`, "pm")).status).toBe(400);
    expect((await get(`projects/${projectId}/audit?limit=101`, "pm")).status).toBe(400);
  });

  it("[API-06] a cursor naming another project's event finds nothing of ours", async () => {
    const theirs = (await page("otherPm", "", otherProjectId)).items[0];
    const cursor = Buffer.from(JSON.stringify({ id: theirs?.id })).toString("base64url");
    const body = await page("pm", `?cursor=${cursor}`);
    expect(body).toEqual({ items: [], nextCursor: null });
  });

  it("[ADR-024] an archived project is still readable (read-only)", async () => {
    const body = await page("owner", "", archivedProjectId);
    expect(body.items.map((i) => i.action)).toEqual(["m5.project.archived"]);
  });

  it("[ADR-019] no session is a 401", async () => {
    expect((await get(`projects/${projectId}/audit`)).status).toBe(401);
  });
});
