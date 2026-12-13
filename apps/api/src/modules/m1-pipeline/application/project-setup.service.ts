// M1's steps of the project-creation wizard (C-031, ADR-024 rule 6, M1.3.F01, #156).
// The reads may call GitHub and run before M5's transaction; the `…InTx` steps only touch the
// database (BE-12). A returned failure or a throw makes M5 roll the whole creation back.
import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type Actor,
  type CallContext,
  type JobId,
  m1,
  m5,
  type OrganizationId,
  type PipelineConfigVersionId,
  type ProjectId,
  type Reason,
  type RepositoryId,
  type Result,
  RUNNER_NODE_VERSION_VALUES,
  type RunId,
  type Tx as ContractTx,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { GithubRepositoriesRepository } from "../infra/github-repositories.repository.js";
import { RunsRepository } from "../infra/runs.repository.js";
import { PipelineConfigService } from "./pipeline-config.service.js";
import { notGranted, RepositoriesService } from "./repositories.service.js";

/** ASSUMPTION: 500 characters per command (LATER-M1-001 recommended option). */
export const COMMAND_MAX_LENGTH = 500;

/**
 * The one key M1 reads from the draft's `settings`. ASSUMPTION (LATER-M1-001): a relative path of
 * plain folder names, at most 200 characters; widen the pattern if a real repository needs more.
 */
const ROOT_DIRECTORY = /^(?:\.\/?|(?:\.\/)?[\w.][\w.-]*(?:\/[\w.][\w.-]*)*\/?)$/;
const ROOT_DIRECTORY_MAX_LENGTH = 200;

function rootDirectoryProblem(value: unknown): string | undefined {
  const path = typeof value === "string" ? value.trim() : undefined;
  if (path === "") return undefined;
  return path !== undefined &&
    path.length <= ROOT_DIRECTORY_MAX_LENGTH &&
    ROOT_DIRECTORY.test(path) &&
    !path.split("/").includes("..")
    ? undefined
    : "Root directory: use a folder inside the repository, for example ./contracts.";
}

const COMMANDS = [
  ["installCommand", "Install command"],
  ["compileCommand", "Compile command"],
  ["testCommand", "Test command"],
] as const;

type UserProjectContext = CallContext & {
  readonly projectId: ProjectId;
  readonly actor: Extract<Actor, { kind: "user" }>;
};

@Injectable()
export class ProjectSetupServiceImpl implements m1.ProjectSetupService {
  constructor(
    private readonly repositories: RepositoriesService,
    private readonly links: GithubRepositoriesRepository,
    private readonly configurations: PipelineConfigService,
    private readonly runs: RunsRepository,
    private readonly config: ConfigService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
  ) {}

  async listGrantedRepositories(
    ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<Result<ReadonlyArray<m1.GrantedRepository>>> {
    const listed = await this.repositories.listForOrganization(ctx, organizationId);
    if (!listed.ok) return listed;
    return ok(
      listed.value.map(
        ({ repositoryId, fullName, defaultBranch, mainExists, alreadyLinkedProjectId }) => ({
          repositoryId,
          fullName,
          defaultBranch,
          mainExists,
          alreadyLinkedProjectId,
        }),
      ),
    );
  }

  checkReleaseBranch(
    ctx: CallContext,
    repositoryId: RepositoryId,
  ): Promise<Result<{ readonly mainExists: true; readonly defaultBranch: string }>> {
    return this.repositories.checkReleaseBranch(ctx, repositoryId);
  }

  validatePipelineConfig(
    _ctx: CallContext,
    draft: m1.PipelineConfigDraft,
  ): Promise<Result<{ readonly valid: true }, string>> {
    // ASSUMPTION: the reason code is the field name (the C-031 stand-in does the same); C-031
    // defines no field reason codes yet.
    const reasons: Reason<string>[] = [];
    if (!RUNNER_NODE_VERSION_VALUES.includes(draft.nodeVersion)) {
      reasons.push({ code: "nodeVersion", message: "Choose Node 22, 24 or 26." });
    }
    for (const [field, label] of COMMANDS) {
      const command = draft[field]?.trim() ?? "";
      if (command.length > COMMAND_MAX_LENGTH) {
        reasons.push({
          code: field,
          message: `${label}: use at most ${COMMAND_MAX_LENGTH} characters.`,
        });
      }
      if (/\p{Cc}/u.test(command)) {
        reasons.push({ code: field, message: `${label}: use one line of plain text.` });
      }
    }
    const { rootDirectory, ...unknownSettings } = draft.settings;
    const rootProblem =
      rootDirectory === undefined ? undefined : rootDirectoryProblem(rootDirectory);
    if (rootProblem) reasons.push({ code: "rootDirectory", message: rootProblem });
    // Refuse keys M1 does not know, so nothing the user sent is dropped silently.
    if (Object.keys(unknownSettings).length > 0) {
      reasons.push({ code: "settings", message: "Extra pipeline settings are not supported yet." });
    }
    return Promise.resolve(
      reasons.length > 0
        ? fail(
            "invalidInput",
            "M1_PIPELINE_CONFIG_INVALID",
            "Pipeline settings are not valid.",
            reasons,
          )
        : ok({ valid: true as const }),
    );
  }

  async linkRepositoryInTx(
    tx: ContractTx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly repositoryId: RepositoryId },
  ): Promise<Result<void>> {
    const outcome = await this.links.linkGrantedInTx(
      tx as Tx,
      ctx.organizationId,
      input.projectId,
      input.repositoryId,
    );
    if (outcome === "not_granted") return notGranted();
    if (outcome === "already_linked") {
      return fail(
        "conflict",
        "M1_REPOSITORY_ALREADY_LINKED",
        "This repository is already linked to another project.",
      );
    }
    return ok(undefined);
  }

  async createInitialConfigInTx(
    tx: ContractTx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly draft: m1.PipelineConfigDraft },
  ): Promise<Result<{ readonly configVersionId: PipelineConfigVersionId }>> {
    const { nodeVersion, installCommand, compileCommand, testCommand } = input.draft;
    const install = installCommand?.trim();
    const build = compileCommand?.trim();
    const test = testCommand?.trim();
    const { rootDirectory } = input.draft.settings;
    const root = typeof rootDirectory === "string" ? rootDirectory.trim() : undefined;
    const saved = await this.configurations.createDefaultInTx(
      tx as Tx,
      asProjectUser(ctx, input.projectId),
      {
        nodeVersion,
        ...(root ? { rootDirectory: root } : {}),
        ...(install ? { installCommand: install } : {}),
        ...(build ? { buildCommand: build } : {}),
        ...(test ? { testCommand: test } : {}),
      },
    );
    return saved.ok ? ok({ configVersionId: saved.value.id }) : saved;
  }

  async createFirstRunInTx(
    tx: ContractTx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId },
  ): Promise<Result<{ readonly runId: RunId; readonly runNumber: number; readonly jobId: JobId }>> {
    const databaseTx = tx as Tx;
    const projectCtx = asProjectUser(ctx, input.projectId);
    const { userId } = projectCtx.actor;

    // ASSUMPTION: the kill switch and the daily quota also refuse a first run, so no project is
    // created (ADR-024 rule 6.2: the project with its first run queued, or nothing). If the lead
    // wants a project without a run instead, M5's createProject result has to change too.
    if (!this.config.getOrThrow<boolean>("CHAINOPS_RUNS_ENABLED")) {
      return fail("ineligible", "M1_RUNS_DISABLED", "New runs are paused on this instance.");
    }
    const limit = this.config.getOrThrow<number>("CHAINOPS_RUNS_PER_ORG_PER_DAY");
    if (limit > 0 && (await this.runs.countOrgRunsTodayInTx(databaseTx, projectCtx)) >= limit) {
      return fail(
        "ineligible",
        "M1_QUOTA_EXCEEDED",
        "Daily run limit reached for this organization.",
      );
    }

    const configuration = await this.configurations.findLatestInTx(databaseTx, projectCtx);
    if (!configuration) throw new UnavailableError("database");
    const run = await this.runs.insertManualInTx(databaseTx, projectCtx, {
      branch: "main",
      configVersionId: configuration.id,
      triggeredByUserId: userId,
    });
    if (!run) throw new UnavailableError("database");

    await this.audit.recordInTx(tx, projectCtx, {
      action: "m1.run.started_manually",
      resource: { type: "run", id: run.id },
      organizationId: ctx.organizationId,
      projectId: input.projectId,
      details: {
        runId: run.id,
        runNumber: run.runNumber,
        branch: "main",
        commitSha: null,
        kind: "first_run",
      },
      detailsSchemaVersion: 1,
    });
    const jobId = await this.queue.sendInTx(
      tx,
      "m1.execute-run",
      {
        v: 1,
        correlationId: ctx.correlationId,
        actor: { kind: "system", component: "m1.run-executor", onBehalfOfUserId: userId },
        orgId: ctx.organizationId,
        projectId: input.projectId,
        runId: run.id,
      },
      { singletonKey: run.id },
    );
    return ok({ runId: run.id, runNumber: run.runNumber, jobId });
  }
}

/** Only a person creates a project (Permission-Catalogue `project.create`). */
function asProjectUser(ctx: CallContext, projectId: ProjectId): UserProjectContext {
  if (ctx.actor.kind !== "user") throw new ForbiddenError("ROLE_INSUFFICIENT");
  return { ...ctx, actor: ctx.actor, projectId };
}
