// C-031 contract suite: project-creation wizard steps (ADR-024 rule 6, TST-11).
// Runs against the stand-in now; the real side is added by the M1 wizard ticket.
import type { m1, OrganizationId, Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  defaultDraft,
  m1Ids,
  ProjectSetupServiceStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type ProjectSetupService = m1.ProjectSetupService;

const ctx = userCtx(fx.user.pm.id);
// The stand-in ignores the transaction; the real side runs inside withRollbackTx.
const tx = {} as Tx;
const projectId = fx.project.chainVault.id;

const projectSetupContract = defineContractSuite<ProjectSetupService>(
  "ProjectSetupService",
  (setup) => {
    it("[C-031] lists the repositories granted to the installation", async () => {
      const result = await setup().listGrantedRepositories(ctx, fx.org.chainOpsTeam.id);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.value.map((r) => r.repositoryId)).toContain(m1Ids.repository);
    });

    it("[C-031] an organization without GitHub gets M1_GITHUB_NOT_CONNECTED", async () => {
      const other = "019ae000-0000-7000-8000-000000000299" as OrganizationId;
      expect(await setup().listGrantedRepositories(ctx, other)).toMatchObject({
        ok: false,
        error: { category: "ineligible", code: "M1_GITHUB_NOT_CONNECTED" },
      });
    });

    it("[C-031] accepts a repository with a main branch", async () => {
      expect(await setup().checkReleaseBranch(ctx, m1Ids.repository)).toMatchObject({
        ok: true,
        value: { mainExists: true },
      });
    });

    it("[C-031] blocks a repository without main (M1_RELEASE_BRANCH_MISSING)", async () => {
      expect(await setup().checkReleaseBranch(ctx, m1Ids.repositoryWithoutMain)).toMatchObject({
        ok: false,
        error: { category: "ineligible", code: "M1_RELEASE_BRANCH_MISSING" },
      });
    });

    it("[C-031] a repository outside the grant is M1_REPOSITORY_NOT_GRANTED", async () => {
      expect(await setup().checkReleaseBranch(ctx, m1Ids.unknownRepository)).toMatchObject({
        ok: false,
        error: { category: "notFound", code: "M1_REPOSITORY_NOT_GRANTED" },
      });
    });

    it("[C-031] validates the pipeline draft", async () => {
      expect(await setup().validatePipelineConfig(ctx, defaultDraft)).toEqual({
        ok: true,
        value: { valid: true },
      });
      const bad = { ...defaultDraft, nodeVersion: "18" } as unknown as m1.PipelineConfigDraft;
      expect(await setup().validatePipelineConfig(ctx, bad)).toMatchObject({
        ok: false,
        error: { category: "invalidInput", code: "M1_PIPELINE_CONFIG_INVALID" },
      });
    });

    it("[C-031] links, saves config v1 and creates run #1 inside the caller's transaction", async () => {
      const service = setup();
      const repositoryId = m1Ids.repository;
      expect(await service.linkRepositoryInTx(tx, ctx, { projectId, repositoryId })).toEqual({
        ok: true,
        value: undefined,
      });
      const config = await service.createInitialConfigInTx(tx, ctx, {
        projectId,
        draft: defaultDraft,
      });
      expect(config.ok).toBe(true);
      const run = await service.createFirstRunInTx(tx, ctx, { projectId });
      expect(run).toMatchObject({ ok: true, value: { runNumber: 1 } });
    });
  },
);

projectSetupContract("stand-in", () => new ProjectSetupServiceStandIn());

it("[C-031] stand-in records the in-transaction steps in order", async () => {
  const setup = new ProjectSetupServiceStandIn();
  await setup.linkRepositoryInTx(tx, ctx, { projectId, repositoryId: m1Ids.repository });
  await setup.createInitialConfigInTx(tx, ctx, { projectId, draft: defaultDraft });
  await setup.createFirstRunInTx(tx, ctx, { projectId });
  expect(setup.calls.map((call) => call.method)).toEqual([
    "linkRepositoryInTx",
    "createInitialConfigInTx",
    "createFirstRunInTx",
  ]);
});
