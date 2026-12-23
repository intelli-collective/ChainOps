// HTTP integration tests for GET /api/v1/orgs/:orgId/github/installation (#153, AC-M1.1.F01).
import { Global, type INestApplication, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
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
import { PlatformModule } from "../../../platform/platform.module.js";
import {
  GITHUB_INSTALLATION_PROBE,
  type GitHubInstallationProbe,
  type GitHubLiveAccess,
} from "../application/installation-status.service.js";
import {
  GITHUB_APP_TOKEN_CLIENT,
  type GitHubAppTokenClient,
} from "../application/installation-token.service.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { PipelineHttpModule } from "../pipeline.http.module.js";
import { INSTALL_SESSION_RESOLVER } from "./github-install.controller.js";

const ORG_ID = fx.org.chainOpsTeam.id;
const MANAGE_URL = "https://github.com/organizations/chainops-team/settings/installations/9901";
const { privateKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});

let allow: m5.PermissionAction[] = [];
let live: GitHubLiveAccess | Error;
let probed: bigint[] = [];
let count: number | Error;
let mints = 0;

const standIn = () => new PermissionStandIn({ allow });
const permissions = {
  can: (...args: Parameters<m5.PermissionService["can"]>) => standIn().can(...args),
  assertCan: (...args: Parameters<m5.PermissionService["assertCan"]>) =>
    standIn().assertCan(...args),
  forJob: (...args: Parameters<m5.PermissionService["forJob"]>) => standIn().forJob(...args),
  evaluateMany: (...args: Parameters<m5.PermissionService["evaluateMany"]>) =>
    standIn().evaluateMany(...args),
} satisfies m5.PermissionService;

const probe: GitHubInstallationProbe = {
  probe: (_jwt, id) => {
    probed.push(id);
    return live instanceof Error ? Promise.reject(live) : Promise.resolve(live);
  },
  countRepositories: () =>
    count instanceof Error ? Promise.reject(count) : Promise.resolve(count),
};
const tokenClient: GitHubAppTokenClient = {
  revokeInstallationToken: () => Promise.resolve(),
  createInstallationToken: () => {
    mints += 1;
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    return Promise.resolve({ token: "ghs_placeholder", expiresAt });
  },
};

@Global()
@Module({
  providers: [
    { provide: m5.PERMISSION_SERVICE, useValue: permissions },
    { provide: m5.PROJECT_LIFECYCLE_SERVICE, useValue: new ProjectLifecycleStandIn() },
    { provide: m5.MEMBERS_DIRECTORY, useValue: new MembersDirectoryStandIn() },
    { provide: m5.CALL_CONTEXT_FACTORY, useValue: new CallContextFactoryStandIn() },
    { provide: m5.AUDIT_SERVICE, useValue: new AuditStandIn() },
    { provide: m5.NOTIFICATION_SERVICE, useValue: new NotificationStandIn() },
    // RunFinalizeService now lives in the shared PipelineModule (#241), which
    // PipelineHttpModule imports, so M4's hook must resolve even in this unrelated suite.
    { provide: m4.GOVERNANCE_SERVICE, useValue: new GovernanceServiceStandIn() },
    { provide: GITHUB_INSTALLATION_PROBE, useValue: probe },
    { provide: GITHUB_APP_TOKEN_CLIENT, useValue: tokenClient },
    {
      provide: INSTALL_SESSION_RESOLVER,
      useValue: () => ({ userId: fx.user.owner.id, sessionId: "http-session-status" }),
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
    GITHUB_INSTALLATION_PROBE,
    GITHUB_APP_TOKEN_CLIENT,
    INSTALL_SESSION_RESOLVER,
  ],
})
class StatusTestDepsModule {}

@Module({
  imports: [PlatformModule.forRuntime("api"), StatusTestDepsModule, PipelineHttpModule],
})
class StatusHttpTestModule {}

describe("GET /api/v1/orgs/:orgId/github/installation (#153)", () => {
  let database: Awaited<ReturnType<typeof startTestDatabase>> | undefined;
  let app: INestApplication;
  let baseUrl: string;

  const url = (orgId: string) => `${baseUrl}/api/v1/orgs/${orgId}/github/installation`;
  const connect = (status: "connected" | "disconnected" = "connected") =>
    app.get(DatabaseService).withTransaction((tx) =>
      tx.insert(githubInstallations).values({
        organizationId: ORG_ID,
        githubInstallationId: 9901n,
        githubAccountLogin: "chainops-team",
        repoAccess: "selected",
        status,
        connectedByUserId: fx.user.owner.id,
      }),
    );

  beforeAll(async () => {
    database = await startTestDatabase();
    process.env.DATABASE_URL = database.databaseUrl;
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";
    process.env.CHAINOPS_GITHUB_APP_ID = "12345";
    process.env.CHAINOPS_GITHUB_APP_PRIVATE_KEY = privateKey;
    app = await NestFactory.create(StatusHttpTestModule, { logger: false, abortOnError: false });
    await app.get(DatabaseService).withTransaction(seedTenancy);
    app.setGlobalPrefix("api/v1");
    await app.listen(0, "127.0.0.1");
    baseUrl = await app.getUrl();
  });

  beforeEach(async () => {
    allow = ["org.view", "org.github.manage"];
    live = { kind: "granted", manageUrl: MANAGE_URL };
    count = 4;
    probed = [];
    await app.get(DatabaseService).withTransaction((tx) => tx.delete(githubInstallations));
  });

  afterAll(async () => {
    try {
      await app?.close();
    } finally {
      await database?.stop();
    }
  });

  it("[AC-M1.1.F01] reports not connected without calling GitHub", async () => {
    const res = await fetch(url(ORG_ID));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: "not_connected",
      accountLogin: null,
      liveAccess: null,
      grantedRepositoryCount: null,
      manageUrl: null,
      canManage: true,
    });
    expect(probed).toEqual([]);
  });

  it("[AC-M1.1.F01] shows a manager the account, granted repositories and manage link", async () => {
    await connect();
    expect(await (await fetch(url(ORG_ID))).json()).toEqual({
      status: "connected",
      accountLogin: "chainops-team",
      liveAccess: "granted",
      grantedRepositoryCount: 4,
      manageUrl: MANAGE_URL,
      canManage: true,
    });
    expect(probed).toEqual([9901n]);
  });

  it("[AC-M1.1.F01] reuses one token across reads, and a failed count keeps the connection", async () => {
    await connect();
    count = new Error("refused");
    expect(await (await fetch(url(ORG_ID))).json()).toMatchObject({
      liveAccess: "granted",
      grantedRepositoryCount: null,
    });
    count = 4;
    mints = 0;
    await fetch(url(ORG_ID));
    const again = (await (await fetch(url(ORG_ID))).json()) as Record<string, unknown>;
    expect(again["grantedRepositoryCount"]).toBe(4);
    // The refused token was dropped, so one new token serves both reads.
    expect(mints).toBe(1);
  });

  it("[AC-M1.1.F01] gives a member the status but no manage link", async () => {
    allow = ["org.view"];
    await connect();
    expect(await (await fetch(url(ORG_ID))).json()).toMatchObject({
      status: "connected",
      accountLogin: "chainops-team",
      manageUrl: null,
      canManage: false,
    });
  });

  it("[AC-M1.1.F01] refuses a caller without org.view and never calls GitHub", async () => {
    allow = [];
    await connect();
    const res = await fetch(url(ORG_ID));
    expect(res.status).toBe(403);
    expect(await res.text()).not.toContain("chainops-team");
    expect(probed).toEqual([]);
  });

  it("[AC-M1.1.F01] does not show one organization's connection on another", async () => {
    await connect();
    const other = await fetch(url("01900000-0000-7000-8000-0000000000ff"));
    expect(await other.json()).toMatchObject({ status: "not_connected", accountLogin: null });
  });

  it.each([
    ["removed", { kind: "removed" }],
    ["suspended", { kind: "suspended", manageUrl: MANAGE_URL }],
    ["unknown", new Error("boom")],
  ] as const)(
    "[AC-M1.1.F02] reports %s access and keeps the stored status",
    async (kind, answer) => {
      await connect();
      live = answer;
      expect(await (await fetch(url(ORG_ID))).json()).toMatchObject({
        status: "connected",
        liveAccess: kind,
        grantedRepositoryCount: null,
      });
      const [row] = await app
        .get(DatabaseService)
        .withTransaction((tx) => tx.select().from(githubInstallations));
      expect(row?.status).toBe("connected");
    },
  );
});
