// @provider m5
// @consumers m1, m2, m3, m4, m5
// C-004 audit service (contracts.d.ts §6; ADR-021, ADR-028). The action list itself is
// `AUDIT_ACTION_VALUES` in common/enums.ts (T-P-005); the spec checks both stay equal.
import type {
  Actor,
  Address,
  AlertId,
  AlertRuleId,
  ArtifactId,
  AuditAction,
  AuditEventId,
  BlockNumberString,
  CallContext,
  ChainId,
  CommitSha,
  CorrelationId,
  DeploymentAttemptId,
  DeploymentFailureReason,
  EnvironmentId,
  FindingId,
  FindingSeverity,
  GitHubInstallationId,
  InvitationId,
  IsoUtcString,
  Network,
  OrganizationId,
  OrgRole,
  PipelineConfigVersionId,
  PolicyVersionId,
  ProjectId,
  ProjectRole,
  RegistryEntryId,
  RepositoryId,
  ResourceRef,
  RunId,
  Sha256Hex,
  Tx,
  TxHash,
  Uint64String,
  UserId,
  WatcherId,
  WeiString,
} from "../common/index.js";
import type {
  BlockedBeforeSigningDetail,
  GateDenialReason,
  PermissionDenyReason,
  SignerRefusalCode,
} from "../errors/index.js";

/** Audit actor as stored (ADR-028 rule 2.1). Same shape as `Actor` (see Conflicts C-1). */
export type AuditActor = Actor;

interface RunRefDetails {
  readonly runId: RunId;
  readonly runNumber: number;
}

/** Typed `details` per audit action (ADR-028 rule 2, ADR-021 rule 2.3). `schemaVersion` is in the envelope. */
export interface AuditDetailsByAction {
  "m1.github.connected": {
    readonly installationId: GitHubInstallationId;
    readonly accountLogin: string;
    readonly repositoryIds: ReadonlyArray<RepositoryId>;
  };
  "m1.github.disconnected": {
    readonly installationId: GitHubInstallationId;
    readonly cause: "uninstalled" | "repository_access_removed" | "org_deleted";
    readonly repositoryIds: ReadonlyArray<RepositoryId>;
  };
  "m1.pipeline_config.changed": {
    readonly configVersionId: PipelineConfigVersionId;
    readonly configVersion: number;
    readonly changedFields: ReadonlyArray<string>;
    readonly buildVariableNamesChanged: ReadonlyArray<string>;
  };
  "m1.run.started_manually": RunRefDetails & {
    readonly branch: string;
    readonly commitSha: CommitSha | null;
    readonly kind: "manual" | "rerun" | "first_run";
    readonly rerunOfRunId?: RunId;
  };
  "m1.run.cancelled": RunRefDetails & {
    readonly reason: "user" | "project_archived";
    readonly statusAtCancel: "queued" | "running";
  };
  "m1.environment.created": {
    readonly environmentId: EnvironmentId;
    readonly name: string;
    readonly network: Network;
    readonly chainId: ChainId;
  };
  "m1.environment.changed": {
    readonly environmentId: EnvironmentId;
    readonly changedFields: ReadonlyArray<string>;
  };
  "m1.wallet.key_replaced": {
    readonly environmentId: EnvironmentId;
    readonly oldAddress: Address;
    readonly newAddress: Address;
    readonly newWalletGeneration: number;
  };
  "m1.signer.transaction_signed": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly environmentId: EnvironmentId;
    readonly chainId: ChainId;
    readonly txHash: TxHash;
    readonly from: Address;
    readonly nonce: Uint64String;
  };
  "m1.signer.signing_refused": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly environmentId: EnvironmentId;
    readonly reason: SignerRefusalCode;
    readonly gateDenialReasons: ReadonlyArray<GateDenialReason>;
  };
  "m2.deployment.requested": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly runId: RunId;
    readonly artifactId: ArtifactId;
    readonly artifactSha256: Sha256Hex;
    readonly environmentId: EnvironmentId;
    readonly network: Network;
    readonly contractName: string;
    readonly valueWei: WeiString;
  };
  "m2.deployment.submitted": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly txHash: TxHash;
    readonly nonce: Uint64String;
    readonly network: Network;
  };
  "m2.deployment.confirmed": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly txHash: TxHash;
    readonly contractAddress: Address;
    readonly blockNumber: BlockNumberString;
    readonly confirmations: number;
  };
  "m2.deployment.failed": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly failureReason: DeploymentFailureReason;
    readonly detailCode?: BlockedBeforeSigningDetail;
    readonly txHash?: TxHash;
  };
  "m3.watcher.added": {
    readonly watcherId: WatcherId;
    readonly registryEntryId: RegistryEntryId;
    readonly network: Network;
    readonly contractAddress: Address;
    readonly source: "manual" | "deployment_handoff";
  };
  "m3.watcher.removed": {
    readonly watcherId: WatcherId;
    readonly registryEntryId: RegistryEntryId;
  };
  /** † PROPOSED (default): confirmations/poll interval edits and subscription toggles (LATER-M3-007). */
  "m3.watcher.settings_changed": {
    readonly watcherId: WatcherId;
    readonly change:
      | "confirmations_changed"
      | "poll_interval_changed"
      | "subscription_added"
      | "subscription_enabled"
      | "subscription_disabled";
    readonly changedFields: ReadonlyArray<string>;
  };
  "m3.alert_rule.changed": {
    readonly ruleId: AlertRuleId;
    readonly change: "created" | "edited" | "enabled" | "disabled";
    readonly ruleVersion: number;
    readonly changedFields: ReadonlyArray<string>;
  };
  "m3.alert.acknowledged": { readonly alertId: AlertId; readonly ruleId: AlertRuleId };
  "m3.alert.resolved": { readonly alertId: AlertId; readonly ruleId: AlertRuleId };
  "m3.alert.reopened": { readonly alertId: AlertId; readonly ruleId: AlertRuleId };
  "m4.policy.changed": {
    readonly policyVersionId: PolicyVersionId;
    readonly policyVersion: number;
    readonly previousVersion: number | null;
    readonly changedRules: ReadonlyArray<string>;
  };
  "m4.policy.human_approval_changed": {
    readonly policyVersionId: PolicyVersionId;
    readonly policyVersion: number;
    readonly from: boolean;
    readonly to: boolean;
  };
  "m4.policy.pending_reevaluated": {
    readonly policyVersionId: PolicyVersionId;
    readonly policyVersion: number;
    readonly reevaluatedRunIds: ReadonlyArray<RunId>;
    readonly newlyBlockedRunIds: ReadonlyArray<RunId>;
  };
  "m4.run.approved": RunRefDetails & {
    readonly source: "human";
    readonly isSelfApproval: boolean;
    readonly previousState: "pending_approval" | "approved_system";
    readonly policyVersion: number;
    readonly note?: string;
  };
  "m4.run.rejected": RunRefDetails & {
    readonly source: "human";
    readonly isSelfApproval: boolean;
    readonly previousState: "pending_approval" | "approved_system";
    readonly policyVersion: number;
    readonly reason: string;
  };
  "m4.run.self_approval_used": RunRefDetails & { readonly decision: "approved" | "rejected" };
  "m4.run.auto_approved": RunRefDetails & {
    readonly policyVersionId: PolicyVersionId;
    readonly policyVersion: number;
    readonly text: string;
  };
  "m4.run.approval_refused": RunRefDetails & {
    readonly attemptedDecision: "approve" | "reject";
    readonly reason: PermissionDenyReason;
  };
  "m4.finding.acknowledged": {
    readonly findingId: FindingId;
    readonly severity: FindingSeverity;
    readonly note?: string;
  };
  "m4.finding.unacknowledged": { readonly findingId: FindingId };
  "m5.project.self_approval_changed": { readonly from: boolean; readonly to: boolean };
  "m5.project.approver_list_changed": {
    readonly addedUserIds: ReadonlyArray<UserId>;
    readonly removedUserIds: ReadonlyArray<UserId>;
    readonly cause: "edit" | "member_removed" | "role_changed";
  };
  "m5.project.created": {
    readonly name: string;
    readonly repositoryId: RepositoryId;
    readonly repositoryFullName: string;
    readonly firstRunId: RunId;
  };
  "m5.project.deleted": { readonly name: string; readonly walletKeysDestroyed: number };
  "m5.project.archived": {
    readonly cancelledQueuedRunIds: ReadonlyArray<RunId>;
    readonly cause: "user" | "org_deleted";
  };
  "m5.project.restored": Record<string, never>;
  "m5.org.ownership_transferred": { readonly fromUserId: UserId; readonly toUserId: UserId };
  "m5.org.deleted": {
    readonly name: string;
    readonly archivedProjectIds: ReadonlyArray<ProjectId>;
    readonly revokedInvitationCount: number;
  };
  "m5.invitation.sent": {
    readonly invitationId: InvitationId;
    readonly scope: "organization" | "project";
    readonly email: string;
    readonly role: OrgRole | ProjectRole;
    readonly replacedInvitationId?: InvitationId;
  };
  "m5.invitation.resent": {
    readonly invitationId: InvitationId;
    readonly newExpiresAt: IsoUtcString;
  };
  "m5.invitation.revoked": {
    readonly invitationId: InvitationId;
    readonly cause: "user" | "replaced" | "org_deleted";
  };
  "m5.invitation.accepted": {
    readonly invitationId: InvitationId;
    readonly scope: "organization" | "project";
    readonly role: OrgRole | ProjectRole;
  };
  "m5.member.role_changed": {
    readonly targetUserId: UserId;
    readonly scope: "organization" | "project";
    readonly from: OrgRole | ProjectRole;
    readonly to: OrgRole | ProjectRole;
  };
  "m5.member.removed": {
    readonly targetUserId: UserId;
    readonly scope: "organization" | "project";
    readonly projectIds: ReadonlyArray<ProjectId>;
  };
  "m5.member.left": { readonly userId: UserId; readonly projectIds: ReadonlyArray<ProjectId> };
}

/** Input to the audit API (ADR-028 rule 2.1). `id`, `occurredAt` are set by M5. */
export interface AuditEventInput<A extends AuditAction = AuditAction> {
  readonly action: A;
  readonly resource: ResourceRef;
  readonly organizationId: OrganizationId;
  readonly projectId?: ProjectId;
  readonly details: AuditDetailsByAction[A];
  readonly detailsSchemaVersion: number;
  /** Unique together with `action`: a retried job cannot write twice. */
  readonly operationKey?: string;
}

/** Stored audit envelope (ADR-028 rule 2.1). */
export interface AuditEvent<A extends AuditAction = AuditAction> extends AuditEventInput<A> {
  readonly id: AuditEventId;
  readonly occurredAt: IsoUtcString;
  readonly actor: AuditActor;
  readonly correlationId: CorrelationId;
}

/**
 * C-004 — Audit service. Actor and correlation ID come from `ctx`, never from the input.
 * @provider m5  @consumers m1, m2, m3, m4, m5
 * @mode sync, in-process. `recordInTx` joins the business transaction (failure fails the change).
 * DI token: AUDIT_SERVICE.
 */
export interface AuditService {
  recordInTx<A extends AuditAction>(
    tx: Tx,
    ctx: CallContext,
    event: AuditEventInput<A>,
  ): Promise<AuditEventId>;
  /** Own short transaction. ONLY for `m4.run.approval_refused`, `m1.signer.signing_refused`,
   *  `m1.signer.transaction_signed` (ADR-028 rules 3.1–3.3). */
  recordStandalone<
    A extends
      "m4.run.approval_refused" | "m1.signer.signing_refused" | "m1.signer.transaction_signed",
  >(
    ctx: CallContext,
    event: AuditEventInput<A>,
  ): Promise<AuditEventId>;
  /** Recent activity for the dashboard (ADR-027 rule 6.1). */
  listRecentForProject(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
  ): Promise<ReadonlyArray<AuditEvent>>;
}
