// Integration tests for POST /orgs/{slug}/projects, the project-creation wizard (C-031, #163).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF and session guards, Idempotency-Key
// interceptor, schema pipe, real M5 permission and audit services. M1's ProjectSetupService and
// M4's PolicyService are the test stand-ins (TST-10) until T-M1-012 / T-M4-005 merge.
// A private database: audit rows are append-only and keep their projects, so nothing is cleaned up.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  m1,
  m4,
  type PolicyVersionId,
  type ProjectId,
  type RepositoryId,
  type Result,
  type Tx,
} from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  defaultDraft,
  m1Ids,
  PipelineDashboardStandIn,
  ProjectSetupServiceStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { PolicyServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail } from "../../../platform/errors/result.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashPassword } from "../application/password-hashing.js";
import { auditEvents } from "../infra/tables/audit-events.table.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

type FailAt = "link" | "config" | "policy" | "firstRun" | undefined;
/** The step the next request fails at; reset after each test. */
let failAt: FailAt;

/** M1 stand-in whose `…InTx` steps fail on demand. */
class ScriptedProjectSetup extends ProjectSetupServiceStandIn {
  override linkRepositoryInTx(
    tx: Tx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly repositoryId: RepositoryId },
  ): Promise<Result<void>> {
    if (failAt === "link")
      return Promise.resolve(fail("notFound", "M1_REPOSITORY_NOT_GRANTED", "No."));
    return super.linkRepositoryInTx(tx, ctx, input);
  }
  override createInitialConfigInTx(
    tx: Tx,
    ctx: CallContext,
    input: Parameters<m1.ProjectSetupService["createInitialConfigInTx"]>[2],
  ): ReturnType<m1.ProjectSetupService["createInitialConfigInTx"]> {
    if (failAt === "config") {
      return Promise.resolve(fail("invalidInput", "M1_PIPELINE_CONFIG_INVALID", "No."));
    }
    return super.createInitialConfigInTx(tx, ctx, input);
  }
  override createFirstRunInTx(
    tx: Tx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId },
  ): ReturnType<m1.ProjectSetupService["createFirstRunInTx"]> {
    if (failAt === "firstRun")
      return Promise.resolve(fail("ineligible", "M1_RUNS_DISABLED", "No."));
    return super.createFirstRunInTx(tx, ctx, input);
  }
}

/** M4 stand-in whose default policy throws on demand (C-015 "throws on failure"). */
class ScriptedPolicies extends PolicyServiceStandIn {
  override createDefaultInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly policyVersionId: PolicyVersionId }> {
    if (failAt === "policy") return Promise.reject(new Error("policy store down"));
    return super.createDefaultInTx(tx, ctx, projectId);
  }
}

const setup = new ScriptedProjectSetup();
const policies = new ScriptedPolicies();

@Module({
  providers: [
    { provide: m1.PROJECT_SETUP_SERVICE, useValue: setup },
    { provide: m4.POLICY_SERVICE, useValue: policies },
    // The dynamic M5 HTTP module also serves the dashboard (#294), which needs M1's section.
    { provide: m1.PIPELINE_DASHBOARD, useValue: new PipelineDashboardStandIn() },
  ],
  exports: [m1.PROJECT_SETUP_SERVICE, m4.POLICY_SERVICE, m1.PIPELINE_DASHBOARD],
})
class WizardStandInsModule {}

@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    PlatformAccessHttpModule.withDependencies([WizardStandInsModule]),
  ],
})
class ProjectsTestModule {}

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const ROLES = ["owner", "admin", "member", "outsider"] as const;
type Who = (typeof ROLES)[number];
const TEAM_ID = fx.org.chainOpsTeam.id;
const TEAM = "team";
const OTHER = "other";

describe("POST /orgs/{slug}/projects (C-031)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;

  const body = (name: string, extra: Record<string, unknown> = {}) => ({
    name,
    description: "Escrow contracts",
    repositoryId: m1Ids.repository,
    pipelineConfig: defaultDraft,
    ...extra,
  });
  const create = (
    who: Who,
    payload: unknown,
    { slug = TEAM, key = randomUUID() }: { slug?: string; key?: string | null } = {},
  ): Promise<Response> =>
    fetch(`${base}/orgs/${slug}/projects`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        cookie: cookie[who],
        ...(key === null ? {} : { "idempotency-key": key }),
      },
      body: JSON.stringify(payload),
    });
  const db = () => app.get(DatabaseService).db;
  const projectsNamed = (name: string) =>
    db()
      .select({ id: projects.id })
      .from(projects)
      .where(and(eq(projects.organizationId, TEAM_ID), eq(projects.name, name)));
  /** Every row a creation writes in M5: projects, project members, audit events. */
  const rowCounts = async () => ({
    projects: await db().$count(projects),
    members: await db().$count(projectMembers),
    audits: await db().$count(auditEvents),
  });
  const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    app = await NestFactory.create(ProjectsTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");

    const passwordHash = await hashPassword(PASSWORD);
    await app.get(DatabaseService).withTransaction(async (tx) => {
      for (const name of ROLES) {
        const [row] = await tx
          .insert(users)
          .values({
            fullName: name,
            email: `${name}@projects.example.test`,
            passwordHash,
            termsAcceptedAt: new Date(),
            emailVerifiedAt: new Date(),
          })
          .returning({ id: users.id });
        userId[name] = row?.id ?? "";
      }
      // The team uses the fixture ID: the M1 stand-in grants its repositories to that organization.
      const [other] = await tx
        .insert(organizations)
        .values([
          {
            id: TEAM_ID,
            name: "Team",
            slug: TEAM,
            teamSize: "2-10",
            createdByUserId: userId.owner,
          },
          { name: "Other", slug: OTHER, teamSize: "2-10", createdByUserId: userId.outsider },
        ])
        .returning({ id: organizations.id, slug: organizations.slug })
        .then((rows) => rows.filter((r) => r.slug === OTHER));
      await tx.insert(organizationMembers).values([
        { organizationId: TEAM_ID, userId: userId.owner, role: "owner" },
        { organizationId: TEAM_ID, userId: userId.admin, role: "admin" },
        { organizationId: TEAM_ID, userId: userId.member, role: "member" },
        { organizationId: other?.id ?? "", userId: userId.outsider, role: "owner" },
      ]);
    });

    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    for (const name of ROLES) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: `${name}@projects.example.test`, password: PASSWORD }),
      });
      expect(response.status).toBe(200);
      cookie[name] = response.headers.get("set-cookie")?.split(";")[0] ?? "";
    }
  });

  afterEach(() => {
    failAt = undefined;
    setup.calls.length = 0;
  });

  afterAll(async () => {
    delete process.env.CHAINOPS_COOKIE_SECURE;
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[T-M5-014-AC2] creates the project with the creator as its only PM, policy v1, first run and audit", async () => {
    const response = await create("admin", body("ChainVault"));
    expect(response.status).toBe(201);
    const created = (await response.json()) as { projectId: ProjectId };
    expect(created).toEqual({
      projectId: created.projectId,
      firstRunId: m1Ids.firstRun,
      firstRunNumber: 1,
    });
    expect(created.projectId).toMatch(/^[0-9a-f-]{36}$/);
    const projectId = created.projectId;
    const [row] = await db().select().from(projects).where(eq(projects.id, projectId));
    expect(row).toMatchObject({
      organizationId: TEAM_ID,
      name: "ChainVault",
      description: "Escrow contracts",
      framework: "hardhat",
      createdByUserId: userId.admin,
    });
    const members = await db()
      .select({ userId: projectMembers.userId, role: projectMembers.role })
      .from(projectMembers)
      .where(eq(projectMembers.projectId, projectId));
    expect(members).toEqual([{ userId: userId.admin, role: "pm" }]);
    expect(setup.calls).toEqual([
      { method: "linkRepositoryInTx", projectId, repositoryId: m1Ids.repository },
      { method: "createInitialConfigInTx", projectId, draft: defaultDraft },
      { method: "createFirstRunInTx", projectId },
    ]);
    expect(policies.currentOf(projectId)?.policyVersion).toBe(1);
    const audits = await db()
      .select()
      .from(auditEvents)
      .where(eq(auditEvents.projectId, projectId));
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      action: "m5.project.created",
      organizationId: TEAM_ID,
      actorUserId: userId.admin,
      details: {
        name: "ChainVault",
        repositoryId: m1Ids.repository,
        repositoryFullName: "chainops-team/chainvault",
        firstRunId: m1Ids.firstRun,
      },
    });
  });

  it.each(["link", "config", "policy", "firstRun"] as const)(
    "[T-M5-014-AC1] a failure at step %s leaves no project, member or audit row",
    async (step) => {
      const before = await rowCounts();
      failAt = step;
      const name = `Rollback ${step}`;
      const response = await create("owner", body(name));
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(await projectsNamed(name)).toEqual([]);
      expect(await rowCounts()).toEqual(before);
      // The same name is free afterwards: nothing of the failed attempt survived.
      failAt = undefined;
      expect((await create("owner", body(name))).status).toBe(201);
    },
  );

  it("[T-M5-014-AC3] a replay with the same Idempotency-Key returns the first answer and creates once", async () => {
    const key = randomUUID();
    const first = await create("owner", body("Replayed"), { key });
    expect(first.status).toBe(201);
    const second = await create("owner", body("Replayed"), { key });
    expect(second.status).toBe(201);
    expect(await second.json()).toEqual(await first.json());
    expect(await projectsNamed("Replayed")).toHaveLength(1);
    expect(setup.calls.filter((c) => c.method === "createFirstRunInTx")).toHaveLength(1);
  });

  it("[T-M5-014-AC3] the same key with a different body is refused", async () => {
    const key = randomUUID();
    expect((await create("owner", body("Key A"), { key })).status).toBe(201);
    const reused = await create("owner", body("Key B"), { key });
    expect(await codeOf(reused)).toBe("PLATFORM_IDEMPOTENCY_KEY_REUSED");
    expect(await projectsNamed("Key B")).toEqual([]);
  });

  it("[T-M5-014-AC3] a request without Idempotency-Key is refused before anything is written", async () => {
    const response = await create("owner", body("No key"), { key: null });
    expect(response.status).toBe(400);
    expect(await codeOf(response)).toBe("PLATFORM_VALIDATION_FAILED");
    expect(await projectsNamed("No key")).toEqual([]);
  });

  it("[T-M5-014] an organization Member is refused (project.create is Owner/Admin)", async () => {
    const response = await create("member", body("By member"));
    expect(response.status).toBe(403);
    expect(await projectsNamed("By member")).toEqual([]);
  });

  it("[T-M5-014] another organization's slug is not found (API-06)", async () => {
    const response = await create("owner", body("Elsewhere"), { slug: OTHER });
    expect(response.status).toBe(404);
    expect(await codeOf(response)).toBe("PLATFORM_NOT_FOUND");
    const unknown = await create("owner", body("Elsewhere"), { slug: "no-such-org" });
    expect(unknown.status).toBe(404);
  });

  it("[T-M5-014] a name already used in the organization answers M5_PROJECT_NAME_TAKEN", async () => {
    expect((await create("owner", body("Taken"))).status).toBe(201);
    const again = await create("admin", body("Taken"));
    expect(again.status).toBe(409);
    expect(await codeOf(again)).toBe("M5_PROJECT_NAME_TAKEN");
  });

  it("[T-M5-014] M1's refusals reach the client: repository without main", async () => {
    const response = await create(
      "owner",
      body("No main", { repositoryId: m1Ids.repositoryWithoutMain }),
    );
    expect(await codeOf(response)).toBe("M1_RELEASE_BRANCH_MISSING");
    expect(await projectsNamed("No main")).toEqual([]);
  });

  it("[T-M5-014] invitations are not accepted yet (members only)", async () => {
    const response = await create(
      "owner",
      body("With invites", { invitations: [{ email: "dev@example.test", role: "developer" }] }),
    );
    expect(response.status).toBe(400);
    expect(await codeOf(response)).toBe("PLATFORM_VALIDATION_FAILED");
  });
});
