import type { OrganizationId, ProjectId, UserId } from "@chainops/contracts";
import { isDeepStrictEqual } from "node:util";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { seedDemoDatabase, type DemoSeedStep } from "../scripts/demo-seed/provision.js";
import { demoNotificationsStep } from "./support/m5/demo-seed-notifications.js";
import { createApi } from "../src/main.js";
import { InstallationTokenService } from "../src/modules/m1-pipeline/application/installation-token.service.js";
import { GithubInstallationsRepository } from "../src/modules/m1-pipeline/infra/github-installations.repository.js";
import { githubInstallations } from "../src/modules/m1-pipeline/infra/tables/github-installations.table.js";
import { repositories } from "../src/modules/m1-pipeline/infra/tables/repositories.table.js";
import { pipelineRuns } from "../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { notifications } from "../src/modules/m5-platform/infra/tables/notifications.table.js";
import { organizationMembers } from "../src/modules/m5-platform/infra/tables/organization-members.table.js";
import { projectMembers } from "../src/modules/m5-platform/infra/tables/project-members.table.js";
import { organizations } from "../src/modules/m5-platform/infra/tables/organizations.table.js";
import { sessions } from "../src/modules/m5-platform/infra/tables/sessions.table.js";
import { projects } from "../src/modules/m5-platform/infra/tables/projects.table.js";
import { users } from "../src/modules/m5-platform/infra/tables/users.table.js";
import { DatabaseService, type Tx } from "../src/platform/db/database.service.js";
import { startTestDatabase } from "./support/db/global-setup.js";
import { demoAccounts, fx } from "./support/fixtures/index.js";
import { m1Ids } from "./support/stand-ins/m1/ids.js";
import { insertDemoTenancy, inspectDemoTenancy } from "./support/m5/demo-seed.js";
import * as sourceFixture from "./support/m1/demo-seed.js";

describe("[S-02] demo fixtures on PostgreSQL", () => {
  const password = `${randomBytes(24).toString("hex")}!1`;
  let postgres: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let base: string;
  let database: DatabaseService;
  const webhookSecret = randomBytes(32).toString("hex");

  beforeAll(async () => {
    postgres = await startTestDatabase();
    vi.stubEnv("DATABASE_URL", postgres.databaseUrl);
    vi.stubEnv("CHAINOPS_COOKIE_SECURE", "false");
    vi.stubEnv("CHAINOPS_GITHUB_APP_WEBHOOK_SECRET", webhookSecret);
    app = await createApi();
    database = app.get(DatabaseService);
    await app.listen(0, "127.0.0.1");
    base = `${await app.getUrl()}/api/v1`;
  });

  afterAll(async () => {
    await app?.close();
    await postgres?.stop();
    vi.unstubAllEnvs();
  });

  beforeEach(async () => {
    await database.withTransaction(async (tx) => {
      await tx.delete(notifications);
      await tx.delete(repositories);
      await tx.delete(githubInstallations);
      await tx.delete(sessions);
      await tx.delete(projectMembers);
      await tx.delete(projects);
      await tx.delete(organizationMembers);
      await tx.delete(organizations);
      await tx.delete(users);
      await tx.execute(sql`delete from chainops_test.isolation_probe`);
    });
  });

  async function signIn(email: string) {
    const response = await fetch(`${base}/auth/sign-in`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify({ email, password }),
    });
    expect(response.status).toBe(200);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    if (!cookie) throw new Error("Missing session cookie");
    return cookie;
  }

  async function snapshot() {
    const db = database.db;
    return Promise.all([
      db.select().from(users).orderBy(users.id),
      db.select().from(organizations).orderBy(organizations.id),
      db.select().from(projects).orderBy(projects.id),
      db
        .select()
        .from(organizationMembers)
        .orderBy(organizationMembers.organizationId, organizationMembers.userId),
      db.select().from(projectMembers).orderBy(projectMembers.projectId, projectMembers.userId),
      db.select().from(githubInstallations).orderBy(githubInstallations.id),
      db.select().from(repositories).orderBy(repositories.id),
    ]);
  }

  async function insertAccount(tx: Tx, email: string, id?: string) {
    const [account] = await tx
      .insert(users)
      .values({
        id,
        email,
        fullName: "Existing account",
        termsAcceptedAt: new Date(),
        passwordHash: "<unused-fixture-hash>",
      })
      .returning({ id: users.id });
    if (!account) throw new Error("Missing account fixture");
    return account.id as UserId;
  }

  async function sourceCollision(
    tx: Tx,
    kind: "installation" | "repository" | "bound" | "external-install" | "external-repo",
  ) {
    const userId = await insertAccount(tx, "unrelated@example.test");
    const [organization] = await tx
      .insert(organizations)
      .values({
        id: kind === "bound" ? fx.org.chainOpsTeam.id : undefined,
        name: "Existing organization",
        slug: "unrelated",
        teamSize: "2-10",
        createdByUserId: userId,
      })
      .returning({ id: organizations.id });
    if (!organization) throw new Error("Missing organization fixture");
    const [project] = await tx
      .insert(projects)
      .values({
        id: kind === "bound" ? fx.project.chainVault.id : undefined,
        organizationId: organization.id,
        name: "Existing project",
        framework: "hardhat",
        createdByUserId: userId,
      })
      .returning({ id: projects.id });
    const [installation] = await tx
      .insert(githubInstallations)
      .values({
        id: kind === "installation" ? m1Ids.installation : undefined,
        organizationId: organization.id as OrganizationId,
        connectedByUserId: userId,
        githubInstallationId: kind === "external-install" ? sourceFixture.demoGithubId : 5001n,
        githubAccountLogin: "unrelated",
        repoAccess: "selected",
        status: "disconnected",
      })
      .returning({ id: githubInstallations.id });
    if (!project || !installation) throw new Error("Missing source fixture");
    if (kind !== "installation" && kind !== "external-install") {
      await tx.insert(repositories).values({
        id: kind === "repository" ? m1Ids.repository : undefined,
        projectId: project.id as ProjectId,
        installationId: installation.id as typeof m1Ids.installation,
        githubRepoId: kind === "external-repo" ? sourceFixture.demoGithubId : 5002n,
        fullName: "example/other",
        defaultBranch: "main",
        status: "disconnected",
      });
    }
    expect(await sourceFixture.inspectDemoRepository(tx)).toBe("conflict");
  }

  const collisions: Array<[string, (tx: Tx) => Promise<unknown>]> = [
    ["account email", (tx) => insertAccount(tx, demoAccounts.owner.email)],
    ["reserved installation ID", (tx) => sourceCollision(tx, "installation")],
    ["reserved repository ID", (tx) => sourceCollision(tx, "repository")],
    ["existing ChainVault binding", (tx) => sourceCollision(tx, "bound")],
    ["synthetic external installation ID", (tx) => sourceCollision(tx, "external-install")],
    ["synthetic external repository ID", (tx) => sourceCollision(tx, "external-repo")],
    [
      "organization slug",
      async (tx) => {
        const owner = await insertAccount(tx, "foreign-owner@example.test");
        await tx.insert(organizations).values({
          slug: "chainops-team",
          name: "Foreign team",
          teamSize: "2-10",
          createdByUserId: owner,
        });
      },
    ],
    [
      "project name",
      async (tx) => {
        await insertDemoTenancy(tx, password);
        await tx.delete(projectMembers);
        await tx.delete(projects);
        await tx.insert(projects).values({
          organizationId: fx.org.chainOpsTeam.id,
          name: fx.project.chainVault.name,
          framework: "hardhat",
          createdByUserId: demoAccounts.pm.id,
        });
      },
    ],
    [
      "users-only baseline",
      async (tx) => {
        await insertDemoTenancy(tx, password);
        await tx.delete(projectMembers);
        await tx.delete(projects);
        await tx.delete(organizationMembers);
        await tx.delete(organizations);
      },
    ],
    ["tenancy with no source", (tx) => insertDemoTenancy(tx, password)],
  ];
  it.each(collisions)(
    "[R193-01] refuses %s and preserves persisted rows",
    async (_name, arrange) => {
      await database.withTransaction(async (tx) => {
        await arrange(tx);
      });
      const before = await snapshot();
      await expect(seedDemoDatabase(postgres.databaseUrl, password)).rejects.toThrow("conflicting");
      expect(isDeepStrictEqual(await snapshot(), before)).toBe(true);
    },
  );

  it.each(["database", "role"])(
    "[R193-01] refuses the wrong %s before fixture work",
    async (kind) => {
      const url = new URL(kind === "role" ? postgres.migratorUrl : postgres.databaseUrl);
      if (kind === "database") url.pathname = "/postgres";
      const before = await snapshot();
      const inspect = vi.spyOn(sourceFixture, "inspectDemoRepository");
      try {
        await expect(seedDemoDatabase(url.href, password)).rejects.toThrow(
          kind === "database" ? "Unexpected PostgreSQL database or role" : "must use chainops_app",
        );
        expect(inspect).not.toHaveBeenCalled();
        expect(isDeepStrictEqual(await snapshot(), before)).toBe(true);
      } finally {
        inspect.mockRestore();
      }
    },
  );

  async function connectionIds() {
    const { rows } = await database.db.execute(sql`
      select pid from pg_stat_activity
      where usename = current_user and datname = current_database() order by pid
    `);
    return rows;
  }

  it("[S-02] rolls back writes and closes connections on failure", async () => {
    const sessionsBefore = await connectionIds();
    const source = vi.spyOn(sourceFixture, "insertDemoRepository");
    source.mockRejectedValueOnce(new Error("Injected repository insert failure"));
    try {
      await expect(seedDemoDatabase(postgres.databaseUrl, password)).rejects.toThrow("Injected");
    } finally {
      source.mockRestore();
    }
    expect(await database.db.select().from(users)).toEqual([]);
    expect(await database.db.select().from(projects)).toEqual([]);
    await expect.poll(connectionIds).toEqual(sessionsBefore);
  });

  it("[#193] seeds once under concurrency and authenticates all five fixture users", async () => {
    const statuses = await Promise.all([
      seedDemoDatabase(postgres.databaseUrl, password),
      seedDemoDatabase(postgres.databaseUrl, password),
    ]);
    expect(statuses.sort()).toEqual(["already seeded", "seeded"]);

    for (const [role, account] of Object.entries(demoAccounts)) {
      const cookie = await signIn(account.email);
      const listing = await fetch(`${base}/orgs/chainops-team/projects`, {
        headers: { cookie: cookie ?? "" },
      });
      if (role === "outsider") {
        expect(listing.status).toBe(404);
      } else {
        expect(listing.status).toBe(200);
        expect(await listing.json()).toMatchObject({
          organization: { role: role === "owner" || role === "admin" ? role : "member" },
          projects: [
            {
              id: fx.project.chainVault.id,
              name: fx.project.chainVault.name,
              role: role === "pm" || role === "developer" ? role : null,
            },
          ],
        });
      }
    }
  });

  it("[#193] preserves baseline IDs and credentials and tolerates downstream additions", async () => {
    await seedDemoDatabase(postgres.databaseUrl, password);
    const [extra] = await database.db
      .insert(users)
      .values({
        fullName: "Later fixture",
        email: fx.user.approverDeveloper.email,
        id: fx.user.approverDeveloper.id,
        termsAcceptedAt: new Date(),
        passwordHash: "<unused-fixture-hash>",
      })
      .returning();
    await database.db.insert(organizationMembers).values({
      organizationId: fx.org.chainOpsTeam.id,
      userId: fx.user.approverDeveloper.id,
      role: "member",
    });
    await database.db.insert(projectMembers).values({
      projectId: fx.project.chainVault.id,
      userId: fx.user.approverDeveloper.id,
      role: "developer",
    });
    const accountIds = Object.values(demoAccounts).map(({ id }) => id);
    const accountRows = () =>
      database.db.select().from(users).where(inArray(users.id, accountIds)).orderBy(users.id);
    const before = await accountRows();
    expect(before).toHaveLength(5);
    expect(await seedDemoDatabase(postgres.databaseUrl, password)).toBe("already seeded");
    await expect(seedDemoDatabase(postgres.databaseUrl, password + "!")).rejects.toThrow(
      "conflicting",
    );
    expect(isDeepStrictEqual(await accountRows(), before)).toBe(true);
    expect(
      await database.db.select().from(users).where(eq(users.id, fx.user.approverDeveloper.id)),
    ).toEqual([extra]);
    const [project] = await database.db.select().from(projects);
    expect(project?.createdByUserId).toBe(demoAccounts.pm.id);
  });

  it("[S-02] keeps the synthetic source out of token acquisition and push admission", async () => {
    await seedDemoDatabase(postgres.databaseUrl, password);
    const ownerCookie = await signIn(demoAccounts.owner.email);
    const id = sourceFixture.demoGithubId;
    const [install] = await database.db.select().from(githubInstallations);
    expect(install?.unlinkedAt).toBeInstanceOf(Date);
    expect(install).toMatchObject({
      githubInstallationId: id,
      status: "disconnected",
    });
    expect(await database.db.select().from(repositories)).toEqual([
      expect.objectContaining({
        projectId: fx.project.chainVault.id,
        installationId: install?.id,
        githubRepoId: id,
        status: "disconnected",
      }),
    ]);
    const repo = new GithubInstallationsRepository();
    await database.withTransaction(async (tx) => {
      expect(await repo.findActiveByGithubIdInTx(tx, id)).toBeUndefined();
      expect(await repo.findActiveForOrgInTx(tx, fx.org.chainOpsTeam.id)).toBeUndefined();
    });
    const mint = vi
      .spyOn(app.get(InstallationTokenService), "getApiToken")
      .mockRejectedValue(new Error("Unexpected token request"));
    try {
      const listing = await fetch(`${base}/orgs/${fx.org.chainOpsTeam.id}/github/repositories`, {
        headers: { cookie: ownerCookie },
      });
      expect(listing.status).toBe(409);
      expect(await listing.json()).toMatchObject({ code: "M1_GITHUB_NOT_CONNECTED" });
      expect(mint).not.toHaveBeenCalled();
    } finally {
      mint.mockRestore();
    }
    const body = JSON.stringify({
      installation: { id: Number(id) },
      repository: { id: Number(id) },
      ref: "refs/heads/main",
      after: "a".repeat(40),
    });
    const push = await fetch(`${base}/github/webhook`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-github-event": "push",
        "x-github-delivery": randomUUID(),
        "x-hub-signature-256": `sha256=${createHmac("sha256", webhookSecret).update(body).digest("hex")}`,
      },
      body,
    });
    expect(push.status).toBe(400);
    expect(await database.db.select().from(pipelineRuns)).toEqual([]);
    const { rows } = await database.db.execute(
      sql`select id from pgboss.job where name = 'm1.execute-run'`,
    );
    expect(rows).toEqual([]);
  });
  const step = (label: string): DemoSeedStep => ({
    async inspect(tx) {
      const { rows } = await tx.execute(
        sql`select label from chainops_test.isolation_probe where label = ${label}`,
      );
      if (rows.length === 0) return "empty";
      return rows.length === 1 ? "complete" : "conflict";
    },
    async insert(tx) {
      await tx.execute(sql`insert into chainops_test.isolation_probe(label) values (${label})`);
    },
  });
  const labels = async () =>
    (await database.db.execute(sql`select label from chainops_test.isolation_probe order by label`))
      .rows;

  it("[R193-06] adds a missing extension and rolls back earlier extension writes on conflict", async () => {
    const extension = step("extension");
    expect(await seedDemoDatabase(postgres.databaseUrl, password)).toBe("seeded");
    const before = await snapshot();
    expect(await seedDemoDatabase(postgres.databaseUrl, password, [extension])).toBe("seeded");
    expect(await labels()).toEqual([{ label: "extension" }]);
    expect(await seedDemoDatabase(postgres.databaseUrl, password, [extension])).toBe(
      "already seeded",
    );
    await database.db.execute(
      sql`insert into chainops_test.isolation_probe(label) values ('conflict'), ('conflict')`,
    );
    const previousLabels = await labels();
    await expect(
      seedDemoDatabase(postgres.databaseUrl, password, [
        extension,
        step("missing"),
        step("conflict"),
      ]),
    ).rejects.toThrow("conflicting");
    expect(await labels()).toEqual(previousLabels);
    expect(isDeepStrictEqual(await snapshot(), before)).toBe(true);
  });
  describe("[#146] demo inbox seed", () => {
    const call = async (cookie: string, path: string, method = "GET") =>
      fetch(`${base}${path}`, {
        method,
        headers: { cookie, "sec-fetch-site": "same-origin" },
      });

    it("[AC-M5.7.F01] gives the seeded developer three unread notifications, newest first", async () => {
      expect(await seedDemoDatabase(postgres.databaseUrl, password, [demoNotificationsStep])).toBe(
        "seeded",
      );
      const response = await call(await signIn(demoAccounts.developer.email), "/notifications");
      expect(response.status).toBe(200);
      const body = (await response.json()) as {
        unreadCount: number;
        items: { title: string; readAt: string | null; link: string }[];
      };
      expect(body.unreadCount).toBe(3);
      expect(body.items.map((item) => item.title)).toEqual([
        "Approval requested",
        "Tests failed",
        "Deployment confirmed",
        "Run #124 approved",
      ]);
      expect(body.items[0]?.link).toBe(
        `/orgs/chainops-team/projects/${fx.project.chainVault.id}/approvals/128`,
      );
      expect(body.items[3]?.readAt).not.toBeNull();
    });

    it("[AC-M5.7.F02] opening one marks it read; another user gets 404 for it", async () => {
      await seedDemoDatabase(postgres.databaseUrl, password, [demoNotificationsStep]);
      const developer = await signIn(demoAccounts.developer.email);
      const [first] = (
        (await (await call(developer, "/notifications")).json()) as { items: { id: string }[] }
      ).items;
      const pm = await signIn(demoAccounts.pm.email);
      expect((await call(pm, `/notifications/${first?.id}/read`, "POST")).status).toBe(404);
      expect((await call(developer, `/notifications/${first?.id}/read`, "POST")).status).toBe(204);
      const after = (await (await call(developer, "/notifications")).json()) as {
        unreadCount: number;
      };
      expect(after.unreadCount).toBe(2);
      const others = (await (await call(pm, "/notifications")).json()) as {
        unreadCount: number;
        items: unknown[];
      };
      expect(others.items).toEqual([]);
    });

    it("[AC-M5.7.F01] a rerun is safe after a row was read, and a changed row is a conflict", async () => {
      await seedDemoDatabase(postgres.databaseUrl, password, [demoNotificationsStep]);
      const developer = await signIn(demoAccounts.developer.email);
      const [first] = (
        (await (await call(developer, "/notifications")).json()) as { items: { id: string }[] }
      ).items;
      await call(developer, `/notifications/${first?.id}/read`, "POST");
      expect(await seedDemoDatabase(postgres.databaseUrl, password, [demoNotificationsStep])).toBe(
        "already seeded",
      );
      await database.db
        .update(notifications)
        .set({ title: "Edited" })
        .where(eq(notifications.id, first!.id));
      await expect(
        seedDemoDatabase(postgres.databaseUrl, password, [demoNotificationsStep]),
      ).rejects.toThrow("conflicting");
    });
  });

  async function expectBaseline(tx: Tx) {
    expect(await inspectDemoTenancy(tx, password)).toBe("complete");
    expect(await sourceFixture.inspectDemoRepository(tx)).toBe("complete");
  }

  it("[R193-09] verifies the baseline before inspecting and inserting an extension", async () => {
    const extension = step("ordered");
    const trace: string[] = [];
    expect(
      await seedDemoDatabase(postgres.databaseUrl, password, [
        {
          async inspect(tx) {
            await expectBaseline(tx);
            trace.push("inspect");
            return extension.inspect(tx);
          },
          async insert(tx) {
            await expectBaseline(tx);
            trace.push("insert");
            await extension.insert(tx);
          },
        },
      ]),
    ).toBe("seeded");
    expect(trace).toEqual(["inspect", "insert", "inspect"]);
    await database.withTransaction(expectBaseline);
    expect(await labels()).toEqual([{ label: "ordered" }]);
  });

  it("[R193-09] never invokes an extension when the baseline conflicts", async () => {
    await database.withTransaction(async (tx) => {
      await insertAccount(tx, demoAccounts.owner.email);
    });
    const before = await snapshot();
    const extension = step("blocked");
    const inspect = vi.spyOn(extension, "inspect");
    const insert = vi.spyOn(extension, "insert");
    await expect(seedDemoDatabase(postgres.databaseUrl, password, [extension])).rejects.toThrow(
      "conflicting",
    );
    expect(inspect).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(isDeepStrictEqual(await snapshot(), before)).toBe(true);
    expect(await labels()).toEqual([]);
  });

  it("[R193-09] rolls back a newly inserted baseline when a later extension conflicts", async () => {
    const before = await snapshot();
    const conflict = vi.fn(async (tx: Tx) => {
      await expectBaseline(tx);
      expect(await step("earlier").inspect(tx)).toBe("complete");
      return "conflict" as const;
    });
    await expect(
      seedDemoDatabase(postgres.databaseUrl, password, [
        step("earlier"),
        { ...step("conflict"), inspect: conflict },
      ]),
    ).rejects.toThrow("conflicting");
    expect(conflict).toHaveBeenCalledOnce();
    expect(isDeepStrictEqual(await snapshot(), before)).toBe(true);
    expect(await labels()).toEqual([]);
  });

  it("[R193-09] serializes concurrent extended executions and inserts each step once", async () => {
    const extension = step("concurrent");
    const insert = vi.spyOn(extension, "insert");
    const results = await Promise.all([
      seedDemoDatabase(postgres.databaseUrl, password, [extension]),
      seedDemoDatabase(postgres.databaseUrl, password, [extension]),
    ]);
    expect(results.sort()).toEqual(["already seeded", "seeded"]);
    expect(insert).toHaveBeenCalledOnce();
    await database.withTransaction(expectBaseline);
    expect(await labels()).toEqual([{ label: "concurrent" }]);
  });
});
