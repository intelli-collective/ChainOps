import { createHmac, randomBytes, randomUUID } from "node:crypto";
import type { INestApplication } from "@nestjs/common";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { seedDemoDatabase } from "../scripts/demo-seed/provision.js";
import { createApi } from "../src/main.js";
import { InstallationTokenService } from "../src/modules/m1-pipeline/application/installation-token.service.js";
import { GithubInstallationsRepository } from "../src/modules/m1-pipeline/infra/github-installations.repository.js";
import { githubInstallations } from "../src/modules/m1-pipeline/infra/tables/github-installations.table.js";
import { repositories } from "../src/modules/m1-pipeline/infra/tables/repositories.table.js";
import { pipelineRuns } from "../src/modules/m1-pipeline/infra/tables/pipeline-runs.table.js";
import { organizationMembers } from "../src/modules/m5-platform/infra/tables/organization-members.table.js";
import { projectMembers } from "../src/modules/m5-platform/infra/tables/project-members.table.js";
import { projects } from "../src/modules/m5-platform/infra/tables/projects.table.js";
import { users } from "../src/modules/m5-platform/infra/tables/users.table.js";
import { DatabaseService } from "../src/platform/db/database.service.js";
import { startTestDatabase } from "./support/db/global-setup.js";
import { demoAccounts, fx } from "./support/fixtures/index.js";
import * as sourceFixture from "./support/m1/demo-seed.js";

describe("[S-02] demo fixtures on PostgreSQL", () => {
  const password = `${randomBytes(24).toString("hex")}!1`;
  let postgres: Awaited<ReturnType<typeof startTestDatabase>>;
  let app: INestApplication;
  let base: string;
  let database: DatabaseService;
  let ownerCookie: string;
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

  it("[S-02] refuses partial state and rolls back writes and connections on failure", async () => {
    const [collision] = await database.db
      .insert(users)
      .values({
        fullName: "Existing account",
        email: demoAccounts.owner.email,
        termsAcceptedAt: new Date(),
        passwordHash: "<unused-fixture-hash>",
      })
      .returning();
    if (!collision) throw new Error("Missing collision fixture");
    await expect(seedDemoDatabase(postgres.databaseUrl, password)).rejects.toThrow("conflicting");
    expect(await database.db.select().from(users)).toEqual([collision]);
    await database.db.delete(users).where(eq(users.id, collision.id));

    const source = vi.spyOn(sourceFixture, "insertDemoRepository");
    source.mockRejectedValueOnce(new Error("Injected repository insert failure"));
    try {
      await expect(seedDemoDatabase(postgres.databaseUrl, password)).rejects.toThrow("Injected");
    } finally {
      source.mockRestore();
    }
    expect(await database.db.select().from(users)).toEqual([]);
    expect(await database.db.select().from(projects)).toEqual([]);
    const { rows } = await database.db.execute(sql`
      select pid from pg_stat_activity
      where usename = current_user and datname = current_database() and pid <> pg_backend_pid()
    `);
    expect(rows).toHaveLength(0);
  });

  it("[#193] seeds once under concurrency and authenticates all five fixture users", async () => {
    const statuses = await Promise.all([
      seedDemoDatabase(postgres.databaseUrl, password),
      seedDemoDatabase(postgres.databaseUrl, password),
    ]);
    expect(statuses.sort()).toEqual(["already seeded", "seeded"]);

    for (const [role, account] of Object.entries(demoAccounts)) {
      const response = await fetch(`${base}/auth/sign-in`, {
        method: "POST",
        headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
        body: JSON.stringify({ email: account.email, password }),
      });
      expect(response.status).toBe(200);
      const cookie = response.headers.get("set-cookie")?.split(";")[0];
      expect(cookie).toBeDefined();
      if (role === "owner") ownerCookie = cookie ?? "";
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
    expect(await accountRows()).toEqual(before);
    expect(
      await database.db.select().from(users).where(eq(users.id, fx.user.approverDeveloper.id)),
    ).toEqual([extra]);
    const [project] = await database.db.select().from(projects);
    expect(project?.createdByUserId).toBe(demoAccounts.pm.id);
  });

  it("[S-02] keeps the synthetic source out of token acquisition and push admission", async () => {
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
      .spyOn(app.get(InstallationTokenService), "mintToken")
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
});
