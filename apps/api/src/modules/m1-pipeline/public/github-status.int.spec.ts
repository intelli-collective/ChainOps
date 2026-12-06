// C-032 contract suite: GitHub connection status reads (ADR-026 rule 11.5, TST-11).
// Runs against both the stand-in and the real GitHubStatusFacade.
import type { GitHubInstallationId, m1, OrganizationId, ProjectId } from "@chainops/contracts";
import { afterAll, beforeAll, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { GitHubStatusServiceStandIn } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { GitHubStatusFacade } from "./github-status.facade.js";

type GitHubStatusService = m1.GitHubStatusService;

const ctx = userCtx(fx.user.owner.id);
const otherOrg = "019ae000-0000-7000-8000-000000000299" as OrganizationId;
const missingProject = "019ae000-0000-7000-8000-000000000399" as ProjectId;

const githubStatusContract = defineContractSuite<GitHubStatusService>(
  "GitHubStatusService",
  (github) => {
    it("[AC-T-M1-006] [C-032] returns the project's repository and release branch main", async () => {
      const result = await github().getProjectSourceStatus(ctx, fx.project.chainVault.id);
      expect(result).toMatchObject({ ok: true, value: { releaseBranch: "main" } });
    });

    it("[AC-T-M1-006] [C-032] returns PLATFORM_NOT_FOUND for an unknown project", async () => {
      const result = await github().getProjectSourceStatus(ctx, missingProject);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error.code).toBe("PLATFORM_NOT_FOUND");
    });

    it("[AC-T-M1-006] [C-032] returns a connected installation for the organization", async () => {
      const status = await github().getOrgInstallation(ctx, fx.org.chainOpsTeam.id);
      expect(status.status).toBe("connected");
      expect(status.installationId).not.toBeNull();
    });

    it("[AC-T-M1-006] [C-032] an organization without an installation is not_connected", async () => {
      expect(await github().getOrgInstallation(ctx, otherOrg)).toMatchObject({
        status: "not_connected",
        installationId: null,
      });
    });
  },
);

githubStatusContract("stand-in", () => new GitHubStatusServiceStandIn());

let rollbackFixture: RollbackFixture | undefined;

beforeAll(async () => {
  rollbackFixture = await openRollbackTx();
  const tx = rollbackFixture.tx;
  await seedTenancy(tx);
  const [installation] = await tx
    .insert(githubInstallations)
    .values({
      organizationId: fx.org.chainOpsTeam.id,
      githubInstallationId: 7777n,
      githubAccountLogin: "chainops-team",
      repoAccess: "selected",
      status: "connected",
      connectedByUserId: fx.user.owner.id,
    })
    .returning();
  await tx.insert(repositories).values({
    projectId: fx.project.chainVault.id,
    installationId: installation!.id as GitHubInstallationId,
    githubRepoId: 8888n,
    fullName: "chainops-team/chainvault",
    defaultBranch: "develop",
    status: "disconnected",
    lastError: "Installation access to this repository was revoked.",
  });
});

afterAll(async () => {
  await rollbackFixture?.rollback();
});

githubStatusContract("real", () => {
  const tx = rollbackFixture?.tx;
  if (!tx) throw new Error("Rollback transaction not open");
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  return new GitHubStatusFacade(db, new GithubRepositoriesRepository());
});

it("[AC-T-M1-006] real facade reports disconnected repository status and lastError when access is revoked", async () => {
  const tx = rollbackFixture?.tx;
  if (!tx) throw new Error("Rollback transaction not open");
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const facade = new GitHubStatusFacade(db, new GithubRepositoriesRepository());
  const res = await facade.getProjectSourceStatus(ctx, fx.project.chainVault.id);
  expect(res).toMatchObject({
    ok: true,
    value: {
      defaultBranch: "develop",
      releaseBranch: "main",
      status: "disconnected",
      lastError: "Installation access to this repository was revoked.",
      installationStatus: "connected",
    },
  });
});
