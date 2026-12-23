// HTTP integration tests for /api/v1/orgs/:orgId/github/install/* (T-M1-004, ADR-018 §1).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m4, m5 } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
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
import { PlatformModule } from "../../../platform/platform.module.js";
import {
  GITHUB_OAUTH_CLIENT,
  type GitHubOAuthClient,
} from "../application/installation.service.js";
import { INSTALL_SESSION_RESOLVER } from "../http/github-install.controller.js";
import { PipelineHttpModule } from "../pipeline.http.module.js";

const PUBLIC_URL = "http://localhost:3000";
const ORG_ID = fx.org.chainOpsTeam.id;

const permissions = new PermissionStandIn({ allow: ["org.github.manage"] });
const audit = new AuditStandIn();
const oauthClient: GitHubOAuthClient = {
  exchangeOAuthCode: () => Promise.resolve("ghu_http_test_token"),
  listInstallations: () =>
    Promise.resolve([
      { githubInstallationId: 5005n, accountLogin: "chainops-org", repoAccess: "all" },
    ]),
};

@Global()
@Module({
  providers: [
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    // RunsController (T-M1-022) is in the same HTTP module.
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: new CallContextFactoryStandIn() },
    { provide: m5.AUDIT_SERVICE, useValue: audit },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), which
    // PipelineHttpModule imports, so M4's hook must resolve even in this unrelated suite.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
    { provide: GITHUB_OAUTH_CLIENT, useValue: oauthClient },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => ({ userId: fx.user.owner.id, sessionId: "http-session-1" }),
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
    GITHUB_OAUTH_CLIENT,
    INSTALL_SESSION_RESOLVER,
  ],
})
class InstallTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), InstallTestDepsModule, PipelineHttpModule],
})
class InstallHttpTestModule {}

describe("/api/v1/orgs/:orgId/github/install HTTP routes (T-M1-004)", () => {
  let app: INestApplication;
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let baseUrl: string;

  const postJson = (path: string, body: unknown = {}) =>
    fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    // HTTP requests commit across connections, so this suite owns its database.
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_GITHUB_APP_ID = "12345";
    process.env.CHAINOPS_GITHUB_APP_SLUG = "chainops-http-app";
    process.env.CHAINOPS_GITHUB_APP_CLIENT_ID = "Iv1.httpclient";
    process.env.CHAINOPS_GITHUB_APP_CLIENT_SECRET = "http-client-secret-placeholder";
    process.env.CHAINOPS_GITHUB_APP_PRIVATE_KEY =
      "-----BEGIN RSA PRIVATE KEY-----\nTEST_PLACEHOLDER\n-----END RSA PRIVATE KEY-----";

    app = await NestFactory.create(InstallHttpTestModule, { logger: false, abortOnError: false });
    await app.get(DatabaseService).withTransaction(seedTenancy);
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = `${await app.getUrl()}/api/v1/orgs/${ORG_ID}/github/install`;
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-T-M1-004] POST /start returns the authorize URL and POST /callback links installation", async () => {
    const startRes = await postJson("/start");
    expect(startRes.status).toBe(201);
    const startBody = (await startRes.json()) as { githubUrl: string; expiresAt: string };
    expect(startBody.githubUrl).toContain(
      "https://github.com/login/oauth/authorize?client_id=Iv1.httpclient&state=",
    );
    const state = new URL(startBody.githubUrl).searchParams.get("state")!;

    // Unknown field rejected by strict Zod schema
    const badBody = await postJson("/callback", {
      code: "c1",
      installationId: "5005",
      state,
      extra: "nope",
    });
    expect(badBody.status).toBe(400);

    // Valid callback without an installation ID links the only one and records audit
    const okRes = await postJson("/callback", { code: "c1", state });
    expect(okRes.status).toBe(201);
    const okBody = (await okRes.json()) as {
      installationId: string;
      githubInstallationId: string;
      accountLogin: string;
      repoAccess: string;
    };
    expect(okBody.installationId).toMatch(/^[0-9a-f-]+$/);
    expect(okBody.githubInstallationId).toBe("5005");
    expect(okBody.accountLogin).toBe("chainops-org");
    expect(okBody.repoAccess).toBe("all");

    // Reused state is refused
    const replay = await postJson("/callback", {
      code: "c1",
      installationId: "5005",
      state,
    });
    expect(replay.status).toBe(403);
    const replayBody = (await replay.json()) as { code: string };
    expect(replayBody.code).toBe("M1_INSTALLATION_NOT_ACCESSIBLE");
  });
});
