// Integration tests for GET /projects/{projectId}/dashboard (C-034, ADR-027 rule 6, #294 / P-50).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF and session guards, call context,
// permission service (`project.view`, Permission-Catalogue #10), the real audit read, problem
// filter. M1's dashboard provider is scripted; M2, M3 and M4 have no provider yet, which is part
// of what is tested. A private database: audit rows are append-only, so nothing is cleaned up.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m1, m4, type ProjectId } from "@chainops/contracts";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { ProjectSetupServiceStandIn } from "../../../../test/support/stand-ins/m1/index.js";
import { PolicyServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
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

/** What the scripted M1 provider does on the next request; reset after each test. */
let pipelineFails = false;
const SECRET_FAILURE = "pipeline store down at 10.0.0.7";
const pipelineSummary: m1.PipelineDashboardSummary = { latestRuns: [], source: null };

@Module({
  providers: [
    { provide: m1.PROJECT_SETUP_SERVICE, useValue: new ProjectSetupServiceStandIn() },
    { provide: m4.POLICY_SERVICE, useValue: new PolicyServiceStandIn() },
    {
      provide: m1.PIPELINE_DASHBOARD,
      useValue: {
        getDashboardSummary: (): Promise<m1.PipelineDashboardSummary> =>
          pipelineFails
            ? Promise.reject(new Error(SECRET_FAILURE))
            : Promise.resolve(pipelineSummary),
      } satisfies m1.PipelineDashboardProvider,
    },
  ],
  exports: [m1.PROJECT_SETUP_SERVICE, m4.POLICY_SERVICE, m1.PIPELINE_DASHBOARD],
})
class DashboardStandInsModule {}

@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    PlatformAccessHttpModule.withDependencies([DashboardStandInsModule]),
  ],
})
class DashboardTestModule {}

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const run = randomUUID();
const tag = run.slice(0, 8);
const emailDomain = `dashboard-${run}.example.test`;
const PEOPLE = ["owner", "pm", "developer", "orgMember", "stranger"] as const;
type Who = (typeof PEOPLE)[number];

interface Section {
  status: "ok" | "unavailable";
  code?: string;
  correlationId?: string;
  data?: unknown;
}
interface DashboardBody {
  projectId: string;
  generatedAt: string;
  pipeline: Section;
  governance: Section;
  deployments: Section;
  monitoring: Section;
  recentActivity: Section & { data?: Array<{ action: string; details?: unknown }> };
}

describe("project dashboard: GET /projects/{projectId}/dashboard", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  let projectId: string;
  let archivedProjectId: string;
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;

  const get = (path: string, who?: Who): Promise<Response> =>
    fetch(`${base}/${path}`, {
      headers: { "sec-fetch-site": "same-origin", ...(who ? { cookie: cookie[who] } : {}) },
    });
  const dashboard = async (who: Who, project = projectId): Promise<DashboardBody> => {
    const response = await get(`projects/${project}/dashboard`, who);
    expect(response.status).toBe(200);
    return (await response.json()) as DashboardBody;
  };

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    app = await NestFactory.create(DashboardTestModule, { logger: false });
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
    const makeOrg = async (name: string, createdBy: string): Promise<string> => {
      const [row] = await db
        .insert(organizations)
        .values({
          name,
          slug: `${name.toLowerCase()}-${tag}`,
          teamSize: "2-10",
          createdByUserId: createdBy,
        })
        .returning({ id: organizations.id });
      return row?.id ?? "";
    };
    const orgId = await makeOrg("Dashboard", userId.owner);
    const strangerOrgId = await makeOrg("Elsewhere", userId.stranger);
    await db.insert(organizationMembers).values([
      { organizationId: orgId, userId: userId.owner, role: "owner" },
      { organizationId: orgId, userId: userId.pm, role: "member" },
      { organizationId: orgId, userId: userId.developer, role: "member" },
      { organizationId: orgId, userId: userId.orgMember, role: "member" },
      { organizationId: strangerOrgId, userId: userId.stranger, role: "owner" },
    ]);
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
    archivedProjectId = await makeProject("Old", true);
    await db.insert(projectMembers).values([
      { projectId, userId: userId.pm, role: "pm" },
      { projectId, userId: userId.developer, role: "developer" },
      { projectId: archivedProjectId, userId: userId.pm, role: "pm" },
    ]);
    await db.insert(auditEvents).values({
      organizationId: orgId,
      projectId,
      detailsSchemaVersion: 1,
      details: { note: "must never reach the dashboard" },
      occurredAt: new Date(),
      actorType: "user",
      actorUserId: userId.pm,
      action: "m4.run.approved",
      resourceType: "run",
      resourceId: randomUUID(),
      correlationId: `corr-${tag}-1`,
    });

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

  afterEach(() => {
    pipelineFails = false;
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_COOKIE_SECURE;
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-P-50] a PM sees the pipeline summary and the latest activity", async () => {
    const body = await dashboard("pm");
    expect(body.projectId).toBe(projectId);
    expect(body.pipeline).toEqual({ status: "ok", data: pipelineSummary });
    expect(body.recentActivity.status).toBe("ok");
    expect(body.recentActivity.data?.map((item) => item.action)).toEqual(["m4.run.approved"]);
  });

  it("[AC-P-50] activity items never carry details", async () => {
    const body = await dashboard("pm");
    expect(JSON.stringify(body)).not.toContain("must never reach the dashboard");
    expect(body.recentActivity.data?.[0]).not.toHaveProperty("details");
  });

  it("[AC-#294] sections whose module has no provider yet are unavailable, the page still opens", async () => {
    const body = await dashboard("pm");
    for (const section of [body.governance, body.deployments, body.monitoring]) {
      expect(section).toMatchObject({ status: "unavailable", code: "PLATFORM_UNAVAILABLE" });
      expect(section.correlationId).toBeTruthy();
    }
  });

  it("[AC-#294] one failing summary shows a partial error, not a blank page", async () => {
    pipelineFails = true;
    const body = await dashboard("pm");
    expect(body.pipeline).toMatchObject({ status: "unavailable", code: "PLATFORM_INTERNAL_ERROR" });
    expect(body.recentActivity.status).toBe("ok");
    expect(JSON.stringify(body)).not.toContain(SECRET_FAILURE);
  });

  it("[AC-P-50] a developer opens the dashboard; only the activity section is unavailable", async () => {
    const body = await dashboard("developer");
    expect(body.pipeline.status).toBe("ok");
    expect(body.recentActivity.status).toBe("unavailable");
    expect(body.recentActivity.data).toBeUndefined();
  });

  it("[AC-P-50] the organization owner can open it", async () => {
    const body = await dashboard("owner");
    expect(body.pipeline.status).toBe("ok");
    expect(body.recentActivity.status).toBe("ok");
  });

  it("[AC-P-50] an archived project is still readable", async () => {
    const body = await dashboard("pm", archivedProjectId);
    expect(body.projectId).toBe(archivedProjectId);
    expect(body.pipeline.status).toBe("ok");
  });

  it("[AC-P-50] an organization member who is not on the project gets 404", async () => {
    const response = await get(`projects/${projectId}/dashboard`, "orgMember");
    expect(response.status).toBe(404);
  });

  it("[AC-P-50] a person from another organization gets the same 404 as an unknown project", async () => {
    const stranger = await get(`projects/${projectId}/dashboard`, "stranger");
    const unknown = await get(`projects/${randomUUID()}/dashboard`, "stranger");
    expect(stranger.status).toBe(404);
    expect(unknown.status).toBe(404);
  });

  it("[AC-P-50] a malformed project ID is the same 404, not a 400 that reveals the format", async () => {
    const response = await get("projects/not-a-uuid/dashboard", "pm");
    expect(response.status).toBe(404);
  });

  it("[AC-P-50] a request without a session gets 401", async () => {
    const response = await get(`projects/${projectId as ProjectId}/dashboard`);
    expect(response.status).toBe(401);
  });
});
