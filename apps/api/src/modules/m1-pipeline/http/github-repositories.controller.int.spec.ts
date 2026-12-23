// HTTP integration tests for GET /api/v1/orgs/:orgId/github/repositories (T-M1-006, IMP-M1-007).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import type { GitHubInstallationId } from "@chainops/contracts";
import { m4, m5 } from "@chainops/contracts";
import { generateKeyPairSync } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedTenancy } from "../../../../test/support/m5/permission-real.js";
import { GovernanceServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import {
  AuditStandIn,
  CallContextFactoryStandIn,
  MembersDirectoryStandIn,
  PermissionStandIn,
  NotificationStandIn,
  ProjectLifecycleStandIn,
} from "../../../../test/support/stand-ins/m5/index.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { PlatformModule } from "../../../platform/platform.module.js";
import {
  GITHUB_APP_TOKEN_CLIENT,
  type GitHubAppTokenClient,
} from "../application/installation-token.service.js";
import {
  GITHUB_REPOSITORIES_CLIENT,
  type GitHubRepositoriesClient,
} from "../application/repositories.service.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { grantedRepositories } from "../infra/tables/granted-repositories.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { PipelineHttpModule } from "../pipeline.http.module.js";
import { INSTALL_SESSION_RESOLVER } from "./github-install.controller.js";

const ORG_ID = fx.org.chainOpsTeam.id;
const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const SECRET_INSTALL_TOKEN = "ghs_http_test_token_never_exposed";

let allowOrgView = true;
let githubError: Error | undefined;

const permissions = {
  can: (...args: Parameters<m5.PermissionService["can"]>) =>
    new PermissionStandIn({ allow: allowOrgView ? ["org.view"] : [] }).can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    new PermissionStandIn({ allow: allowOrgView ? ["org.view"] : [] }).assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) =>
    new PermissionStandIn().forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    new PermissionStandIn({ allow: allowOrgView ? ["org.view"] : [] }).evaluateMany(...args),
} satisfies m5.PermissionService;

const tokenClient: GitHubAppTokenClient = {
  revokeInstallationToken: () => Promise.resolve(),
  createInstallationToken: () =>
    Promise.resolve({ token: SECRET_INSTALL_TOKEN, expiresAt: "2026-12-06T22:00:00Z" }),
};

const reposClient: GitHubRepositoriesClient = {
  listInstallationRepositories: () => {
    if (githubError) return Promise.reject(githubError);
    return Promise.resolve([
      { githubRepoId: 501n, fullName: "chainops/chainvault", defaultBranch: "main" },
      { githubRepoId: 502n, fullName: "chainops/legacy", defaultBranch: "master" },
    ]);
  },
  hasBranch: () => Promise.resolve(false),
};

@Global()
@Module({
  providers: [
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    // RunsController (T-M1-022) is in the same HTTP module.
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: new CallContextFactoryStandIn() },
    { provide: m5.AUDIT_SERVICE, useValue: new AuditStandIn() },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), which
    // PipelineHttpModule imports, so M4's hook must resolve even in this unrelated suite.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
    { provide: GITHUB_APP_TOKEN_CLIENT, useValue: tokenClient },
    { provide: GITHUB_REPOSITORIES_CLIENT, useValue: reposClient },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => ({ userId: fx.user.owner.id, sessionId: "http-session-repos" }),
    },
  ],
  exports: [
    m5.PERMISSION_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    m4.GOVERNANCE_SERVICE,
    GITHUB_APP_TOKEN_CLIENT,
    GITHUB_REPOSITORIES_CLIENT,
    INSTALL_SESSION_RESOLVER,
  ],
})
class ReposTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), ReposTestDepsModule, PipelineHttpModule],
})
class ReposHttpTestModule {}

describe("GET /api/v1/orgs/:orgId/github/repositories (T-M1-006)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let baseUrl: string;

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_GITHUB_APP_ID = "12345";
    process.env.CHAINOPS_GITHUB_APP_PRIVATE_KEY = privateKey;

    app = await NestFactory.create(ReposHttpTestModule, { logger: false, abortOnError: false });
    await app.get(DatabaseService).withTransaction(seedTenancy);
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = `${await app.getUrl()}/api/v1/orgs/${ORG_ID}/github/repositories`;
  });

  beforeEach(async () => {
    allowOrgView = true;
    githubError = undefined;
    await app.get(DatabaseService).withTransaction(async (tx) => {
      await tx.delete(repositories);
      await tx.delete(githubInstallations);
    });
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-T-M1-006] returns repositories with mainExists and without installation token", async () => {
    const linkedId = await app.get(DatabaseService).withTransaction(async (tx) => {
      const [inst] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: ORG_ID,
          githubInstallationId: 9901n,
          githubAccountLogin: "chainops-team",
          repoAccess: "all",
          status: "connected",
          connectedByUserId: fx.user.owner.id,
        })
        .returning();

      const [linked] = await tx
        .insert(repositories)
        .values({
          projectId: fx.project.chainVault.id,
          installationId: inst!.id as GitHubInstallationId,
          githubRepoId: 501n,
          fullName: "chainops/chainvault",
          defaultBranch: "main",
          status: "connected",
        })
        .returning();
      return linked!.id;
    });

    const res = await fetch(baseUrl);
    expect(res.status).toBe(200);
    const bodyText = await res.text();
    const granted = await app.get(DatabaseService).db.select().from(grantedRepositories);
    expect(granted.map((row) => row.githubRepoId)).toEqual([502n]);
    expect(bodyText).not.toContain(SECRET_INSTALL_TOKEN);
    expect(JSON.parse(bodyText)).toEqual({
      repositories: [
        {
          repositoryId: linkedId,
          githubRepoId: "501",
          fullName: "chainops/chainvault",
          defaultBranch: "main",
          releaseBranch: "main",
          mainExists: true,
          alreadyLinkedProjectId: fx.project.chainVault.id,
        },
        {
          repositoryId: granted[0]!.id,
          githubRepoId: "502",
          fullName: "chainops/legacy",
          defaultBranch: "master",
          releaseBranch: "main",
          mainExists: false,
          alreadyLinkedProjectId: null,
        },
      ],
    });
  });

  it("[#156] keeps a repository's ID across reads and refreshes its name", async () => {
    await app.get(DatabaseService).db.insert(githubInstallations).values({
      organizationId: ORG_ID,
      githubInstallationId: 9903n,
      githubAccountLogin: "chainops-team",
      repoAccess: "all",
      status: "connected",
      connectedByUserId: fx.user.owner.id,
    });
    const read = async () =>
      (
        (await (await fetch(baseUrl)).json()) as {
          repositories: { repositoryId: string; fullName: string }[];
        }
      ).repositories.map((r) => [r.repositoryId, r.fullName]);
    const first = await read();
    await app
      .get(DatabaseService)
      .db.update(grantedRepositories)
      .set({ fullName: "chainops/old-name" });
    // Two people open the wizard at the same time.
    const [second, third] = await Promise.all([read(), read()]);
    expect(first).toHaveLength(2);
    expect(second).toEqual(first);
    expect(third).toEqual(first);
    const stored = await app.get(DatabaseService).db.select().from(grantedRepositories);
    expect(stored.map((row) => row.fullName)).not.toContain("chainops/old-name");
  });

  it("[AC-T-M1-006] returns 403 ROLE_INSUFFICIENT, 409 M1_GITHUB_NOT_CONNECTED, and 503 on GitHub failure", async () => {
    allowOrgView = false;
    const denied = await fetch(baseUrl);
    expect(denied.status).toBe(403);
    expect(((await denied.json()) as { code: string }).code).toBe("M5_FORBIDDEN");

    allowOrgView = true;
    const notConnected = await fetch(baseUrl);
    expect(notConnected.status).toBe(409);
    expect(((await notConnected.json()) as { code: string }).code).toBe("M1_GITHUB_NOT_CONNECTED");

    await app.get(DatabaseService).withTransaction(async (tx) => {
      await tx.insert(githubInstallations).values({
        organizationId: ORG_ID,
        githubInstallationId: 9902n,
        githubAccountLogin: "chainops-team",
        repoAccess: "all",
        status: "connected",
        connectedByUserId: fx.user.owner.id,
      });
    });
    githubError = new UnavailableError("github");
    const ghDown = await fetch(baseUrl);
    expect(ghDown.status).toBe(503);
    expect(((await ghDown.json()) as { code: string }).code).toBe("PLATFORM_UNAVAILABLE");
  });
});
