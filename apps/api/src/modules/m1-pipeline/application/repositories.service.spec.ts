import { type LoggerService } from "@nestjs/common";
import type { OrganizationId, ProjectId } from "@chainops/contracts";
import { Writable } from "node:stream";
import pino from "pino";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { PermissionStandIn, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { loggerOptions } from "../../../platform/logging/logger.options.js";
import type { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import type { InstallationTokenService } from "./installation-token.service.js";
import {
  GitHubInstallationRevokedError,
  type GitHubRepositoriesClient,
  RepositoriesService,
} from "./repositories.service.js";

const ORG_ID = fx.org.chainOpsTeam.id;
const CTX = { ...userCtx(fx.user.owner.id), organizationId: ORG_ID };
const SECRET_TOKEN = "ghs_secret_installation_token_never_logged";

function makeDb(): DatabaseService {
  return {
    withTransaction: async <T>(op: (tx: never) => Promise<T>) => op({} as never),
  } as unknown as DatabaseService;
}

function makeTokenService(): InstallationTokenService {
  return {
    getApiToken: () => Promise.resolve({ token: SECRET_TOKEN, expiresAt: "2026-12-06T22:00:00Z" }),
    forgetApiToken: () => undefined,
  } as unknown as InstallationTokenService;
}

function makeRepo(
  installation:
    { id: string; githubInstallationId: bigint; status: "connected" | "disconnected" } | undefined,
  linked: ReadonlyArray<{ githubRepoId: bigint; projectId: ProjectId }> = [],
): GithubRepositoriesRepository {
  return {
    findActiveInstallationForOrgInTx: () => Promise.resolve(installation),
    listLinkedByInstallationInTx: () => Promise.resolve(linked),
  } as unknown as GithubRepositoriesRepository;
}

function makePinoLogger(sink: Writable): LoggerService {
  const instance = pino(
    loggerOptions("api", { LOG_LEVEL: "info", CHAINOPS_LOG_FORMAT: "json" }, []),
    sink,
  );
  return {
    log: (m: unknown) => instance.info(m),
    error: (m: unknown) => instance.error(m),
    warn: (m: unknown) => instance.warn(m),
  };
}

describe("RepositoriesService (T-M1-006)", () => {
  it("[AC-T-M1-006] lists granted repos, checks main branch when defaultBranch != main, and never logs tokens", async () => {
    let logs = "";
    const sink = new Writable({
      write(chunk, _enc, cb) {
        logs += String(chunk);
        cb();
      },
    });
    const reposClient: GitHubRepositoriesClient = {
      listInstallationRepositories: () =>
        Promise.resolve([
          { githubRepoId: 101n, fullName: "chainops/main-repo", defaultBranch: "main" },
          { githubRepoId: 102n, fullName: "chainops/master-only", defaultBranch: "master" },
          { githubRepoId: 103n, fullName: "chainops/develop-with-main", defaultBranch: "develop" },
        ]),
      hasBranch: (_token, fullName, branch) =>
        Promise.resolve(fullName === "chainops/develop-with-main" && branch === "main"),
    };

    const service = new RepositoriesService(
      makeDb(),
      makeRepo({ id: "inst-1", githubInstallationId: 5001n, status: "connected" }, [
        { githubRepoId: 101n, projectId: fx.project.chainVault.id },
      ]),
      makeTokenService(),
      new PermissionStandIn({ allow: ["org.view"] }),
      reposClient,
      makePinoLogger(sink),
    );

    const res = await service.listForOrganization(CTX, ORG_ID);
    expect(res).toEqual({
      ok: true,
      value: [
        {
          githubRepoId: "101",
          fullName: "chainops/main-repo",
          defaultBranch: "main",
          releaseBranch: "main",
          mainExists: true,
          alreadyLinkedProjectId: fx.project.chainVault.id,
        },
        {
          githubRepoId: "102",
          fullName: "chainops/master-only",
          defaultBranch: "master",
          releaseBranch: "main",
          mainExists: false,
          alreadyLinkedProjectId: null,
        },
        {
          githubRepoId: "103",
          fullName: "chainops/develop-with-main",
          defaultBranch: "develop",
          releaseBranch: "main",
          mainExists: true,
          alreadyLinkedProjectId: null,
        },
      ],
    });
    expect(logs).toContain("Listed GitHub installation repositories");
    expect(logs).not.toContain(SECRET_TOKEN);
  });

  it("[AC-T-M1-006] returns M1_GITHUB_NOT_CONNECTED when org is not connected, disconnected, or revoked", async () => {
    const perms = new PermissionStandIn({ allow: ["org.view"] });
    const notConnected = new RepositoriesService(
      makeDb(),
      makeRepo(undefined),
      makeTokenService(),
      perms,
    );
    const r1 = await notConnected.listForOrganization(CTX, ORG_ID);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.error.code).toBe("M1_GITHUB_NOT_CONNECTED");

    const disconnected = new RepositoriesService(
      makeDb(),
      makeRepo({ id: "inst-1", githubInstallationId: 5001n, status: "disconnected" }),
      makeTokenService(),
      perms,
    );
    const r2 = await disconnected.listForOrganization(CTX, ORG_ID);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.error.code).toBe("M1_GITHUB_NOT_CONNECTED");

    const revokedClient: GitHubRepositoriesClient = {
      listInstallationRepositories: () => Promise.reject(new GitHubInstallationRevokedError()),
      hasBranch: () => Promise.resolve(false),
    };
    const revoked = new RepositoriesService(
      makeDb(),
      makeRepo({ id: "inst-1", githubInstallationId: 5001n, status: "connected" }),
      makeTokenService(),
      perms,
      revokedClient,
    );
    const r3 = await revoked.listForOrganization(CTX, ORG_ID);
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.error.code).toBe("M1_GITHUB_NOT_CONNECTED");
  });

  it("[AC-T-M1-006] maps upstream GitHub errors to UnavailableError and enforces org.view", async () => {
    const denied = new RepositoriesService(
      makeDb(),
      makeRepo(undefined),
      makeTokenService(),
      new PermissionStandIn({ defaultDenyReason: "ROLE_INSUFFICIENT" }),
    );
    await expect(denied.listForOrganization(CTX, ORG_ID)).rejects.toThrow(ForbiddenError);

    const failingClient: GitHubRepositoriesClient = {
      listInstallationRepositories: () => Promise.reject(new UnavailableError("github")),
      hasBranch: () => Promise.resolve(false),
    };
    const service = new RepositoriesService(
      makeDb(),
      makeRepo({ id: "inst-1", githubInstallationId: 5001n, status: "connected" }),
      makeTokenService(),
      new PermissionStandIn({ allow: ["org.view"] }),
      failingClient,
    );
    await expect(
      service.listForOrganization(CTX, "019ae000-0000-7000-8000-000000000201" as OrganizationId),
    ).rejects.toThrow(UnavailableError);
  });
});
