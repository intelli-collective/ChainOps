// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// Stored enum codes (Shared-Enums-and-States.md is the source of truth; contracts.d.ts §2 mirrors it).
// Each enum is a readonly value list plus its union type; the type names are the Rule-0 names.
// ASSUMPTION: the `<UPPER_SNAKE>_VALUES` constant names are new (no Rule-0 file names them);
// if the lead prefers another spelling, only the constants are renamed, never the codes or types.

export const ORG_ROLE_VALUES = ["owner", "admin", "member"] as const;
export type OrgRole = (typeof ORG_ROLE_VALUES)[number];

export const PROJECT_ROLE_VALUES = ["pm", "developer"] as const;
export type ProjectRole = (typeof PROJECT_ROLE_VALUES)[number];

export const PROJECT_LIFECYCLE_VALUES = ["active", "archived", "deleted"] as const;
export type ProjectLifecycle = (typeof PROJECT_LIFECYCLE_VALUES)[number];

export const NETWORK_VALUES = ["local_hardhat", "sepolia"] as const;
export type Network = (typeof NETWORK_VALUES)[number];

export const RUN_STATUS_VALUES = ["queued", "running", "finished"] as const;
export type RunStatus = (typeof RUN_STATUS_VALUES)[number];

export const RUN_OUTCOME_VALUES = [
  "passed",
  "policy_blocked",
  "compile_failed",
  "test_failed",
  "cancelled",
  "execution_error",
] as const;
export type RunOutcome = (typeof RUN_OUTCOME_VALUES)[number];

export const RUN_FAILED_OUTCOME_VALUES = [
  "compile_failed",
  "test_failed",
  "execution_error",
  "policy_blocked",
] as const;
export type RunFailedOutcome = (typeof RUN_FAILED_OUTCOME_VALUES)[number];

export const RUN_TRIGGER_VALUES = ["push", "manual", "rerun"] as const;
export type RunTrigger = (typeof RUN_TRIGGER_VALUES)[number];

export const STAGE_NAME_VALUES = [
  "checkout",
  "build",
  "test",
  "slither",
  "policy",
  "cleanup",
] as const;
export type StageName = (typeof STAGE_NAME_VALUES)[number];

export const STAGE_STATUS_VALUES = [
  "pending",
  "running",
  "passed",
  "failed",
  "skipped",
  "cancelled",
] as const;
export type StageStatus = (typeof STAGE_STATUS_VALUES)[number];

export const ARTIFACT_KIND_VALUES = ["deployable", "test_only"] as const;
export type ArtifactKind = (typeof ARTIFACT_KIND_VALUES)[number];

export const POLICY_DECISION_VALUES = ["allowed", "review_required", "blocked"] as const;
export type PolicyDecision = (typeof POLICY_DECISION_VALUES)[number];

export const APPROVAL_STATUS_VALUES = ["pending_approval", "approved", "rejected"] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUS_VALUES)[number];

export const APPROVAL_SOURCE_VALUES = ["human", "system"] as const;
export type ApprovalSource = (typeof APPROVAL_SOURCE_VALUES)[number];

export const APPROVAL_FILTER_VALUES = [
  "pending",
  "auto_approved_local_only",
  "approved",
  "rejected",
] as const;
export type ApprovalFilter = (typeof APPROVAL_FILTER_VALUES)[number];

export const SCAN_STATUS_VALUES = ["running", "succeeded", "failed"] as const;
export type ScanStatus = (typeof SCAN_STATUS_VALUES)[number];

export const SCAN_FAILURE_REASON_VALUES = ["timeout", "tool_error", "unreadable_output"] as const;
export type ScanFailureReason = (typeof SCAN_FAILURE_REASON_VALUES)[number];

export const FINDING_SEVERITY_VALUES = [
  "high",
  "medium",
  "low",
  "informational",
  "optimization",
] as const;
export type FindingSeverity = (typeof FINDING_SEVERITY_VALUES)[number];

export const FINDING_PRESENCE_VALUES = ["new", "still_present", "fixed"] as const;
export type FindingPresence = (typeof FINDING_PRESENCE_VALUES)[number];

export const DEPLOYMENT_STATUS_VALUES = ["pending", "confirmed", "failed", "unknown"] as const;
export type DeploymentStatus = (typeof DEPLOYMENT_STATUS_VALUES)[number];

export const DEPLOYMENT_STAGE_VALUES = ["queued", "submitted", "confirming"] as const;
export type DeploymentStage = (typeof DEPLOYMENT_STAGE_VALUES)[number];

export const DEPLOYMENT_FAILURE_REASON_VALUES = [
  "reverted",
  "blocked_before_signing",
  "signing_failed",
  "dropped_or_replaced",
] as const;
export type DeploymentFailureReason = (typeof DEPLOYMENT_FAILURE_REASON_VALUES)[number];

export const REGISTRY_SYNC_STATUS_VALUES = ["sync_pending", "registered", "sync_failed"] as const;
export type RegistrySyncStatus = (typeof REGISTRY_SYNC_STATUS_VALUES)[number];

export const REGISTRY_STATUS_VALUES = ["active", "superseded", "local_network_reset"] as const;
export type RegistryStatus = (typeof REGISTRY_STATUS_VALUES)[number];

export const WATCHER_STATE_VALUES = [
  "starting",
  "active",
  "lagging",
  "paused",
  "disconnected",
  "error",
] as const;
export type WatcherState = (typeof WATCHER_STATE_VALUES)[number];

export const WATCHER_PAUSE_REASON_VALUES = [
  "user",
  "project_archived",
  "superseded",
  "local_network_reset",
] as const;
export type WatcherPauseReason = (typeof WATCHER_PAUSE_REASON_VALUES)[number];

export const WATCHER_FAILURE_STATUS_VALUES = ["error", "retrying", "recovered"] as const;
export type WatcherFailureStatus = (typeof WATCHER_FAILURE_STATUS_VALUES)[number];

export const ALERT_STATE_VALUES = ["open", "acknowledged", "resolved"] as const;
export type AlertState = (typeof ALERT_STATE_VALUES)[number];

export const ALERT_SEVERITY_VALUES = ["critical", "warning", "info"] as const;
export type AlertSeverity = (typeof ALERT_SEVERITY_VALUES)[number];

export const ALERT_RULE_TYPE_VALUES = ["event", "transaction"] as const;
export type AlertRuleType = (typeof ALERT_RULE_TYPE_VALUES)[number];

export const INVITATION_STATUS_VALUES = ["pending", "accepted", "revoked", "expired"] as const;
export type InvitationStatus = (typeof INVITATION_STATUS_VALUES)[number];

export const CONNECTION_STATUS_VALUES = ["connected", "disconnected"] as const;
export type ConnectionStatus = (typeof CONNECTION_STATUS_VALUES)[number];

export const ENVIRONMENT_CONNECTION_STATUS_VALUES = [
  "reachable",
  "unreachable",
  "wrong_chain",
  "not_checked",
] as const;
export type EnvironmentConnectionStatus = (typeof ENVIRONMENT_CONNECTION_STATUS_VALUES)[number];

export const WEBHOOK_DELIVERY_RESULT_VALUES = [
  "accepted",
  "not_trigger_branch",
  "not_trigger_event",
  "unknown_repository",
  "project_archived",
  "project_deleted",
  "runs_disabled",
  "quota_exceeded",
  "invalid_signature",
  "duplicate_ignored",
] as const;
export type WebhookDeliveryResult = (typeof WEBHOOK_DELIVERY_RESULT_VALUES)[number];

export const ACTOR_TYPE_VALUES = ["user", "system"] as const;
export type ActorType = (typeof ACTOR_TYPE_VALUES)[number];

export const WALLET_STATUS_VALUES = ["active", "retired"] as const;
export type WalletStatus = (typeof WALLET_STATUS_VALUES)[number];

export const WALLET_KEY_SOURCE_VALUES = ["builtin", "generated"] as const;
export type WalletKeySource = (typeof WALLET_KEY_SOURCE_VALUES)[number];

export const APPROVAL_DECISION_VALUES = ["approved", "rejected"] as const;
export type ApprovalDecision = (typeof APPROVAL_DECISION_VALUES)[number];

export const POLICY_EVALUATION_TRIGGER_VALUES = ["stage", "reevaluation"] as const;
export type PolicyEvaluationTrigger = (typeof POLICY_EVALUATION_TRIGGER_VALUES)[number];

export const FINDING_CONFIDENCE_VALUES = ["high", "medium", "low"] as const;
export type FindingConfidence = (typeof FINDING_CONFIDENCE_VALUES)[number];

export const SCAN_TOOL_VALUES = ["slither"] as const;
export type ScanTool = (typeof SCAN_TOOL_VALUES)[number];

export const RECEIPT_STATUS_VALUES = ["success", "reverted"] as const;
export type ReceiptStatus = (typeof RECEIPT_STATUS_VALUES)[number];

export const IDEMPOTENCY_STATE_VALUES = ["in_progress", "completed"] as const;
export type IdempotencyState = (typeof IDEMPOTENCY_STATE_VALUES)[number];

export const FRAMEWORK_VALUES = ["hardhat"] as const;
export type Framework = (typeof FRAMEWORK_VALUES)[number];

export const RUNNER_NODE_VERSION_VALUES = ["22", "24", "26"] as const;
export type RunnerNodeVersion = (typeof RUNNER_NODE_VERSION_VALUES)[number];

export const GITHUB_REPO_ACCESS_VALUES = ["all", "selected"] as const;
export type GithubRepoAccess = (typeof GITHUB_REPO_ACCESS_VALUES)[number];

export const ORGANIZATION_LIFECYCLE_VALUES = ["active", "deleted"] as const;
export type OrganizationLifecycle = (typeof ORGANIZATION_LIFECYCLE_VALUES)[number];

export const AUDIT_RESOURCE_TYPE_VALUES = [
  "organization",
  "project",
  "member",
  "invitation",
  "github_installation",
  "repository",
  "pipeline_config",
  "run",
  "environment",
  "wallet",
  "deployment",
  "registry_entry",
  "watcher",
  "alert_rule",
  "alert",
  "policy_version",
  "finding",
] as const;
export type AuditResourceType = (typeof AUDIT_RESOURCE_TYPE_VALUES)[number];

/** Notification catalogue (ADR-028 rule 7). Keys of NotificationDataByType. */
export const NOTIFICATION_TYPE_VALUES = [
  "run.failed",
  "run.awaiting_approval",
  "run.approved",
  "run.rejected",
  "wallet.balance_low",
  "deployment.confirmed",
  "deployment.failed",
  "alert.triggered",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPE_VALUES)[number];

/** Audit action catalogue (ADR-028 rule 4). Keys of AuditDetailsByAction. */
export const AUDIT_ACTION_VALUES = [
  "m1.github.connected",
  "m1.github.disconnected",
  "m1.pipeline_config.changed",
  "m1.run.started_manually",
  "m1.run.cancelled",
  "m1.environment.created",
  "m1.environment.changed",
  "m1.wallet.key_replaced",
  "m1.signer.transaction_signed",
  "m1.signer.signing_refused",
  "m2.deployment.requested",
  "m2.deployment.submitted",
  "m2.deployment.confirmed",
  "m2.deployment.failed",
  "m3.watcher.added",
  "m3.watcher.removed",
  "m3.watcher.settings_changed",
  "m3.alert_rule.changed",
  "m3.alert.acknowledged",
  "m3.alert.resolved",
  "m3.alert.reopened",
  "m4.policy.changed",
  "m4.policy.human_approval_changed",
  "m4.policy.pending_reevaluated",
  "m4.run.approved",
  "m4.run.rejected",
  "m4.run.self_approval_used",
  "m4.run.auto_approved",
  "m4.run.approval_refused",
  "m4.finding.acknowledged",
  "m4.finding.unacknowledged",
  "m5.project.self_approval_changed",
  "m5.project.approver_list_changed",
  "m5.project.created",
  "m5.project.deleted",
  "m5.project.archived",
  "m5.project.restored",
  "m5.org.ownership_transferred",
  "m5.org.deleted",
  "m5.invitation.sent",
  "m5.invitation.resent",
  "m5.invitation.revoked",
  "m5.invitation.accepted",
  "m5.member.role_changed",
  "m5.member.removed",
  "m5.member.left",
] as const;
export type AuditAction = (typeof AUDIT_ACTION_VALUES)[number];
