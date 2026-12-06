// C-032 contract suite: GitHub connection status reads (ADR-026 rule 11.5, TST-11).
// Runs against the stand-in now; the real side is added by the M1 GitHub status ticket.
import type { m1, OrganizationId } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { GitHubStatusServiceStandIn } from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type GitHubStatusService = m1.GitHubStatusService;

const ctx = userCtx(fx.user.owner.id);
const otherOrg = "019ae000-0000-7000-8000-000000000299" as OrganizationId;

const githubStatusContract = defineContractSuite<GitHubStatusService>(
  "GitHubStatusService",
  (github) => {
    it("[C-032] returns the project's repository and release branch main", async () => {
      const result = await github().getProjectSourceStatus(ctx, fx.project.chainVault.id);
      expect(result).toMatchObject({ ok: true, value: { releaseBranch: "main" } });
    });

    it("[C-032] returns a connected installation for the organization", async () => {
      const status = await github().getOrgInstallation(ctx, fx.org.chainOpsTeam.id);
      expect(status.status).toBe("connected");
      expect(status.installationId).not.toBeNull();
    });

    it("[C-032] an organization without an installation is not_connected", async () => {
      expect(await github().getOrgInstallation(ctx, otherOrg)).toMatchObject({
        status: "not_connected",
        installationId: null,
      });
    });
  },
);

githubStatusContract("stand-in", () => new GitHubStatusServiceStandIn());
