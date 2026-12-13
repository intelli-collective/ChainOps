// @provider m1
// @consumers m5 (createProject)
// C-031 project-creation wizard steps (contracts.d.ts §11; ADR-024 rule 6).
import type {
  CallContext,
  JobId,
  OrganizationId,
  PipelineConfigVersionId,
  ProjectId,
  RepositoryId,
  Result,
  RunId,
  RunnerNodeVersion,
  Tx,
} from "../common/index.js";
import type { ErrorCode } from "../errors/index.js";

export interface GrantedRepository {
  readonly repositoryId: RepositoryId;
  readonly fullName: string;
  readonly defaultBranch: string;
  readonly mainExists: boolean;
  readonly alreadyLinkedProjectId: ProjectId | null;
}
/** Draft pipeline settings collected by the wizard. `settings` is opaque here; M1 reads `rootDirectory` (#156). */
export interface PipelineConfigDraft {
  readonly nodeVersion: RunnerNodeVersion;
  readonly installCommand?: string;
  readonly compileCommand?: string;
  readonly testCommand?: string;
  readonly settings: Readonly<Record<string, unknown>>;
}
export interface FieldError {
  readonly path: string;
  readonly code: ErrorCode;
  readonly message: string;
}

/**
 * C-031 — Project-creation wizard steps (no writes) and in-transaction writes (ADR-024 rule 6).
 * @provider m1  @consumers m5 (createProject)
 * @mode reads: sync; `…InTx`: sync inside M5's createProject transaction. `createFirstRunInTx` enqueues
 *   `m1.execute-run` in the same transaction.
 */
export interface ProjectSetupService {
  listGrantedRepositories(
    ctx: CallContext,
    organizationId: OrganizationId,
  ): Promise<Result<ReadonlyArray<GrantedRepository>>>;
  /** Errors: M1_RELEASE_BRANCH_MISSING (ineligible), M1_REPOSITORY_NOT_GRANTED (notFound). */
  checkReleaseBranch(
    ctx: CallContext,
    repositoryId: RepositoryId,
  ): Promise<Result<{ readonly mainExists: true; readonly defaultBranch: string }>>;
  validatePipelineConfig(
    ctx: CallContext,
    draft: PipelineConfigDraft,
  ): Promise<Result<{ readonly valid: true }, string>>;
  /** Errors: M1_REPOSITORY_NOT_GRANTED (notFound), M1_REPOSITORY_ALREADY_LINKED (conflict). */
  linkRepositoryInTx(
    tx: Tx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly repositoryId: RepositoryId },
  ): Promise<Result<void>>;
  createInitialConfigInTx(
    tx: Tx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly draft: PipelineConfigDraft },
  ): Promise<Result<{ readonly configVersionId: PipelineConfigVersionId }>>;
  /**
   * Branch `main`, trigger Manual, triggered by the creator; commit resolved at checkout (ADR-024 L4).
   * Errors: M1_RUNS_DISABLED, M1_QUOTA_EXCEEDED (ineligible).
   */
  createFirstRunInTx(
    tx: Tx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId },
  ): Promise<Result<{ readonly runId: RunId; readonly runNumber: number; readonly jobId: JobId }>>;
}
