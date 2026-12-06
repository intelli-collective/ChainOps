// Stand-in for M1's C-031 project-creation wizard steps (TST-10, TST-11; ADR-024 rule 6).
// For M5's createProject tests. In memory only: the `…InTx` methods ignore `tx` and record calls,
// so M5 can assert the order and inputs inside its own transaction.
// ASSUMPTION: linking a repository that another project already uses is not refused here; the
// catalogue has no code for it yet (the wizard shows `alreadyLinkedProjectId` first).
// ASSUMPTION: validation reasons use the field path as `code` until M1 defines field reasons.
import {
  type CallContext,
  type JobId,
  type m1,
  type OrganizationId,
  type PipelineConfigVersionId,
  type ProjectId,
  type RepositoryId,
  type Result,
  type RunId,
  RUNNER_NODE_VERSION_VALUES,
  type Tx,
} from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import { m1Ids } from "./ids.js";

type GrantedRepository = m1.GrantedRepository;
type PipelineConfigDraft = m1.PipelineConfigDraft;
type ProjectSetupService = m1.ProjectSetupService;

export const grantedRepositories: ReadonlyArray<GrantedRepository> = [
  {
    repositoryId: m1Ids.repository,
    fullName: "chainops-team/chainvault",
    defaultBranch: "main",
    mainExists: true,
    alreadyLinkedProjectId: null,
  },
  {
    repositoryId: m1Ids.repositoryWithoutMain,
    fullName: "chainops-team/experiments",
    defaultBranch: "develop",
    mainExists: false,
    alreadyLinkedProjectId: null,
  },
];

export const defaultDraft: PipelineConfigDraft = { nodeVersion: "24", settings: {} };

export type ProjectSetupCall =
  | { method: "linkRepositoryInTx"; projectId: ProjectId; repositoryId: RepositoryId }
  | { method: "createInitialConfigInTx"; projectId: ProjectId; draft: PipelineConfigDraft }
  | { method: "createFirstRunInTx"; projectId: ProjectId };

export interface ProjectSetupOptions {
  /** Repositories granted per organization; default ChainOps Team → the two above. */
  readonly repositories?: ReadonlyMap<OrganizationId, ReadonlyArray<GrantedRepository>>;
}

export class ProjectSetupServiceStandIn implements ProjectSetupService {
  private readonly repositories: ReadonlyMap<OrganizationId, ReadonlyArray<GrantedRepository>>;
  readonly calls: ProjectSetupCall[] = [];

  constructor(options: ProjectSetupOptions = {}) {
    this.repositories =
      options.repositories ?? new Map([[fx.org.chainOpsTeam.id, grantedRepositories]]);
  }

  listGrantedRepositories(
    _ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<Result<ReadonlyArray<GrantedRepository>>> {
    const repositories = this.repositories.get(organizationId);
    return Promise.resolve(
      repositories
        ? ok(repositories)
        : fail(
            "ineligible",
            "M1_GITHUB_NOT_CONNECTED",
            "Connect GitHub for this organization first.",
          ),
    );
  }

  checkReleaseBranch(
    _ctx: CallContext,
    repositoryId: RepositoryId,
  ): Promise<Result<{ readonly mainExists: true; readonly defaultBranch: string }>> {
    const repository = this.find(repositoryId);
    if (!repository) return Promise.resolve(notGranted());
    if (!repository.mainExists) {
      return Promise.resolve(
        fail(
          "ineligible",
          "M1_RELEASE_BRANCH_MISSING",
          "This repository has no `main` branch. ChainOps releases only from `main`.",
        ),
      );
    }
    return Promise.resolve(ok({ mainExists: true, defaultBranch: repository.defaultBranch }));
  }

  validatePipelineConfig(
    _ctx: CallContext,
    draft: PipelineConfigDraft,
  ): Promise<Result<{ readonly valid: true }, string>> {
    if (!(RUNNER_NODE_VERSION_VALUES as ReadonlyArray<string>).includes(draft.nodeVersion)) {
      return Promise.resolve(
        fail("invalidInput", "M1_PIPELINE_CONFIG_INVALID", "Pipeline settings are not valid.", [
          { code: "nodeVersion", message: "Choose Node 22, 24 or 26." },
        ]),
      );
    }
    return Promise.resolve(ok({ valid: true as const }));
  }

  linkRepositoryInTx(
    _tx: Tx,
    _ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly repositoryId: RepositoryId },
  ): Promise<Result<void>> {
    if (!this.find(input.repositoryId)) return Promise.resolve(notGranted());
    this.calls.push({ method: "linkRepositoryInTx", ...input });
    return Promise.resolve(ok(undefined));
  }

  createInitialConfigInTx(
    _tx: Tx,
    _ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly draft: PipelineConfigDraft },
  ): Promise<Result<{ readonly configVersionId: PipelineConfigVersionId }>> {
    this.calls.push({ method: "createInitialConfigInTx", ...input });
    return Promise.resolve(ok({ configVersionId: m1Ids.configV1 }));
  }

  /** Run #1 on `main`, trigger Manual; the job is enqueued in the caller's transaction. */
  createFirstRunInTx(
    _tx: Tx,
    _ctx: CallContext,
    input: { readonly projectId: ProjectId },
  ): Promise<Result<{ readonly runId: RunId; readonly runNumber: number; readonly jobId: JobId }>> {
    this.calls.push({ method: "createFirstRunInTx", ...input });
    return Promise.resolve(ok({ runId: m1Ids.firstRun, runNumber: 1, jobId: m1Ids.job(1) }));
  }

  private find(repositoryId: RepositoryId): GrantedRepository | undefined {
    for (const repositories of this.repositories.values()) {
      const found = repositories.find((r) => r.repositoryId === repositoryId);
      if (found) return found;
    }
    return undefined;
  }
}

function notGranted(): Result<never> {
  return fail(
    "notFound",
    "M1_REPOSITORY_NOT_GRANTED",
    "ChainOps can't access this repository. Grant access in GitHub.",
  );
}
