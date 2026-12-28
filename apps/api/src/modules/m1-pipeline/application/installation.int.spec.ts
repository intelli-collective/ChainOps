import { ConfigService } from "@nestjs/config";
import type { GitHubInstallationId, m5, OrganizationId } from "@chainops/contracts";
import { randomBytes, randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realAudit } from "../../../../test/support/m5/audit-real.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import {
  AuditStandIn,
  PermissionStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { GithubAppCredentialsRepository } from "../infra/github-app-credentials.repository.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { GithubInstallationsRepository } from "../infra/github-installations.repository.js";
import {
  githubInstallations,
  githubInstallStates,
} from "../infra/tables/github-installations.table.js";
import { GithubSetupService } from "./github-setup.service.js";
import { APP_REMOVED_ERROR, GitHubSyncService } from "./github-sync.service.js";
import {
  type GitHubInstallationAccess,
  type GitHubOAuthClient,
  InstallationService,
} from "./installation.service.js";

const INSTALL_ID = "00000000-0000-4000-8000-000000000000";
const DATA_KEY = randomBytes(32).toString("base64");
const ORG_A = fx.org.chainOpsTeam.id;
const ORG_B = "019ae000-0000-7000-8000-000000000202" as OrganizationId;
const OWNER_CTX = { ...userCtx(fx.user.owner.id), organizationId: ORG_A };
const MEMBER_CTX = { ...userCtx(fx.user.member.id), organizationId: ORG_A };
const OTHER_USER_CTX = { ...userCtx(fx.user.admin.id), organizationId: ORG_A };

function makeDb(tx: Tx): DatabaseService {
  return {
    withTransaction: <T>(operation: (t: Tx) => Promise<T>) => operation(tx),
  } as unknown as DatabaseService;
}

function makeConfig(): ConfigService {
  return new ConfigService({
    CHAINOPS_INSTALL_ID: INSTALL_ID,
    CHAINOPS_DATA_KEY: DATA_KEY,
    CHAINOPS_GITHUB_APP_ID: 12345,
    CHAINOPS_GITHUB_APP_SLUG: "chainops-test-app",
    CHAINOPS_GITHUB_APP_CLIENT_ID: "Iv1.testclient",
    CHAINOPS_GITHUB_APP_CLIENT_SECRET: "test-client-secret-placeholder",
    CHAINOPS_GITHUB_APP_PRIVATE_KEY:
      "-----BEGIN RSA PRIVATE KEY-----\nTEST_PLACEHOLDER\n-----END RSA PRIVATE KEY-----",
  });
}

/** GitHub lists the same account for each of these installation IDs. */
function makeOAuthClient(...ids: bigint[]): GitHubOAuthClient {
  const installations: GitHubInstallationAccess[] = ids.map((githubInstallationId) => ({
    githubInstallationId,
    accountLogin: "chainops-org",
    repoAccess: "selected",
  }));
  return {
    exchangeOAuthCode: () => Promise.resolve("ghu_test_user_token_never_stored"),
    listInstallations: () => Promise.resolve(installations),
  };
}

function buildService(
  tx: Tx,
  options: {
    permissions?: m5.PermissionService;
    audit?: m5.AuditService;
    oauthClient?: GitHubOAuthClient;
    sync?: (audit: m5.AuditService) => GitHubSyncService;
  } = {},
) {
  const config = makeConfig();
  const setup = new GithubSetupService(
    makeDb(tx),
    new GithubAppCredentialsRepository(),
    new DataEncryptionService(config),
    config,
  );
  const permissions =
    options.permissions ?? new PermissionStandIn({ allow: ["org.github.manage"] });
  const audit = options.audit ?? new AuditStandIn();
  const service = new InstallationService(
    makeDb(tx),
    new GithubInstallationsRepository(),
    setup,
    permissions,
    audit,
    options.oauthClient ?? makeOAuthClient(1001n, 3003n, 4004n),
    new GithubRepositoriesRepository(),
    // No project has linked a repository in these tests, so GitHub is never read.
    options.sync?.(audit) ?? ({} as GitHubSyncService),
  );
  return { service, permissions, audit };
}

function extractState(githubUrl: string): string {
  const url = new URL(githubUrl);
  return url.searchParams.get("state") ?? "";
}

describe("GitHub App install callback and linking (T-M1-004)", () => {
  it("[AC-T-M1-004] refuses forged, expired, reused, or other-user/session state without writing", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const audit = new AuditStandIn();
      const { service } = buildService(tx, { audit });

      const started = await service.startInstall(OWNER_CTX, "session-1", ORG_A);
      expect(started.ok).toBe(true);
      if (!started.ok) return;
      const state = extractState(started.value.githubUrl);

      // Forged state
      const forged = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        githubInstallationId: 1001n,
        state: "forged-state",
      });
      expect(forged.ok).toBe(false);
      if (!forged.ok) expect(forged.error.code).toBe("M1_INSTALLATION_NOT_ACCESSIBLE");

      // Other session
      const wrongSession = await service.handleCallback(OWNER_CTX, "session-2", ORG_A, {
        code: "oauth-code",
        githubInstallationId: 1001n,
        state,
      });
      expect(wrongSession.ok).toBe(false);
      if (!wrongSession.ok) expect(wrongSession.error.code).toBe("M1_INSTALLATION_NOT_ACCESSIBLE");

      // Other user
      const wrongUser = await service.handleCallback(OTHER_USER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        githubInstallationId: 1001n,
        state,
      });
      expect(wrongUser.ok).toBe(false);
      if (!wrongUser.ok) expect(wrongUser.error.code).toBe("M1_INSTALLATION_NOT_ACCESSIBLE");

      // Valid use succeeds once, then reuse is refused
      const okRes = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        githubInstallationId: 1001n,
        state,
      });
      expect(okRes.ok).toBe(true);

      const reused = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        githubInstallationId: 1001n,
        state,
      });
      expect(reused.ok).toBe(false);
      if (!reused.ok) expect(reused.error.code).toBe("M1_INSTALLATION_NOT_ACCESSIBLE");
      expect(audit.events).toHaveLength(1);
    }));

  it("[AC-T-M1-004] refuses non-Owner/Admin with ROLE_INSUFFICIENT and deleted/archived org", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service: deniedMember } = buildService(tx, {
        permissions: new PermissionStandIn({ defaultDenyReason: "ROLE_INSUFFICIENT" }),
      });
      await expect(deniedMember.startInstall(MEMBER_CTX, "session-1", ORG_A)).rejects.toThrow(
        ForbiddenError,
      );

      const { service: deletedOrg } = buildService(tx, {
        permissions: new PermissionStandIn({ deny: { "org.github.manage": "PROJECT_ARCHIVED" } }),
      });
      await expect(deletedOrg.startInstall(OWNER_CTX, "session-1", ORG_A)).rejects.toThrow(
        ForbiddenError,
      );
      expect(await tx.select().from(githubInstallations)).toHaveLength(0);
    }));

  it("[AC-T-M1-004] refuses installation not accessible to GitHub user with M1_INSTALLATION_NOT_ACCESSIBLE", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const audit = new AuditStandIn();
      const { service } = buildService(tx, {
        audit,
        oauthClient: makeOAuthClient(1001n),
      });

      const started = await service.startInstall(OWNER_CTX, "session-1", ORG_A);
      expect(started.ok).toBe(true);
      if (!started.ok) return;

      const res = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        githubInstallationId: 2002n,
        state: extractState(started.value.githubUrl),
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.code).toBe("M1_INSTALLATION_NOT_ACCESSIBLE");
      expect(await tx.select().from(githubInstallations)).toHaveLength(0);
      expect(audit.events).toHaveLength(0);
    }));

  it("[AC-T-M1-004] refuses linking an installation already linked to another org (M1_INSTALLATION_ALREADY_LINKED)", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      await tx.insert(githubInstallations).values({
        organizationId: ORG_A,
        githubInstallationId: 3003n,
        githubAccountLogin: "chainops-org",
        repoAccess: "all",
        status: "connected",
        connectedByUserId: fx.user.owner.id,
      });

      const { service } = buildService(tx);
      const orgBCtx = { ...OWNER_CTX, organizationId: ORG_B };
      const started = await service.startInstall(orgBCtx, "session-b", ORG_B);
      expect(started.ok).toBe(true);
      if (!started.ok) return;

      const res = await service.handleCallback(orgBCtx, "session-b", ORG_B, {
        code: "oauth-code",
        githubInstallationId: 3003n,
        state: extractState(started.value.githubUrl),
      });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error.code).toBe("M1_INSTALLATION_ALREADY_LINKED");
    }));

  it("[AC-T-M1-004] commits installation and m1.github.connected audit in one tx, and rolls back both on audit failure", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const audit = new AuditStandIn();
      const { service } = buildService(tx, { audit });

      const started = await service.startInstall(OWNER_CTX, "session-1", ORG_A);
      expect(started.ok).toBe(true);
      if (!started.ok) return;

      // Forced audit failure rolls back the installation row (test in isolated savepoint or tx).
      audit.failWith(new Error("audit insert failed"));
      await expect(
        tx.transaction(async (innerTx) => {
          const innerAudit = new AuditStandIn().failWith(new Error("audit insert failed"));
          const { service: innerService } = buildService(innerTx as Tx, { audit: innerAudit });
          await innerService.handleCallback(OWNER_CTX, "session-1", ORG_A, {
            code: "oauth-code",
            githubInstallationId: 4004n,
            state: extractState(started.value.githubUrl),
          });
        }),
      ).rejects.toThrow("audit insert failed");
      expect(await tx.select().from(githubInstallations)).toHaveLength(0);

      // Fresh start + succeeding audit commits both.
      audit.failWith(undefined);
      const started2 = await service.startInstall(OWNER_CTX, `session-${randomUUID()}`, ORG_A);
      expect(started2.ok).toBe(true);
      if (!started2.ok) return;

      // Use same sessionId as startInstall
      const sessionId = "session-commit";
      const started3 = await service.startInstall(OWNER_CTX, sessionId, ORG_A);
      expect(started3.ok).toBe(true);
      if (!started3.ok) return;

      const okRes = await service.handleCallback(OWNER_CTX, sessionId, ORG_A, {
        code: "oauth-code",
        githubInstallationId: 4004n,
        state: extractState(started3.value.githubUrl),
      });
      expect(okRes.ok).toBe(true);
      if (okRes.ok && okRes.value.outcome === "connected") {
        expect(okRes.value.installationId).toMatch(/^[0-9a-f-]+$/);
        expect(okRes.value.githubInstallationId).toBe("4004");
        expect(okRes.value.accountLogin).toBe("chainops-org");
        expect(okRes.value.repoAccess).toBe("selected");
      }
      expect(audit.events).toHaveLength(1);
      expect(audit.events[0]).toMatchObject({
        action: "m1.github.connected",
        organizationId: ORG_A,
        details: {
          installationId: "4004",
          accountLogin: "chainops-org",
          repositoryIds: [],
        },
      });
    }));

  it("[AC-#159] reconnecting with a new installation brings the project's repository back", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const [old] = await tx
        .insert(githubInstallations)
        .values({
          organizationId: ORG_A,
          githubInstallationId: 1001n,
          githubAccountLogin: "chainops-org",
          repoAccess: "selected",
          status: "disconnected",
          connectedByUserId: fx.user.owner.id,
        })
        .returning();
      await tx.insert(repositories).values({
        projectId: fx.project.chainVault.id,
        installationId: old!.id as GitHubInstallationId,
        githubRepoId: 8888n,
        fullName: "chainops-org/chainvault",
        defaultBranch: "main",
        status: "disconnected",
        lastError: APP_REMOVED_ERROR,
      });
      const audit = new AuditStandIn();
      const { service } = buildService(tx, {
        audit,
        oauthClient: makeOAuthClient(2002n),
        sync: (records) => {
          const sync = new GitHubSyncService(
            new GithubRepositoriesRepository(),
            {} as never,
            {} as never,
            records,
          );
          sync.readSnapshot = () =>
            Promise.resolve({ kind: "granted", githubRepoIds: new Set([8888n]) });
          return sync;
        },
      });
      const started = await service.startInstall(OWNER_CTX, "session-1", ORG_A);
      if (!started.ok) throw new Error("start refused");

      const result = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        state: extractState(started.value.githubUrl),
      });

      expect(result.ok).toBe(true);
      const [repo] = await tx.select().from(repositories);
      expect(repo).toMatchObject({ status: "connected", lastError: null });
      expect(audit.events).toHaveLength(1);
      expect(audit.events[0]).toMatchObject({
        action: "m1.github.connected",
        details: { installationId: "2002", repositoryIds: [repo!.id] },
      });
    }));

  describe("returning from GitHub without an installation ID (#153)", () => {
    const connect = async (tx: Tx, ...ids: bigint[]) => {
      await seedTenancy(tx);
      const audit = new AuditStandIn();
      const { service } = buildService(tx, { audit, oauthClient: makeOAuthClient(...ids) });
      const started = await service.startInstall(OWNER_CTX, "session-1", ORG_A);
      if (!started.ok) throw new Error("start refused");
      const result = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
        code: "oauth-code",
        state: extractState(started.value.githubUrl),
      });
      if (!result.ok) throw new Error("callback refused");
      return { service, audit, value: result.value };
    };

    it("[AC-M1.1.F01] links the only installation the user can access", () =>
      withRollbackTx(async (tx) => {
        const { audit, value } = await connect(tx, 1001n);
        expect(value).toMatchObject({ outcome: "connected", githubInstallationId: "1001" });
        expect(audit.events).toHaveLength(1);
      }));

    it("[AC-M1.1.F01] sends the user to the install page with a new working state", () =>
      withRollbackTx(async (tx) => {
        const { service, audit, value } = await connect(tx);
        if (value.outcome !== "install_required") throw new Error(value.outcome);
        expect(value.githubUrl).toContain(
          "https://github.com/apps/chainops-test-app/installations/new?state=",
        );
        expect(await tx.select().from(githubInstallations)).toHaveLength(0);
        expect(audit.events).toHaveLength(0);
        // The new state works for the return from the install page.
        const after = await service.handleCallback(OWNER_CTX, "session-1", ORG_A, {
          code: "oauth-code",
          state: extractState(value.githubUrl),
        });
        expect(after.ok).toBe(true);
      }));

    it("[AC-M1.1.F01] links nothing when the user must choose between accounts", () =>
      withRollbackTx(async (tx) => {
        const { audit, value } = await connect(tx, 1001n, 1002n);
        expect(value).toEqual({
          outcome: "choose",
          installations: [
            { githubInstallationId: "1001", accountLogin: "chainops-org" },
            { githubInstallationId: "1002", accountLogin: "chainops-org" },
          ],
        });
        expect(await tx.select().from(githubInstallations)).toHaveLength(0);
        expect(audit.events).toHaveLength(0);
      }));
  });

  it("[AC-T-M1-004] allows only Owner/Admin to connect GitHub with the real permission service", () =>
    withRollbackTx(async (tx) => {
      await seedTenancy(tx);
      const { service } = buildService(tx, {
        permissions: realPermissions(tx),
        audit: realAudit(tx),
      });

      const ownerStart = await service.startInstall(OWNER_CTX, "session-owner", ORG_A);
      expect(ownerStart.ok).toBe(true);

      const adminCtx = { ...userCtx(fx.user.admin.id), organizationId: ORG_A };
      const adminStart = await service.startInstall(adminCtx, "session-admin", ORG_A);
      expect(adminStart.ok).toBe(true);

      // Clear states before checking that member and pm write no state or installation rows.
      await tx.delete(githubInstallStates);

      const pmCtx = { ...userCtx(fx.user.pm.id), organizationId: ORG_A };
      for (const deniedCtx of [MEMBER_CTX, pmCtx]) {
        await expect(
          service.startInstall(deniedCtx, "session-denied", ORG_A),
        ).rejects.toMatchObject({
          reason: "ROLE_INSUFFICIENT",
        });
        await expect(
          service.handleCallback(deniedCtx, "session-denied", ORG_A, {
            code: "oauth-code",
            githubInstallationId: 9001n,
            state: "any-state",
          }),
        ).rejects.toMatchObject({ reason: "ROLE_INSUFFICIENT" });
      }

      expect(await tx.select().from(githubInstallStates)).toHaveLength(0);
      expect(await tx.select().from(githubInstallations)).toHaveLength(0);
    }));
});
