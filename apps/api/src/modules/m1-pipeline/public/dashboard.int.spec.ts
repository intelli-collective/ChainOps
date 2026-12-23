// C-034 contract test: M1 dashboard section (ADR-027 rule 6.1, TST-11; ticket #178 via #294).
// Real facade on a rollback transaction; the seed is never committed.
import type { GitHubInstallationId, ProjectId } from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { seedRun128 } from "../../../../test/support/m1/runs.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import { m1Ids } from "../../../../test/support/stand-ins/m1/index.js";
import { STAND_IN_CORRELATION_ID, userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { repositories } from "../infra/tables/repositories.table.js";
import { DASHBOARD_RUN_LIMIT, PipelineDashboardFacade } from "./dashboard.facade.js";
import { GitHubStatusFacade } from "./github-status.facade.js";

const ctx = userCtx(fx.user.pm.id);
const projectId = fx.project.chainVault.id;
/** A project with no runs and no repository (same UUIDv7 layout as the fixtures). */
const newProjectId = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const lastRunNumber = 134;

let rollbackFixture: RollbackFixture | undefined;

function facade(): PipelineDashboardFacade {
  const tx = rollbackFixture?.tx;
  if (!tx) throw new Error("Rollback transaction not open");
  const db = {
    withTransaction: <T>(op: (t: Tx) => Promise<T>) => op(tx),
  } as unknown as DatabaseService;
  const github = new GitHubStatusFacade(db, new GithubRepositoriesRepository());
  return new PipelineDashboardFacade(db, new RunsRepository(), github);
}

beforeAll(async () => {
  rollbackFixture = await openRollbackTx();
  const tx = rollbackFixture.tx;
  await seedTenancy(tx);
  await seedRun128(tx);
  // Runs 129…134: seven runs in all, so the cap of five matters.
  await tx.insert(pipelineRuns).values(
    Array.from({ length: lastRunNumber - 128 }, (_, index) => ({
      projectId,
      runNumber: 129 + index,
      trigger: "manual" as const,
      triggeredByUserId: fx.user.developer.id,
      branch: "main",
      configVersionId: m1Ids.configV1,
      correlationId: STAND_IN_CORRELATION_ID,
    })),
  );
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
    projectId,
    installationId: installation!.id as GitHubInstallationId,
    githubRepoId: 8888n,
    fullName: "chainops-team/chainvault",
    defaultBranch: "main",
    status: "connected",
  });
});

afterAll(async () => {
  await rollbackFixture?.rollback();
});

describe("PipelineDashboardFacade (C-034, real)", () => {
  it("[AC-T-M1-040] [C-034] returns the latest five runs, newest first", async () => {
    const summary = await facade().getDashboardSummary(ctx, projectId);
    expect(DASHBOARD_RUN_LIMIT).toBe(5);
    expect(summary.latestRuns.map((run) => run.runNumber)).toEqual([134, 133, 132, 131, 130]);
    expect(summary.latestRuns[0]).toMatchObject({ projectId, branch: "main", status: "queued" });
  });

  it("[AC-T-M1-040] [C-034] carries the repository source status", async () => {
    const summary = await facade().getDashboardSummary(ctx, projectId);
    expect(summary.source).toMatchObject({
      repoFullName: "chainops-team/chainvault",
      releaseBranch: "main",
      status: "connected",
    });
  });

  it("[AC-T-M1-040] [C-034] a new project has no runs and no source, not an error", async () => {
    const summary = await facade().getDashboardSummary(ctx, newProjectId);
    expect(summary).toEqual({ latestRuns: [], source: null });
  });

  it("[AC-T-M1-040] [C-034] never returns another project's runs", async () => {
    const summary = await facade().getDashboardSummary(ctx, newProjectId);
    expect(summary.latestRuns.some((run) => run.projectId === projectId)).toBe(false);
  });
});
