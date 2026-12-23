// Integration tests for the project self-approval switch (ticket #414, FR-M5-089, ADR-020 r3.1).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF and session guards, schema pipe, real
// M5 permission and audit services. A private database: audit rows are append-only, so nothing
// is cleaned up.
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m1, m4 } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import {
  PipelineDashboardStandIn,
  ProjectSetupServiceStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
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

@Module({
  providers: [
    { provide: m1.PROJECT_SETUP_SERVICE, useValue: new ProjectSetupServiceStandIn() },
    { provide: m4.POLICY_SERVICE, useValue: new PolicyServiceStandIn() },
    // The dynamic M5 HTTP module also serves the dashboard (#294), which needs M1's section.
    { provide: m1.PIPELINE_DASHBOARD, useValue: new PipelineDashboardStandIn() },
  ],
  exports: [m1.PROJECT_SETUP_SERVICE, m4.POLICY_SERVICE, m1.PIPELINE_DASHBOARD],
})
class StandInsModule {}

@Module({
  imports: [
    PlatformModule.forRuntime("api"),
    PlatformAccessHttpModule.withDependencies([StandInsModule]),
  ],
})
class GovernanceTestModule {}

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const PEOPLE = ["pm", "developer", "owner", "outsider", "bystander"] as const;
type Who = (typeof PEOPLE)[number];

describe("project self-approval (#414)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let base: string;
  let projectId = "";
  let archivedProjectId = "";
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;

  const db = () => app.get(DatabaseService).db;
  const setSelfApproval = (who: Who, id: string, payload: unknown): Promise<Response> =>
    fetch(`${base}/projects/${id}/governance/set-self-approval`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "same-origin",
        cookie: cookie[who],
      },
      body: JSON.stringify(payload),
    });
  const read = (who: Who, id: string): Promise<Response> =>
    fetch(`${base}/projects/${id}/governance`, { headers: { cookie: cookie[who] } });
  const stored = async (id: string) =>
    (await db().select().from(projects).where(eq(projects.id, id)))[0]?.allowSelfApproval;
  const changes = (id: string) =>
    db()
      .select({ details: auditEvents.details, actorUserId: auditEvents.actorUserId })
      .from(auditEvents)
      .where(
        and(
          eq(auditEvents.projectId, id),
          eq(auditEvents.action, "m5.project.self_approval_changed"),
        ),
      )
      .orderBy(auditEvents.occurredAt);
  const codeOf = async (response: Response) => ((await response.json()) as { code: string }).code;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    app = await NestFactory.create(GovernanceTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");

    const passwordHash = await hashPassword(PASSWORD);
    await app.get(DatabaseService).withTransaction(async (tx) => {
      for (const name of PEOPLE) {
        const [row] = await tx
          .insert(users)
          .values({
            fullName: name,
            email: `${name}@governance.example.test`,
            passwordHash,
            termsAcceptedAt: new Date(),
            emailVerifiedAt: new Date(),
          })
          .returning({ id: users.id });
        userId[name] = row?.id ?? "";
      }
      const orgs = await tx
        .insert(organizations)
        .values([
          { name: "Team", slug: "team", teamSize: "2-10", createdByUserId: userId.owner },
          { name: "Other", slug: "other", teamSize: "2-10", createdByUserId: userId.outsider },
        ])
        .returning({ id: organizations.id, slug: organizations.slug });
      const team = orgs.find((o) => o.slug === "team")?.id ?? "";
      const other = orgs.find((o) => o.slug === "other")?.id ?? "";
      await tx.insert(organizationMembers).values([
        { organizationId: team, userId: userId.owner, role: "owner" },
        { organizationId: team, userId: userId.pm, role: "member" },
        { organizationId: team, userId: userId.developer, role: "member" },
        // In the organization but with no role in the project.
        { organizationId: team, userId: userId.bystander, role: "member" },
        { organizationId: other, userId: userId.outsider, role: "owner" },
      ]);
      const created = await tx
        .insert(projects)
        .values([
          { organizationId: team, name: "Vault", framework: "hardhat", createdByUserId: userId.pm },
          {
            organizationId: team,
            name: "Old",
            framework: "hardhat",
            createdByUserId: userId.pm,
            archivedAt: new Date(),
            archivedByUserId: userId.owner,
          },
        ])
        .returning({ id: projects.id, name: projects.name });
      projectId = created.find((p) => p.name === "Vault")?.id ?? "";
      archivedProjectId = created.find((p) => p.name === "Old")?.id ?? "";
      for (const id of [projectId, archivedProjectId]) {
        await tx.insert(projectMembers).values([
          { projectId: id, userId: userId.pm, role: "pm" },
          { projectId: id, userId: userId.developer, role: "developer" },
        ]);
      }
    });

    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    for (const name of PEOPLE) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: `${name}@governance.example.test`, password: PASSWORD }),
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

  it("[AC-M5.4.G01-01] starts off, and any project viewer can read it", async () => {
    for (const who of ["pm", "developer", "owner"] as const) {
      const response = await read(who, projectId);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ allowSelfApproval: false });
    }
  });

  it("[AC-M5.4.G01-02] the PM turns it on; it stays on and one audit event holds from and to", async () => {
    const response = await setSelfApproval("pm", projectId, { allow: true });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ allowSelfApproval: true });
    expect(await stored(projectId)).toBe(true);
    expect(await (await read("developer", projectId)).json()).toEqual({ allowSelfApproval: true });
    expect(await changes(projectId)).toEqual([
      { details: { from: false, to: true }, actorUserId: userId.pm },
    ]);
  });

  it("[AC-M5.4.G01-03] setting the value it already has writes no second audit event", async () => {
    expect((await setSelfApproval("pm", projectId, { allow: true })).status).toBe(200);
    expect(await changes(projectId)).toHaveLength(1);
  });

  it("[AC-M5.4.G01-04] the PM turns it off again, audited as true to false", async () => {
    expect((await setSelfApproval("pm", projectId, { allow: false })).status).toBe(200);
    expect(await stored(projectId)).toBe(false);
    expect((await changes(projectId)).map((c) => c.details)).toEqual([
      { from: false, to: true },
      { from: true, to: false },
    ]);
  });

  it("[AC-M5.4.G01-05] an org Owner who is not the PM is refused and nothing changes", async () => {
    const response = await setSelfApproval("owner", projectId, { allow: true });
    expect(response.status).toBe(403);
    expect(await codeOf(response)).toBe("M5_FORBIDDEN");
    expect(await stored(projectId)).toBe(false);
    expect(await changes(projectId)).toHaveLength(2);
  });

  it("[AC-M5.4.G01-06] a Developer is refused and nothing changes", async () => {
    const response = await setSelfApproval("developer", projectId, { allow: true });
    expect(response.status).toBe(403);
    expect(await stored(projectId)).toBe(false);
    expect(await changes(projectId)).toHaveLength(2);
  });

  it("[AC-M5.4.G01-07] a person outside the organization gets 404 on read and write (ID swap)", async () => {
    expect((await read("outsider", projectId)).status).toBe(404);
    expect((await setSelfApproval("outsider", projectId, { allow: true })).status).toBe(404);
    expect(await stored(projectId)).toBe(false);
  });

  it("[AC-M5.4.G01-11] an org Member with no role in the project cannot read the setting", async () => {
    const response = await read("bystander", projectId);
    expect([403, 404]).toContain(response.status);
    expect([403, 404]).toContain(
      (await setSelfApproval("bystander", projectId, { allow: true })).status,
    );
    expect(await stored(projectId)).toBe(false);
  });

  it("[AC-M5.4.G01-08] an archived project refuses the change", async () => {
    const response = await setSelfApproval("pm", archivedProjectId, { allow: true });
    expect(response.status).toBe(409);
    expect(await stored(archivedProjectId)).toBe(false);
    expect(await changes(archivedProjectId)).toEqual([]);
  });

  it("[AC-M5.4.G01-09] refuses a body that is not exactly { allow: boolean }", async () => {
    for (const payload of [{}, { allow: "yes" }, { allow: true, extra: 1 }]) {
      expect((await setSelfApproval("pm", projectId, payload)).status).toBe(400);
    }
    expect(await stored(projectId)).toBe(false);
  });

  it("[AC-M5.4.G01-10] a cross-site POST is refused", async () => {
    const response = await fetch(`${base}/projects/${projectId}/governance/set-self-approval`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "sec-fetch-site": "cross-site",
        cookie: cookie.pm,
      },
      body: JSON.stringify({ allow: true }),
    });
    expect(response.status).toBe(403);
    expect(await stored(projectId)).toBe(false);
  });
});
