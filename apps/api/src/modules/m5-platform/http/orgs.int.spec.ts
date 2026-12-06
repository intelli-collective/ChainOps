// Integration tests for POST /orgs, GET /orgs, GET /orgs/{slug}/projects and
// GET /orgs/{slug}/projects/{id}/permissions (M5.3.F01/F02, IMP-M5-006, #144).
// Real PostgreSQL (TST-04) and the real Nest pipeline: CSRF guard, session guard, schema pipe,
// permission service, problem filter.
import { randomUUID } from "node:crypto";
import { type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { eq, inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { testDatabase } from "../../../../test/support/db/test-database.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import { hashPassword } from "../application/password-hashing.js";
import { PROJECT_AVAILABILITY_ACTIONS } from "../application/orgs.service.js";
import { organizationMembers } from "../infra/tables/organization-members.table.js";
import { organizations } from "../infra/tables/organizations.table.js";
import { projectMembers } from "../infra/tables/project-members.table.js";
import { projects } from "../infra/tables/projects.table.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { users } from "../infra/tables/users.table.js";
import { PlatformAccessHttpModule } from "../platform-access.http.module.js";

@Module({ imports: [PlatformModule.forRuntime("api"), PlatformAccessHttpModule] })
class OrgsTestModule {}

const PUBLIC_URL = "http://localhost:3000";
// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
// Committed rows (the app uses its own pool): a unique suffix per run, removed afterwards.
const run = randomUUID();
const tag = run.slice(0, 8);
const emailDomain = `orgs-${run}.example.test`;
const slugOf = (name: string) => `${name}-${tag}`;
const ROLES = ["owner", "admin", "member", "pm", "dev", "outsider"] as const;
type Who = (typeof ROLES)[number];

interface Availability {
  action: string;
  visibility: "shown" | "disabled" | "hidden";
  reason: { code: string; message: string } | null;
}

describe("organizations: create, list, project list and ActionAvailability", () => {
  let app: INestApplication;
  let base: string;
  const userId = {} as Record<Who, string>;
  const cookie = {} as Record<Who, string>;
  let activeProject: string;
  let archivedProject: string;
  let otherOrgProject: string;
  const teamSlug = slugOf("team");
  const otherSlug = slugOf("other");

  const call = (
    method: "GET" | "POST",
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
  const permissionsOf = async (who: Who, project: string): Promise<Map<string, Availability>> => {
    const response = await call("GET", `orgs/${teamSlug}/projects/${project}/permissions`, who);
    expect(response.status).toBe(200);
    const { items } = (await response.json()) as { items: Availability[] };
    return new Map(items.map((item) => [item.action, item]));
  };
  const createOrg = (who: Who, slug: string, extra: Record<string, unknown> = {}) =>
    call("POST", "orgs", who, { name: "A Team", slug, teamSize: "2-10", ...extra });

  beforeAll(async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_COOKIE_SECURE = "auto";
    const db = testDatabase();
    const passwordHash = await hashPassword(PASSWORD);
    for (const name of ROLES) {
      const [row] = await db
        .insert(users)
        .values({
          fullName: name,
          email: `${name}@${emailDomain}`,
          passwordHash,
          termsAcceptedAt: new Date(),
          emailVerifiedAt: new Date(),
        })
        .returning({ id: users.id });
      userId[name] = row?.id ?? "";
    }
    const orgs = await db
      .insert(organizations)
      .values([
        { name: "Team", slug: teamSlug, teamSize: "2-10", createdByUserId: userId.owner },
        { name: "Other", slug: otherSlug, teamSize: "2-10", createdByUserId: userId.outsider },
      ])
      .returning({ id: organizations.id, slug: organizations.slug });
    const teamId = orgs.find((o) => o.slug === teamSlug)?.id ?? "";
    const otherId = orgs.find((o) => o.slug === otherSlug)?.id ?? "";
    await db.insert(organizationMembers).values([
      { organizationId: teamId, userId: userId.owner, role: "owner" },
      { organizationId: teamId, userId: userId.admin, role: "admin" },
      { organizationId: teamId, userId: userId.member, role: "member" },
      { organizationId: teamId, userId: userId.pm, role: "member" },
      { organizationId: teamId, userId: userId.dev, role: "member" },
      { organizationId: otherId, userId: userId.outsider, role: "owner" },
    ]);
    const made = await db
      .insert(projects)
      .values([
        {
          organizationId: teamId,
          name: "Active",
          framework: "hardhat",
          createdByUserId: userId.pm,
        },
        {
          organizationId: teamId,
          name: "Archived",
          framework: "hardhat",
          createdByUserId: userId.pm,
          archivedAt: new Date(),
          archivedByUserId: userId.pm,
        },
        {
          organizationId: otherId,
          name: "Elsewhere",
          framework: "hardhat",
          createdByUserId: userId.outsider,
        },
      ])
      .returning({ id: projects.id, name: projects.name });
    const idOf = (name: string) => made.find((p) => p.name === name)?.id ?? "";
    activeProject = idOf("Active");
    archivedProject = idOf("Archived");
    otherOrgProject = idOf("Elsewhere");
    await db.insert(projectMembers).values([
      { projectId: activeProject, userId: userId.pm, role: "pm" },
      { projectId: activeProject, userId: userId.dev, role: "developer" },
      { projectId: archivedProject, userId: userId.pm, role: "pm" },
      { projectId: archivedProject, userId: userId.dev, role: "developer" },
      { projectId: otherOrgProject, userId: userId.outsider, role: "pm" },
    ]);

    app = await NestFactory.create(OrgsTestModule, { logger: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
    // One sign-in per user stays under the 10-per-minute auth limit (ADR-019 r5.1).
    for (const name of ROLES) {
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
    const db = testDatabase();
    const ours = db
      .select({ id: users.id })
      .from(users)
      .where(like(users.email, `%@${emailDomain}`));
    const ourOrgs = await db
      .select({ id: organizations.id })
      .from(organizations)
      .where(inArray(organizations.createdByUserId, ours));
    const orgIds = ourOrgs.map((o) => o.id);
    if (orgIds.length > 0) {
      const ourProjects = db
        .select({ id: projects.id })
        .from(projects)
        .where(inArray(projects.organizationId, orgIds));
      await db.delete(projectMembers).where(inArray(projectMembers.projectId, ourProjects));
      await db.delete(projects).where(inArray(projects.organizationId, orgIds));
      await db
        .delete(organizationMembers)
        .where(inArray(organizationMembers.organizationId, orgIds));
      await db.delete(organizations).where(inArray(organizations.id, orgIds));
    }
    await db.delete(sessions).where(inArray(sessions.userId, ours));
    await db.delete(users).where(like(users.email, `%@${emailDomain}`));
  });

  describe("POST /orgs", () => {
    it("[AC-T-M5-013-01] the creator becomes the only Owner", async () => {
      const slug = slugOf("created");
      const response = await createOrg("member", slug, { name: "  Created Co  " });
      expect(response.status).toBe(201);
      expect(await response.json()).toMatchObject({
        name: "Created Co",
        slug,
        teamSize: "2-10",
        role: "owner",
      });
      const [org] = await testDatabase()
        .select()
        .from(organizations)
        .where(eq(organizations.slug, slug));
      const members = await testDatabase()
        .select()
        .from(organizationMembers)
        .where(eq(organizationMembers.organizationId, org?.id ?? ""));
      expect(members).toHaveLength(1);
      expect(members[0]).toMatchObject({
        userId: userId.member,
        role: "owner",
        addedByUserId: null,
      });
      expect(org?.createdByUserId).toBe(userId.member);
    });

    it("[AC-M5.3.F01-02] a user who already has organizations can create another", async () => {
      expect((await createOrg("owner", slugOf("second"))).status).toBe(201);
      expect((await createOrg("owner", slugOf("third"))).status).toBe(201);
    });

    it("[AC-M5.3.F01-03] a duplicate slug is refused on the slug field, whatever its case", async () => {
      for (const slug of [teamSlug, teamSlug.toUpperCase(), `  ${teamSlug} `]) {
        const response = await createOrg("outsider", slug);
        expect(response.status, slug).toBe(400);
        const body = (await response.json()) as { code: string; errors: { path: string }[] };
        expect(body.code).toBe("PLATFORM_VALIDATION_FAILED");
        expect(body.errors.map((e) => e.path)).toEqual(["slug"]);
      }
    });

    it("[AC-M5.3.F01-04] refuses a bad, short, long or reserved slug, a bad team size and unknown keys", async () => {
      const bad: Record<string, unknown>[] = [
        { slug: "ab" },
        { slug: "x".repeat(41) },
        { slug: "Has Space" },
        { slug: "-lead-hyphen" },
        { slug: "settings" },
        { slug: "new" },
        { teamSize: "huge" },
        { name: "   " },
        { extra: true },
      ];
      for (const override of bad) {
        const response = await createOrg("outsider", slugOf("bad"), override);
        expect(response.status, JSON.stringify(override)).toBe(400);
      }
      const count = await testDatabase()
        .select({ id: organizations.id })
        .from(organizations)
        .where(eq(organizations.createdByUserId, userId.outsider));
      expect(count).toHaveLength(1); // only the seeded "Other"
    });

    it("[AC-T-M5-013-01] two creates racing for one slug: one wins, one is refused", async () => {
      const slug = slugOf("race");
      const results = await Promise.all([createOrg("admin", slug), createOrg("dev", slug)]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 400]);
      const [org] = await testDatabase()
        .select()
        .from(organizations)
        .where(eq(organizations.slug, slug));
      const owners = await testDatabase()
        .select()
        .from(organizationMembers)
        .where(eq(organizationMembers.organizationId, org?.id ?? ""));
      expect(owners).toHaveLength(1);
    });

    it("[AC-T-M5-013-01] needs a session", async () => {
      expect(
        (await call("POST", "orgs", undefined, { name: "x", slug: "abc", teamSize: "just-me" }))
          .status,
      ).toBe(401);
    });
  });

  describe("GET /orgs", () => {
    it("[AC-M5.3.F02-01] lists only the caller's organizations, with the caller's role", async () => {
      const mine = (await (await call("GET", "orgs", "admin")).json()) as {
        items: { slug: string; role: string }[];
      };
      expect(
        mine.items.filter((o) => o.slug.endsWith(tag)).map((o) => [o.slug, o.role]),
      ).toContainEqual([teamSlug, "admin"]);
      expect(mine.items.map((o) => o.slug)).not.toContain(otherSlug);
      const theirs = (await (await call("GET", "orgs", "outsider")).json()) as {
        items: { slug: string }[];
      };
      expect(theirs.items.map((o) => o.slug)).toContain(otherSlug);
      expect(theirs.items.map((o) => o.slug)).not.toContain(teamSlug);
    });

    it("[AC-M5.3.F02-01] needs a session", async () => {
      expect((await call("GET", "orgs")).status).toBe(401);
    });
  });

  describe("GET /orgs/{slug}/projects", () => {
    const names = async (who: Who) => {
      const response = await call("GET", `orgs/${teamSlug}/projects`, who);
      expect(response.status).toBe(200);
      const body = (await response.json()) as { projects: { name: string; lifecycle: string }[] };
      return body.projects.map((p) => `${p.name}:${p.lifecycle}`);
    };

    it("[AC-M5.3.F02-02] Owner and Admin see every project; Members only where they hold a role", async () => {
      expect(await names("owner")).toEqual(["Active:active", "Archived:archived"]);
      expect(await names("admin")).toEqual(["Active:active", "Archived:archived"]);
      expect(await names("pm")).toEqual(["Active:active", "Archived:archived"]);
      expect(await names("dev")).toEqual(["Active:active", "Archived:archived"]);
      expect(await names("member")).toEqual([]);
    });

    it("[AC-T-M5-013-02] a non-member gets the same 404 as an unknown organization (no existence leak)", async () => {
      const real = await call("GET", `orgs/${teamSlug}/projects`, "outsider");
      const unknown = await call("GET", `orgs/${slugOf("nobody")}/projects`, "outsider");
      expect(real.status).toBe(404);
      expect(unknown.status).toBe(404);
      const strip = (body: Record<string, unknown>) => ({
        ...body,
        correlationId: undefined,
        instance: undefined,
      });
      expect(strip((await real.json()) as Record<string, unknown>)).toEqual(
        strip((await unknown.json()) as Record<string, unknown>),
      );
    });

    it("[AC-T-M5-013-02] a deleted organization is not found", async () => {
      const slug = slugOf("deleted");
      expect((await createOrg("dev", slug)).status).toBe(201);
      expect((await call("GET", `orgs/${slug}/projects`, "dev")).status).toBe(200);
      await testDatabase()
        .update(organizations)
        .set({ deletedAt: new Date(), deletedByUserId: userId.dev })
        .where(eq(organizations.slug, slug));
      expect((await call("GET", `orgs/${slug}/projects`, "dev")).status).toBe(404);
      const mine = (await (await call("GET", "orgs", "dev")).json()) as {
        items: { slug: string }[];
      };
      expect(mine.items.map((o) => o.slug)).not.toContain(slug);
    });

    it("[AC-M5.3.F02-02] needs a session", async () => {
      expect((await call("GET", `orgs/${teamSlug}/projects`)).status).toBe(401);
    });
  });

  describe("GET /orgs/{slug}/projects/{id}/permissions", () => {
    it("[AC-T-M5-013-02] a project ID from another organization, an unknown ID and a non-UUID are all 404", async () => {
      for (const id of [otherOrgProject, randomUUID(), "not-a-uuid"]) {
        const response = await call("GET", `orgs/${teamSlug}/projects/${id}/permissions`, "owner");
        expect(response.status, id).toBe(404);
      }
    });

    it("[AC-T-M5-013-02] a non-member of the organization and a Member without a project role are 404", async () => {
      expect(
        (await call("GET", `orgs/${teamSlug}/projects/${activeProject}/permissions`, "outsider"))
          .status,
      ).toBe(404);
      expect(
        (await call("GET", `orgs/${teamSlug}/projects/${activeProject}/permissions`, "member"))
          .status,
      ).toBe(404);
    });

    it("[AC-T-M5-013-02] needs a session", async () => {
      expect(
        (await call("GET", `orgs/${teamSlug}/projects/${activeProject}/permissions`)).status,
      ).toBe(401);
    });

    it("[AC-T-M5-013-03] one entry per project action, none twice, for every role", async () => {
      for (const who of ["owner", "admin", "pm", "dev"] as const) {
        const result = await permissionsOf(who, activeProject);
        expect([...result.keys()].sort(), who).toEqual([...PROJECT_AVAILABILITY_ACTIONS].sort());
      }
    });

    it("[AC-T-M5-013-03] Owner: reads and lifecycle shown, PM settings disabled with the PM message, work hidden", async () => {
      const a = await permissionsOf("owner", activeProject);
      expect(a.get("project.view")?.visibility).toBe("shown");
      expect(a.get("project.archive")?.visibility).toBe("shown");
      expect(a.get("project.member.manage")?.visibility).toBe("shown");
      expect(a.get("policy.edit")).toEqual({
        action: "policy.edit",
        visibility: "disabled",
        reason: { code: "ROLE_INSUFFICIENT", message: "Only the project PM can change this." },
      });
      expect(a.get("run.start")).toMatchObject({
        visibility: "hidden",
        reason: { code: "ROLE_INSUFFICIENT" },
      });
      expect(a.get("project.settings.edit")?.visibility).toBe("hidden");
    });

    it("[AC-T-M5-013-03] Admin sees the same as Owner", async () => {
      expect([...(await permissionsOf("admin", activeProject))]).toEqual([
        ...(await permissionsOf("owner", activeProject)),
      ]);
    });

    it("[AC-T-M5-013-03] PM: everything on an active project is shown", async () => {
      const a = await permissionsOf("pm", activeProject);
      for (const action of PROJECT_AVAILABILITY_ACTIONS) {
        expect(a.get(action)?.visibility, action).toBe("shown");
      }
    });

    it("[AC-T-M5-013-03] Developer: runs and pipeline shown; governance, archive and PM-only actions hidden; approve hidden off the list", async () => {
      const a = await permissionsOf("dev", activeProject);
      for (const action of [
        "project.view",
        "run.start",
        "run.cancel",
        "run.rerun",
        "deployment.request",
        "pipeline.configure",
      ]) {
        expect(a.get(action)?.visibility, action).toBe("shown");
      }
      for (const action of [
        "project.archive",
        "project.restore",
        "project.delete",
        "policy.edit",
        "wallet.manage",
        "project.member.manage",
        "finding.acknowledge",
      ]) {
        expect(a.get(action)?.visibility, action).toBe("hidden");
      }
      expect(a.get("run.approve")).toMatchObject({
        visibility: "hidden",
        reason: { code: "NOT_ON_APPROVER_LIST" },
      });
    });

    it("[AC-T-M5-013-03] archived project: changes are disabled with the archived reason, view and restore stay available", async () => {
      const pm = await permissionsOf("pm", archivedProject);
      expect(pm.get("project.view")?.visibility).toBe("shown");
      expect(pm.get("project.restore")?.visibility).toBe("shown");
      expect(pm.get("run.start")).toMatchObject({
        visibility: "disabled",
        reason: { code: "PROJECT_ARCHIVED" },
      });
      expect(pm.get("policy.edit")).toMatchObject({
        visibility: "disabled",
        reason: { code: "PROJECT_ARCHIVED" },
      });
      const dev = await permissionsOf("dev", archivedProject);
      expect(dev.get("run.start")).toMatchObject({
        visibility: "disabled",
        reason: { code: "PROJECT_ARCHIVED" },
      });
      expect(dev.get("project.restore")?.visibility).toBe("hidden");
    });

    it("[AC-T-M5-013-03] an upper-case project ID finds the same project", async () => {
      const response = await call(
        "GET",
        `orgs/${teamSlug}/projects/${activeProject.toUpperCase()}/permissions`,
        "owner",
      );
      expect(response.status).toBe(200);
    });

    it("[AC-T-M5-013-03] archived project: Owner and Admin keep view, archive-lifecycle and member actions; PM-only settings stay disabled", async () => {
      for (const who of ["owner", "admin"] as const) {
        const a = await permissionsOf(who, archivedProject);
        expect(a.get("project.view")?.visibility, who).toBe("shown");
        expect(a.get("project.restore")?.visibility, who).toBe("shown");
        expect(a.get("project.delete")?.visibility, who).toBe("shown");
        expect(a.get("project.member.manage"), who).toMatchObject({
          visibility: "disabled",
          reason: { code: "PROJECT_ARCHIVED" },
        });
        expect(a.get("policy.edit"), who).toMatchObject({
          visibility: "disabled",
          reason: { code: "ROLE_INSUFFICIENT", message: "Only the project PM can change this." },
        });
        expect(a.get("run.start")?.visibility, who).toBe("hidden");
      }
    });

    it("[AC-T-M5-013-03] a role change shows on the next call (roles are read live, ADR-020 rule 1.5)", async () => {
      expect((await permissionsOf("dev", activeProject)).get("run.start")?.visibility).toBe(
        "shown",
      );
      await testDatabase().delete(projectMembers).where(eq(projectMembers.userId, userId.dev));
      expect(
        (await call("GET", `orgs/${teamSlug}/projects/${activeProject}/permissions`, "dev")).status,
      ).toBe(404);
    });
  });
});
