// HTTP integration tests for /api/v1/setup/* (T-M1-003, ADR-016 r6).
// Real PostgreSQL (TST-04) and real Nest pipeline: CSRF guard, schema pipe, problem filter.
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { m4, m5 } from "@chainops/contracts";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startTestDatabase } from "../../../../test/support/db/global-setup.js";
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
  GITHUB_MANIFEST_CLIENT,
  type GitHubManifestClient,
} from "../application/github-setup.service.js";
import {
  githubAppCredentials,
  githubSetupSessions,
} from "../infra/tables/github-app-credentials.table.js";
import { PipelineHttpModule } from "../pipeline.http.module.js";
import { INSTALL_SESSION_RESOLVER } from "./github-install.controller.js";

const PUBLIC_URL = "http://localhost:3000";
const SETUP_TOKEN = "<CHAINOPS_SETUP_TOKEN_HTTP_32_BYTES_MIN>";
const TEST_PEM =
  "-----BEGIN RSA PRIVATE KEY-----\nTEST_HTTP_PEM_PLACEHOLDER\n-----END RSA PRIVATE KEY-----";

const mockManifestClient: GitHubManifestClient = {
  exchangeCode: () =>
    Promise.resolve({
      appId: 654321,
      slug: "chainops-http-app",
      clientId: "Iv1.httpclientid",
      clientSecret: "http-client-secret-placeholder",
      webhookSecret: "http-webhook-secret-placeholder",
      pem: TEST_PEM,
    }),
};

@Global()
@Module({
  providers: [
    { provide: GITHUB_MANIFEST_CLIENT, useValue: mockManifestClient },
    { provide: m5.PERMISSION_SERVICE, useValue: new PermissionStandIn() },
    // RunsController (T-M1-022) is in the same HTTP module.
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: new CallContextFactoryStandIn() },
    { provide: m5.AUDIT_SERVICE, useValue: new AuditStandIn() },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), which
    // PipelineHttpModule imports, so M4's hook must resolve even in this unrelated suite.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => {
        throw new Error("Public setup routes must not resolve an installation session");
      },
    },
  ],
  exports: [
    GITHUB_MANIFEST_CLIENT,
    m5.PERMISSION_SERVICE,
    m5.CALL_CONTEXT_FACTORY,
    m5.PROJECT_LIFECYCLE_SERVICE,
    m5.MEMBERS_DIRECTORY,
    m5.AUDIT_SERVICE,
    m5.NOTIFICATION_SERVICE,
    m4.GOVERNANCE_SERVICE,
    INSTALL_SESSION_RESOLVER,
  ],
})
class SetupTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), SetupTestDepsModule, PipelineHttpModule],
})
class SetupHttpTestModule {}

describe("/api/v1/setup HTTP routes (T-M1-003)", () => {
  let app: INestApplication;
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let baseUrl: string;

  const postJson = (path: string, body: unknown) =>
    fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "content-type": "application/json", "sec-fetch-site": "same-origin" },
      body: JSON.stringify(body),
    });

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = PUBLIC_URL;
    process.env.CHAINOPS_SETUP_TOKEN = SETUP_TOKEN;

    app = await NestFactory.create(SetupHttpTestModule, { logger: false, abortOnError: false });
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = `${await app.getUrl()}/api/v1/setup`;
  });

  beforeEach(async () => {
    const { db } = app.get(DatabaseService);
    await db.delete(githubAppCredentials);
    await db.delete(githubSetupSessions);
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-T-M1-003] GET /setup/status returns 200 without a session", async () => {
    const res = await fetch(`${baseUrl}/status`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ configured: false });
  });

  it("[AC-T-M1-003] POST /setup/start validates token (401) and strict schema (400), and returns 200 with right token", async () => {
    const unknownField = await postJson("/start", { setupToken: SETUP_TOKEN, extra: "nope" });
    expect(unknownField.status).toBe(400);

    const wrongToken = await postJson("/start", { setupToken: "wrong-token" });
    expect(wrongToken.status).toBe(401);
    const wrongBody = (await wrongToken.json()) as { code: string };
    expect(wrongBody.code).toBe("M1_SETUP_TOKEN_INVALID");

    const okRes = await postJson("/start", { setupToken: SETUP_TOKEN });
    expect(okRes.status).toBe(200);
    const okBody = (await okRes.json()) as { state: string; expiresAt: string };
    expect(okBody.state).toEqual(expect.any(String));
    expect(okBody.expiresAt).toEqual(expect.any(String));
  });

  it("[AC-T-M1-003] POST /setup/complete returns 201 and locks setup with 409 M1_SETUP_ALREADY_COMPLETED", async () => {
    const startRes = await postJson("/start", { setupToken: SETUP_TOKEN });
    expect(startRes.status).toBe(200);
    const { state } = (await startRes.json()) as { state: string };

    const completeRes = await postJson("/complete", { state, code: "gh-code-1" });
    expect(completeRes.status).toBe(201);
    expect(await completeRes.json()).toEqual({
      appId: 654321,
      appSlug: "chainops-http-app",
    });

    const statusRes = await fetch(`${baseUrl}/status`);
    expect(statusRes.status).toBe(200);
    expect(await statusRes.json()).toEqual({ configured: true });

    const replayRes = await postJson("/complete", { state, code: "gh-code-1" });
    expect(replayRes.status).toBe(409);
    const replayBody = (await replayRes.json()) as { code: string };
    expect(replayBody.code).toBe("M1_SETUP_ALREADY_COMPLETED");
  });
});
