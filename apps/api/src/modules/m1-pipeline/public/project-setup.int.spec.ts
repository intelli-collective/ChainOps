// C-031 contract suite: project-creation wizard steps (ADR-024 rule 6, TST-11).
// Runs against the stand-in and the real service (#156); GitHub and the queue are stubbed.
import { ConfigService } from "@nestjs/config";
import type { GitHubInstallationId, m1, OrganizationId, Tx } from "@chainops/contracts";
import { afterEach, describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  defaultDraft,
  m1Ids,
  ProjectSetupServiceStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import {
  openRollbackTx,
  type RollbackFixture,
  seedTenancy,
} from "../../../../test/support/m5/permission-real.js";
import {
  AuditStandIn,
  PermissionStandIn,
  userCtx,
} from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx as DatabaseTx } from "../../../platform/db/database.service.js";
import type { InstallationTokenService } from "../application/installation-token.service.js";
import { PipelineConfigService } from "../application/pipeline-config.service.js";
import { ProjectSetupServiceImpl } from "../application/project-setup.service.js";
import { RepositoriesService } from "../application/repositories.service.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { PipelineConfigRepository } from "../infra/pipeline-config.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { githubInstallations } from "../infra/tables/github-installations.table.js";
import { grantedRepositories } from "../infra/tables/granted-repositories.table.js";
import { pipelineConfigs } from "../infra/tables/pipeline-configs.table.js";
import { pipelineRuns } from "../infra/tables/pipeline-runs.table.js";
import { repositories } from "../infra/tables/repositories.table.js";

type ProjectSetupService = m1.ProjectSetupService;

const ctx = userCtx(fx.user.pm.id);
// The stand-in ignores the transaction; the real side sets an open rollback transaction.
let tx = {} as Tx;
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

let fixture: RollbackFixture | undefined;

afterEach(async () => {
  await fixture?.rollback();
  fixture = undefined;
  tx = {} as Tx;
});

async function realSetup(config: Record<string, unknown> = {}) {
  fixture = await openRollbackTx();
  const open = fixture.tx;
  tx = open;
  await seedTenancy(open);
  const [installation] = await open
    .insert(githubInstallations)
    .values({
      organizationId: fx.org.chainOpsTeam.id,
      githubInstallationId: 7001n,
      githubAccountLogin: "chainops-team",
      repoAccess: "selected",
      connectedByUserId: fx.user.owner.id,
    })
    .returning();
  const installationId = installation!.id as GitHubInstallationId;
  const github = [
    { githubRepoId: 1n, fullName: "chainops-team/chainvault", defaultBranch: "main" },
    { githubRepoId: 2n, fullName: "chainops-team/experiments", defaultBranch: "develop" },
  ];
  await open.insert(grantedRepositories).values([
    { id: m1Ids.repository, installationId, ...github[0]! },
    { id: m1Ids.repositoryWithoutMain, installationId, ...github[1]! },
  ]);

  const database = {
    db: open,
    withTransaction: <T>(work: (inner: DatabaseTx) => Promise<T>) =>
      open.transaction((inner) => work(inner as DatabaseTx)),
  } as unknown as DatabaseService;
  const settings = new ConfigService({
    CHAINOPS_RUNNER_DEFAULT_NODE: "24",
    CHAINOPS_RUNS_ENABLED: true,
    CHAINOPS_RUNS_PER_ORG_PER_DAY: 0,
    ...config,
  });
  const links = new GithubRepositoriesRepository();
  const audit = new AuditStandIn();
  const jobs: unknown[][] = [];
  const queue = {
    sendInTx: (_tx: Tx, ...job: unknown[]) => {
      jobs.push(job);
      return Promise.resolve(m1Ids.job(1));
    },
  } as unknown as m1.QueueService;
  const service = new ProjectSetupServiceImpl(
    new RepositoriesService(
      database,
      links,
      {
        getApiToken: () => Promise.resolve({ token: "<TOKEN>", expiresAt: "2026-12-13T22:00:00Z" }),
        forgetApiToken: () => undefined,
      } as unknown as InstallationTokenService,
      new PermissionStandIn({ allow: ["org.view"] }),
      {
        listInstallationRepositories: () => Promise.resolve(github),
        hasBranch: (_token, fullName) => Promise.resolve(fullName === "chainops-team/chainvault"),
      },
    ),
    links,
    new PipelineConfigService(new PipelineConfigRepository(), settings),
    new RunsRepository(),
    settings,
    audit,
    queue,
  );
  return { service, audit, jobs, open };
}

projectSetupContract("real", async () => (await realSetup()).service);

describe("ProjectSetupServiceImpl (#156)", () => {
  const link = (service: ProjectSetupService) =>
    service.linkRepositoryInTx(tx, ctx, { projectId, repositoryId: m1Ids.repository });

  it("[M1.3.F01] the first run is manual on main, by the creator, with its audit and job", async () => {
    const { service, audit, jobs, open } = await realSetup();
    await link(service);
    await service.createInitialConfigInTx(tx, ctx, {
      projectId,
      draft: {
        nodeVersion: "22",
        compileCommand: " npx hardhat compile --force ",
        settings: { rootDirectory: "./contracts" },
      },
    });
    const run = await service.createFirstRunInTx(tx, ctx, { projectId });
    if (!run.ok) throw new Error(run.error.code);

    const [config] = await open.select().from(pipelineConfigs);
    expect(config).toMatchObject({
      version: 1,
      nodeVersion: "22",
      rootDirectory: "./contracts",
      installCommand: "npm ci",
      buildCommand: "npx hardhat compile --force",
      testCommand: "npx hardhat test",
    });
    expect(await open.select().from(pipelineRuns)).toMatchObject([
      {
        id: run.value.runId,
        runNumber: 1,
        trigger: "manual",
        branch: "main",
        commitSha: null,
        status: "queued",
        triggeredByUserId: fx.user.pm.id,
        configVersionId: config!.id,
      },
    ]);
    expect(audit.events).toMatchObject([
      { action: "m1.run.started_manually", details: { kind: "first_run", commitSha: null } },
    ]);
    expect(jobs).toMatchObject([
      [
        "m1.execute-run",
        {
          runId: run.value.runId,
          projectId,
          actor: { component: "m1.run-executor", onBehalfOfUserId: fx.user.pm.id },
        },
        { singletonKey: run.value.runId },
      ],
    ]);
  });

  it("[#156] linking keeps the repository ID and refuses a second link", async () => {
    const { service, open } = await realSetup();
    expect((await link(service)).ok).toBe(true);
    const [linked] = await open.select().from(repositories);
    expect(linked).toMatchObject({ id: m1Ids.repository, projectId, status: "connected" });
    expect(await link(service)).toMatchObject({
      ok: false,
      error: { category: "conflict", code: "M1_REPOSITORY_ALREADY_LINKED" },
    });
    const listed = await service.listGrantedRepositories(ctx, fx.org.chainOpsTeam.id);
    expect(listed.ok && listed.value[0]).toMatchObject({
      repositoryId: m1Ids.repository,
      alreadyLinkedProjectId: projectId,
    });
  });

  it("[#156] another organization can't link or check this organization's repository", async () => {
    const { service } = await realSetup();
    const foreign = {
      ...ctx,
      organizationId: "019ae000-0000-7000-8000-000000000299" as OrganizationId,
    };
    const refused = { ok: false, error: { code: "M1_REPOSITORY_NOT_GRANTED" } };
    expect(
      await service.linkRepositoryInTx(tx, foreign, { projectId, repositoryId: m1Ids.repository }),
    ).toMatchObject(refused);
    expect(await service.checkReleaseBranch(foreign, m1Ids.repository)).toMatchObject(refused);
  });

  it.each([
    [{ CHAINOPS_RUNS_ENABLED: false }, 0, "M1_RUNS_DISABLED"],
    [{ CHAINOPS_RUNS_PER_ORG_PER_DAY: 1 }, 1, "M1_QUOTA_EXCEEDED"],
  ])("[ADR-019 r8.2] refuses the first run with %j", async (config, runsToday, code) => {
    const { service, jobs, audit } = await realSetup(config);
    await link(service);
    await service.createInitialConfigInTx(tx, ctx, { projectId, draft: defaultDraft });
    for (let i = 0; i < runsToday; i++) await service.createFirstRunInTx(tx, ctx, { projectId });
    expect(await service.createFirstRunInTx(tx, ctx, { projectId })).toMatchObject({
      ok: false,
      error: { category: "ineligible", code },
    });
    expect(jobs).toHaveLength(runsToday);
    expect(audit.events).toHaveLength(runsToday);
  });

  it("[LATER-M1-001] refuses long, multi-line and unknown settings, and allows 500 characters", async () => {
    const { service } = await realSetup();
    const reasons = async (draft: Partial<m1.PipelineConfigDraft>) => {
      const result = await service.validatePipelineConfig(ctx, { ...defaultDraft, ...draft });
      return result.ok ? [] : result.error.reasons?.map((reason) => reason.code);
    };
    expect(await reasons({ installCommand: "x".repeat(500) })).toEqual([]);
    expect(await reasons({ installCommand: "x".repeat(501) })).toEqual(["installCommand"]);
    expect(await reasons({ testCommand: "npm test\nrm -rf ." })).toEqual(["testCommand"]);
    expect(await reasons({ settings: { other: 1 } })).toEqual(["settings"]);
    for (const rootDirectory of ["", ".", "./", "contracts", "./packages/contracts/", ".hidden"]) {
      expect(await reasons({ settings: { rootDirectory } }), rootDirectory).toEqual([]);
    }
    for (const rootDirectory of ["..", "../x", "a/../b", "/etc", "a b", "$(id)", "-x", "a\\b", 1]) {
      expect(await reasons({ settings: { rootDirectory } }), String(rootDirectory)).toEqual([
        "rootDirectory",
      ]);
    }
  });
});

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
