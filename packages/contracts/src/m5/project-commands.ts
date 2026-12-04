// @provider m5
// @consumers web (HTTP); m5 orchestrates m1, m2, m3, m4 lifecycle hooks
// C-027…C-031 project and organization commands (contracts.d.ts §16; ADR-024, ADR-027).
import type {
  CallContext,
  InvitationId,
  OrganizationId,
  ProjectId,
  ProjectRole,
  RepositoryId,
  RequestKey,
  Result,
  RunId,
  UserId,
} from "../common/index.js";
import type { PipelineConfigDraft } from "../m1/project-setup.js";

export interface InvitationDraft {
  readonly email: string;
  readonly role: ProjectRole;
}
export interface CreateProjectInput {
  readonly organizationId: OrganizationId;
  readonly name: string;
  readonly description?: string;
  readonly repositoryId: RepositoryId;
  readonly pipelineConfig: PipelineConfigDraft;
  readonly invitations: ReadonlyArray<InvitationDraft>;
  readonly requestKey: RequestKey;
}
export interface CreateProjectResult {
  readonly projectId: ProjectId;
  readonly firstRunId: RunId;
  readonly firstRunNumber: number;
  readonly invitationIds: ReadonlyArray<InvitationId>;
}

/**
 * C-027 (archive/restore) / C-028 (project delete) / C-029 (org delete, transfer) / C-031 (createProject) — M5 lifecycle commands. Each is ONE transaction that calls the other modules' `…InTx`
 * hooks and enqueues follow-up jobs in the same transaction (ADR-024).
 * @provider m5  @consumers web (HTTP); internal orchestration of m1, m2, m3, m4 hooks
 * @mode sync; side effects that touch Docker or watcher loops run later as jobs.
 */
export interface ProjectLifecycleCommands {
  createProject(ctx: CallContext, input: CreateProjectInput): Promise<Result<CreateProjectResult>>;
  archiveProject(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly requestKey: RequestKey },
  ): Promise<Result<{ readonly cancelledQueuedRunIds: ReadonlyArray<RunId> }>>;
  restoreProject(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly requestKey: RequestKey },
  ): Promise<Result<void>>;
  /** Archived only; typed confirmation = project name. */
  deleteProject(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly confirmationText: string },
  ): Promise<Result<void>>;
  /** Owner only; typed confirmation = organization name. */
  deleteOrganization(
    ctx: CallContext,
    input: { readonly organizationId: OrganizationId; readonly confirmationText: string },
  ): Promise<Result<{ readonly archivedProjectIds: ReadonlyArray<ProjectId> }>>;
  transferOwnership(
    ctx: CallContext,
    input: { readonly organizationId: OrganizationId; readonly newOwnerUserId: UserId },
  ): Promise<Result<void>>;
}

/**
 * C-030 — Membership commands (ADR-027 rule 4). Sole-PM check with row lock inside the transaction.
 * @provider m5  @consumers web (HTTP); calls MonitoringMemberHooks.removeRecipientInTx
 * @mode sync.
 */
export interface MembershipCommands {
  removeProjectMember(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId },
  ): Promise<Result<void>>;
  removeOrgMember(
    ctx: CallContext,
    input: { readonly organizationId: OrganizationId; readonly userId: UserId },
  ): Promise<Result<void>>;
  leaveOrganization(
    ctx: CallContext,
    input: { readonly organizationId: OrganizationId },
  ): Promise<Result<void>>;
  changeProjectRole(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId; readonly role: ProjectRole },
  ): Promise<Result<void>>;
  /** PM only; listed users must be current project Developers (M5_APPROVER_NOT_DEVELOPER). */
  setRunApprovers(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userIds: ReadonlyArray<UserId> },
  ): Promise<Result<void>>;
  setSelfApproval(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly allow: boolean },
  ): Promise<Result<void>>;
}
