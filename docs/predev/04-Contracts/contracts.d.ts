/**
 * ChainOps — cross-module contracts (Phase 3, Pre-Development Pack)
 * ------------------------------------------------------------------
 * Declarations only. No implementation. This file is the reviewable draft of
 * `packages/contracts/src/**` (ADR-001 rule 12, ADR-011 rule 8). During the
 * scaffold PR it is split into one file per provider module
 * (`packages/contracts/src/<mX>/<contract>.ts`), each starting with the header
 * `// @provider mX` and `// @consumers mY, mZ`.
 *
 * Change rule (ADR-011 rule 9, Gate1 OQ-40): any change to these contracts needs an
 * APPROVED review from the lead (CODEOWNERS, ADR-030 r5); the provider and
 * consumer owners are tagged and should review. Breaking changes also need a new function name or one
 * sprint of deprecation.
 *
 * Stored enum codes in §2 are aligned with `03-Shared-Data/Shared-Enums-and-States.md`
 * (lower_snake_case state codes; dotted event names; UPPER_SNAKE reason/error codes).
 * Shared-Enums is the source of truth for every stored code; type names follow its enum index.
 *
 * Conventions used here (ADR-002, ADR-005, ADR-008):
 *  - Facade methods take `ctx: CallContext` first; methods ending in `InTx` take `tx` first.
 *  - In-process values for wei, gas, nonces and block numbers are native `bigint`
 *    (ADR-005 rule 12). JSON shapes (HTTP DTOs, job payloads, audit details,
 *    notification data) use decimal strings `WeiString` / `Uint64String` (ADR-005 rule 13).
 *  - Expected business outcomes are returned as `Result<T>`; infrastructure failures
 *    are thrown as `PlatformError` subclasses (ADR-002 rule 7).
 *  - Labels in JSDoc: DECIDED (ADR/Gate 1), PROPOSED (this pack, needs Gate 2),
 *    ASSUMPTION, OPEN.
 */

// =====================================================================
// 1. Primitive and branded types (ADR-005)
// =====================================================================

declare const __brand: unique symbol;
/** Nominal ("branded") type: a plain string at runtime, but not interchangeable at compile time. */
export type Brand<T, B extends string> = T & { readonly [__brand]: B };

/** UUID v7 string (ADR-005 rule 1). */
export type Uuid = Brand<string, 'Uuid'>;

export type UserId = Brand<string, 'UserId'>;
export type OrganizationId = Brand<string, 'OrganizationId'>;
export type ProjectId = Brand<string, 'ProjectId'>;
export type InvitationId = Brand<string, 'InvitationId'>;
export type GitHubInstallationId = Brand<string, 'GitHubInstallationId'>;
export type RepositoryId = Brand<string, 'RepositoryId'>;
export type WebhookDeliveryId = Brand<string, 'WebhookDeliveryId'>;
export type PipelineConfigVersionId = Brand<string, 'PipelineConfigVersionId'>;
export type RunId = Brand<string, 'RunId'>;
export type ArtifactId = Brand<string, 'ArtifactId'>;
export type EnvironmentId = Brand<string, 'EnvironmentId'>;
export type WalletId = Brand<string, 'WalletId'>;
export type PolicyVersionId = Brand<string, 'PolicyVersionId'>;
export type PolicyEvaluationId = Brand<string, 'PolicyEvaluationId'>;
export type ScanId = Brand<string, 'ScanId'>;
export type FindingId = Brand<string, 'FindingId'>;
export type ApprovalRecordId = Brand<string, 'ApprovalRecordId'>;
export type DeploymentAttemptId = Brand<string, 'DeploymentAttemptId'>;
export type RegistryEntryId = Brand<string, 'RegistryEntryId'>;
export type WatcherId = Brand<string, 'WatcherId'>;
export type AlertRuleId = Brand<string, 'AlertRuleId'>;
export type AlertId = Brand<string, 'AlertId'>;
export type AuditEventId = Brand<string, 'AuditEventId'>;
export type NotificationEventId = Brand<string, 'NotificationEventId'>;
export type JobId = Brand<string, 'JobId'>;
/** Request ID from Caddy or a new UUID v7 (ADR-007 rule 16, ADR-008 rule 26). */
export type CorrelationId = Brand<string, 'CorrelationId'>;
/** Client `Idempotency-Key` value, UUID (ADR-007 rule 12). */
export type RequestKey = Brand<string, 'RequestKey'>;

/** ISO 8601 UTC with milliseconds and `Z`, e.g. "2027-01-15T09:30:12.345Z" (ADR-005 rule 6). */
export type IsoUtcString = Brand<string, 'IsoUtcString'>;
/** Integer wei as a decimal string, e.g. "15000000000000000" (ADR-005 rule 13). JSON only. */
export type WeiString = Brand<string, 'WeiString'>;
/** Unsigned 64-bit integer as a decimal string (gas, nonce, log index). JSON only. */
export type Uint64String = Brand<string, 'Uint64String'>;
/** Block number as a decimal string. JSON only. */
export type BlockNumberString = Brand<string, 'BlockNumberString'>;
/** Integer milliseconds (ADR-005 rule 8). */
export type DurationMs = number;

export type Hex = `0x${string}`;
/** Lowercase `0x` + 40 hex in storage; EIP-55 casing in API responses (ADR-005 rule 16). */
export type Address = Brand<Hex, 'Address'>;
/** Lowercase `0x` + 64 hex (ADR-005 rule 17). */
export type TxHash = Brand<Hex, 'TxHash'>;
export type BlockHash = Brand<Hex, 'BlockHash'>;
/** SHA-256 of the exact stored artifact bytes, lowercase hex, 64 chars, no `0x` (Gate1 OQ-30). */
export type Sha256Hex = Brand<string, 'Sha256Hex'>;
/** Git commit SHA, 40 lowercase hex. */
export type CommitSha = Brand<string, 'CommitSha'>;

/** Only two chains exist (BR-008). Chain ID travels as a JSON number (ADR-005 rule 15). */
export type ChainId = 31337 | 11155111;

// =====================================================================
// 2. Shared enums as string-literal unions (stored codes; VERIFY AGAINST SHARED-ENUMS)
//    Display names are in comments, exactly as S-REQ / ADRs name them.
// =====================================================================

/** Owner | Admin | Member (BR-001, BR-024). */
export type OrgRole = 'owner' | 'admin' | 'member';
/** PM | Developer (BR-001). */
export type ProjectRole = 'pm' | 'developer';
/** Active | Archived | Deleted (ADR-024 rule 1.1). `deleted` is a tombstone. */
export type ProjectLifecycle = 'active' | 'archived' | 'deleted';

/** Network kind. Local Hardhat | Sepolia (BR-008, ADR-005 rule 20). */
export type Network = 'local_hardhat' | 'sepolia';

/** Run status: Queued | Running | Finished (ADR-026 rule 1.1). Other modules never branch on it. */
export type RunStatus = 'queued' | 'running' | 'finished';
/** Run outcome, written once: Passed | Policy blocked | Compile failed | Test failed | Cancelled | Execution error. */
export type RunOutcome =
  | 'passed'
  | 'policy_blocked'
  | 'compile_failed'
  | 'test_failed'
  | 'cancelled'
  | 'execution_error';
/** Outcomes that send "Run failed" (Gate1 OQ-28). */
export type RunFailedOutcome = 'compile_failed' | 'test_failed' | 'execution_error' | 'policy_blocked';
/** Run trigger. Push | Manual | Re-run (Shared-Enums #15, PROPOSED default). First run = `manual`. */
export type RunTrigger = 'push' | 'manual' | 'rerun';
export type StageName = 'checkout' | 'build' | 'test' | 'slither' | 'policy' | 'cleanup';
/** Pending | Running | Passed | Failed | Skipped | Cancelled (ADR-026 rule 1.2). */
export type StageStatus = 'pending' | 'running' | 'passed' | 'failed' | 'skipped' | 'cancelled';
/** Deployable | Test only (Gate1 OQ-30). */
export type ArtifactKind = 'deployable' | 'test_only';

/** Allowed | Review required | Blocked (D-STATE-009). */
export type PolicyDecision = 'allowed' | 'review_required' | 'blocked';
/** Pending Approval | Approved | Rejected. No entry = shown as "—" (null in reads) (ADR-022 rule 2.1). */
export type ApprovalStatus = 'pending_approval' | 'approved' | 'rejected';
/** Human | System (ADR-022 rule 2.2). Approved + System = "Auto-approved — Local only". */
export type ApprovalSource = 'human' | 'system';
/** Approvals list filters (ADR-022 rule 2.4). */
export type ApprovalFilter = 'pending' | 'auto_approved_local_only' | 'approved' | 'rejected';
/** Running | Succeeded | Failed (ADR-022 rule 6.3). */
export type ScanStatus = 'running' | 'succeeded' | 'failed';
/** Timeout | Tool error | Unreadable output. */
export type ScanFailureReason = 'timeout' | 'tool_error' | 'unreadable_output';
/** Slither levels (Gate1 OQ-22). Not the same enum as AlertSeverity. */
export type FindingSeverity = 'high' | 'medium' | 'low' | 'informational' | 'optimization';
/** New | Still present | Fixed (Gate1 OQ-35). Acknowledgement is a separate flag. */
export type FindingPresence = 'new' | 'still_present' | 'fixed';

/** Pending | Confirmed | Failed | Unknown ("Unknown / Reconciliation Needed") (ADR-025 rule 3.1). */
export type DeploymentStatus = 'pending' | 'confirmed' | 'failed' | 'unknown';
/** While Pending: Queued | Submitted | Confirming (ADR-025 rule 3.2). */
export type DeploymentStage = 'queued' | 'submitted' | 'confirming';
/** Reverted | Blocked before signing | Signing failed | Dropped or replaced (ADR-025 rule 3.3). */
export type DeploymentFailureReason = 'reverted' | 'blocked_before_signing' | 'signing_failed' | 'dropped_or_replaced';
/** Sync Pending | Registered | Sync Failed (ADR-025 rule 6.1). */
export type RegistrySyncStatus = 'sync_pending' | 'registered' | 'sync_failed';
/** Active | Superseded | Local network reset (ADR-025 rule 6.2). */
export type RegistryStatus = 'active' | 'superseded' | 'local_network_reset';

/** Starting | Active | Lagging | Paused | Disconnected | Error (ADR-023 rule 2.1). "Healthy"/"Monitoring" are never stored. */
export type WatcherState = 'starting' | 'active' | 'lagging' | 'paused' | 'disconnected' | 'error';
/** User | Project archived | Superseded | Local network reset (ADR-023 rule 2.4). */
export type WatcherPauseReason = 'user' | 'project_archived' | 'superseded' | 'local_network_reset';
/** Watcher-failure incident: Error | Retrying | Recovered (D-STATE-006). Separate from WatcherState. */
export type WatcherFailureStatus = 'error' | 'retrying' | 'recovered';
/** Open | Acknowledged | Resolved ("Reopened" is a transition, not a state) (ADR-023 rule 7.1). */
export type AlertState = 'open' | 'acknowledged' | 'resolved';
/** Critical | Warning | Info. Not the same enum as FindingSeverity. */
export type AlertSeverity = 'critical' | 'warning' | 'info';
/** Event | Transaction. */
export type AlertRuleType = 'event' | 'transaction';

/** Pending | Accepted | Revoked | Expired (Gate1 OQ-36). Expired is derived from expires_at. */
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';
/** Connected | Disconnected (ADR-026 rule 11.1). */
export type ConnectionStatus = 'connected' | 'disconnected';
/** Reachable | Unreachable | Wrong chain | Not checked (ADR-026 rule 11.2). */
export type EnvironmentConnectionStatus = 'reachable' | 'unreachable' | 'wrong_chain' | 'not_checked';
/** Webhook-delivery result (Shared-Enums #23, DECIDED Gate 2 G2-01 = B). `duplicate_ignored` is display-only (derived from `duplicate_count > 0`), never stored. */
export type WebhookDeliveryResult =
  | 'accepted'
  | 'not_trigger_branch'
  | 'not_trigger_event'
  | 'unknown_repository'
  | 'project_archived'
  | 'project_deleted'
  | 'runs_disabled'
  | 'quota_exceeded'
  | 'invalid_signature'
  | 'duplicate_ignored';

/** Shared-Enums #6. Stored `actor_type`; the TypeScript `Actor` uses `kind` with the same values. */
export type ActorType = 'user' | 'system';
/** Shared-Enums #24, #25. */
export type WalletStatus = 'active' | 'retired';
export type WalletKeySource = 'builtin' | 'generated';
/** Shared-Enums #30. Stored decision; the `decideRun` command uses 'approve' | 'reject'. */
export type ApprovalDecision = 'approved' | 'rejected';
/** Shared-Enums #27, #34, #38, #42, #7, #11, #19, #21, #5. */
export type PolicyEvaluationTrigger = 'stage' | 'reevaluation';
export type FindingConfidence = 'high' | 'medium' | 'low';
export type ScanTool = 'slither';
export type ReceiptStatus = 'success' | 'reverted';
export type IdempotencyState = 'in_progress' | 'completed';
export type Framework = 'hardhat';
export type RunnerNodeVersion = '22' | '24' | '26';
export type GithubRepoAccess = 'all' | 'selected';
export type OrganizationLifecycle = 'active' | 'deleted';

// =====================================================================
// 3. Results, failure categories, error codes, reason codes (ADR-002 rule 7, ADR-007)
// =====================================================================

/** ADR-002 rule 7 / Backend-Conventions BE-14. `unavailable` is thrown, never returned. */
export type FailureCategory =
  | 'invalidInput'
  | 'denied'
  | 'notFound'
  | 'conflict'
  | 'staleContext'
  | 'ineligible'
  | 'outcomeUnknown';

/**
 * Every error code in the single catalogue (`04-Contracts/Error-Codes.md`,
 * `packages/contracts/src/errors/`). Format: UPPER_SNAKE_CASE with owner prefix (ADR-007 rule 7).
 */
export type ErrorCode =
  // PLATFORM
  | 'PLATFORM_VALIDATION_FAILED'
  | 'PLATFORM_NOT_AUTHENTICATED'
  | 'PLATFORM_CSRF_REJECTED'
  | 'PLATFORM_NOT_FOUND'
  | 'PLATFORM_PAYLOAD_TOO_LARGE'
  | 'PLATFORM_IDEMPOTENCY_IN_PROGRESS'
  | 'PLATFORM_IDEMPOTENCY_KEY_REUSED'
  | 'PLATFORM_RATE_LIMITED'
  | 'PLATFORM_INTERNAL_ERROR'
  | 'PLATFORM_UNAVAILABLE'
  | 'PLATFORM_NOT_MODIFIED'
  // M5 Platform & Access
  | 'M5_FORBIDDEN'
  | 'M5_EMAIL_NOT_VERIFIED'
  | 'M5_PROJECT_NOT_FOUND'
  | 'M5_PROJECT_ARCHIVED'
  | 'M5_PROJECT_NOT_ARCHIVED'
  | 'M5_ARCHIVE_BLOCKED_DEPLOYMENT_IN_FLIGHT'
  | 'M5_ORG_DELETE_BLOCKED_DEPLOYMENT_IN_FLIGHT'
  | 'M5_CONFIRMATION_TEXT_MISMATCH'
  | 'M5_SOLE_PM'
  | 'M5_TRANSFER_TARGET_INVALID'
  | 'M5_PROJECT_NAME_TAKEN'
  | 'M5_ALREADY_MEMBER'
  | 'M5_APPROVER_NOT_DEVELOPER'
  | 'M5_INVITATION_NOT_FOUND'
  | 'M5_INVITATION_EXPIRED'
  | 'M5_INVITATION_REVOKED'
  | 'M5_INVITATION_ALREADY_ACCEPTED'
  | 'M5_INVITATION_EMAIL_MISMATCH'
  | 'M5_WRONG_CREDENTIALS'
  | 'M5_PASSWORD_POLICY_FAILED'
  | 'M5_TERMS_NOT_ACCEPTED'
  | 'M5_EMAIL_ALREADY_REGISTERED'
  | 'M5_SIGNUP_CLOSED'
  | 'M5_SIGNUP_INVITE_REQUIRED'
  | 'M5_RESET_TOKEN_INVALID'
  | 'M5_VERIFICATION_TOKEN_INVALID'
  | 'M5_AUDIT_WRITE_FAILED'
  // M1 Pipeline & Execution
  | 'M1_SETUP_TOKEN_INVALID'
  | 'M1_SETUP_ALREADY_COMPLETED'
  | 'M1_GITHUB_NOT_CONNECTED'
  | 'M1_INSTALLATION_NOT_ACCESSIBLE'
  | 'M1_INSTALLATION_ALREADY_LINKED'
  | 'M1_REPOSITORY_NOT_GRANTED'
  | 'M1_REPOSITORY_ALREADY_LINKED'
  | 'M1_RELEASE_BRANCH_MISSING'
  | 'M1_WEBHOOK_SIGNATURE_INVALID'
  | 'M1_PIPELINE_CONFIG_INVALID'
  | 'M1_CONFIG_VERSION_CONFLICT'
  | 'M1_BUILD_VARIABLE_INVALID'
  | 'M1_BUILD_VARIABLE_NAME_TAKEN'
  | 'M1_RUN_NOT_CANCELLABLE'
  | 'M1_RUNS_DISABLED'
  | 'M1_QUOTA_EXCEEDED'
  | 'M1_ENVIRONMENT_RPC_URL_REJECTED'
  | 'M1_ENVIRONMENT_WRONG_CHAIN'
  | 'M1_ENVIRONMENT_NAME_TAKEN'
  | 'M1_KEY_REPLACEMENT_BLOCKED'
  | 'M1_KEY_REPLACEMENT_NOT_AVAILABLE'
  | 'M1_WALLET_NOT_READY'
  | 'M1_ARTIFACT_INTEGRITY_FAILED'
  | 'M1_ARTIFACT_NOT_DEPLOYABLE'
  | 'M1_RPC_TIMEOUT'
  | 'M1_RPC_RATE_LIMITED'
  | 'M1_RPC_UNREACHABLE'
  | 'M1_RPC_ERROR'
  | 'M1_RPC_METHOD_NOT_ALLOWED'
  | 'M1_SANDBOX_ARGS_REJECTED'
  | 'M1_SANDBOX_PATH_REJECTED'
  | 'M1_SANDBOX_FILE_TOO_LARGE'
  | 'M1_SANDBOX_CLOSED'
  | 'M1_SIGNING_REFUSED'
  | 'M1_SIGNER_UNAVAILABLE'
  // M2 Deployment & Registry
  | 'M2_PREFLIGHT_FAILED'
  | 'M2_CONSTRUCTOR_ARGS_INVALID'
  | 'M2_REGISTRY_SYNC_NOT_FAILED'
  | 'M2_DEPLOYMENT_OUTCOME_UNKNOWN'
  // M3 Monitoring & Alerts
  | 'M3_WATCHER_RESUME_NOT_ALLOWED'
  | 'M3_REGISTRY_ENTRY_NOT_WATCHABLE'
  | 'M3_RULE_INVALID'
  | 'M3_RULE_RECIPIENT_NOT_MEMBER'
  | 'M3_ALERT_TRANSITION_NOT_ALLOWED'
  | 'M3_ALERT_STALE'
  | 'M3_EXPORT_TOO_LARGE'
  | 'M3_WATCHER_SETTINGS_STALE'
  // M4 Security & Governance
  | 'M4_APPROVAL_NOT_ALLOWED'
  | 'M4_ALREADY_DECIDED'
  | 'M4_NO_APPROVAL_ENTRY'
  | 'M4_POLICY_BLOCKED'
  | 'M4_NOT_RELEASE_BRANCH'
  | 'M4_REASON_REQUIRED'
  | 'M4_RUN_NOT_APPROVED'
  | 'M4_POLICY_INVALID'
  | 'M4_POLICY_VERSION_CONFLICT'
  | 'M4_POLICY_EVIDENCE_MISSING'
  | 'M4_FINDING_NOT_ACKNOWLEDGEABLE';

/** Permission refusal reasons from `can()` (ADR-020 rule 1.1). Unprefixed reason codes. */
export type PermissionDenyReason =
  | 'NOT_AUTHENTICATED'
  | 'EMAIL_NOT_VERIFIED'
  | 'NOT_ORG_MEMBER'
  | 'NOT_PROJECT_MEMBER'
  | 'ROLE_INSUFFICIENT'
  | 'NOT_ON_APPROVER_LIST'
  | 'SELF_APPROVAL_DISABLED'
  | 'PROJECT_ARCHIVED'
  | 'OWNER_PROTECTED'
  | 'OWNER_MUST_TRANSFER'
  | 'SOLE_PM'
  | 'SYSTEM_ACTION_NOT_ALLOWED'
  | 'PROJECT_NOT_FOUND';

/** Deployment-gate denial reasons (ADR-022 rule 8.2). All applicable reasons are returned together. */
export type GateDenialReason =
  | 'NO_APPROVAL_ENTRY'
  | 'NOT_RELEASE_BRANCH'
  | 'POLICY_BLOCKED'
  | 'POLICY_EVALUATION_MISSING'
  | 'APPROVAL_PENDING'
  | 'APPROVAL_REJECTED'
  | 'AUTO_APPROVAL_LOCAL_ONLY';

/** Signer refusal codes (ADR-017 rule 2.2). Carried in `SignerError.reason`. */
export type SignerRefusalCode =
  | 'ENVIRONMENT_NOT_FOUND'
  | 'ATTEMPT_NOT_AWAITING_SIGNATURE'
  | 'PROJECT_ARCHIVED'
  | 'APPROVAL_NOT_VALID'
  | 'APPROVAL_SOURCE_NOT_ALLOWED'
  | 'RUN_NOT_MAIN'
  | 'CHAIN_MISMATCH'
  | 'NETWORK_NOT_ALLOWED'
  | 'NOT_CONTRACT_CREATION'
  | 'ARTIFACT_MISMATCH'
  | 'VALUE_NOT_ALLOWED'
  | 'GAS_LIMIT_EXCEEDED'
  | 'NONCE_MISMATCH'
  | 'WALLET_MISMATCH'
  | 'DECRYPTION_FAILED'
  | 'SIGNER_UNAVAILABLE';

/**
 * M2 preflight / pre-sign re-check reasons (ADR-025 rule 2.1, 2.5). PROPOSED names.
 * Includes every GateDenialReason. Also used as the detail code of "Blocked before signing".
 */
export type PreflightReason =
  | GateDenialReason
  | 'PERMISSION_REVOKED'
  | 'PROJECT_ARCHIVED'
  | 'RUN_NOT_PASSED'
  | 'ARTIFACT_NOT_IN_RUN'
  | 'ARTIFACT_NOT_DEPLOYABLE'
  | 'ARTIFACT_INTEGRITY_FAILED'
  | 'ENVIRONMENT_NOT_IN_PROJECT'
  | 'NETWORK_NOT_ALLOWED'
  | 'WRONG_CHAIN'
  | 'RPC_UNAVAILABLE'
  | 'WALLET_NOT_READY'
  | 'WALLET_BUSY'
  | 'INSUFFICIENT_BALANCE'
  | 'CONSTRUCTOR_ARGS_INVALID'
  | 'VALUE_NOT_ALLOWED'
  | 'ESTIMATE_FAILED'
  | 'GAS_LIMIT_EXCEEDED';

/** Detail code stored on a Failed "Blocked before signing" attempt. */
export type BlockedBeforeSigningDetail = PreflightReason | SignerRefusalCode;

/** Run-admission refusal reasons (ADR-019 rule 8.3). */
export type RunAdmissionReason = 'QUOTA_EXCEEDED' | 'RUNS_DISABLED' | 'PROJECT_ARCHIVED';

/** Every reason code that may appear in `reasons` / `denialReasons`. */
export type ReasonCode =
  | PermissionDenyReason
  | GateDenialReason
  | SignerRefusalCode
  | PreflightReason
  | RunAdmissionReason;

/** One reason entry: code plus a human message (ADR-007 rule 6 `denialReasons`). */
export interface Reason<R extends string = ReasonCode> {
  readonly code: R;
  readonly message: string;
}

/** Failure value of a `Result` (ADR-002 rule 7). */
export interface Failure<R extends string = ReasonCode> {
  readonly category: FailureCategory;
  readonly code: ErrorCode;
  readonly message: string;
  readonly reasons?: ReadonlyArray<Reason<R>>;
}

/** C-038 — Discriminated result for expected business outcomes (ADR-002 rule 7). */
export type Result<T, R extends string = ReasonCode> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: Failure<R> };

/** Value returned when work was only queued (ADR-002 rule 7). */
export interface Accepted {
  readonly accepted: true;
  readonly jobId: JobId;
}

/** Base class of every thrown error (ADR-002 rule 7). Lives in `apps/api/src/platform/errors/`. */
export declare abstract class PlatformError extends Error {
  readonly code: ErrorCode;
  readonly correlationId?: CorrelationId;
}
/** Database, RPC, Docker, GitHub or e-mail unreachable. HTTP 503; jobs retry. */
export declare class UnavailableError extends PlatformError {
  readonly dependency: 'database' | 'rpc' | 'docker' | 'github' | 'email' | 'storage';
}
/** Thrown by `assertCan`. HTTP 403 (or 404 / 409 per ADR-020 rule 1.7). */
export declare class ForbiddenError extends PlatformError {
  readonly reason: PermissionDenyReason;
}
/**
 * Thrown inside a job handler for failures that must not retry (ADR-008 rule 17).
 * An expected domain refusal already recorded as a business outcome (e.g. M2 attempt Failed
 * "Blocked before signing") is NOT thrown: the handler COMPLETES the job, so it never blocks a
 * key_strict_fifo queue (ADR-008 rule 17 as amended).
 */
export declare class NonRetryableJobError extends PlatformError {}
/** Thrown by the signer (ADR-017 rule 2.2). `code` is M1_SIGNING_REFUSED or M1_SIGNER_UNAVAILABLE. */
export declare class SignerError extends PlatformError {
  readonly reason: SignerRefusalCode;
  readonly gateDenialReasons?: ReadonlyArray<GateDenialReason>;
}

// =====================================================================
// 4. Call context, actor, transaction handle (ADR-002 rule 8, ADR-008 rule 19)
// =====================================================================

/**
 * Closed list of system components that may act as `{ kind: 'system' }` (ADR-002 rule 8, BE-21).
 * PROPOSED list; each maps to the SystemAction values it may perform (Permission-Catalogue §4).
 */
export type SystemComponent =
  | 'm1.github-webhook'
  | 'm1.run-executor'
  | 'm1.orphan-sweeper'
  | 'm1.wallet-generator'
  | 'm2.deployment-submitter'
  | 'm2.deployment-confirmer'
  | 'm2.registry-sync'
  | 'm2.reconciler'
  | 'm3.watcher'
  | 'm3.watcher-recovery'
  | 'm3.alert-evaluator'
  | 'm4.auto-approval'
  | 'm4.reevaluation'
  | 'm5.archive'
  | 'm5.org-delete'
  | 'm5.member-removal'
  | 'm5.notification-delivery'
  | 'm5.email'
  | 'platform.maintenance';

/** Who is acting. DECIDED shape from ADR-002 rule 8 (see Conflicts C-1 about ADR-020/028 variants). */
export type Actor =
  | { readonly kind: 'user'; readonly userId: UserId }
  | { readonly kind: 'system'; readonly component: SystemComponent; readonly onBehalfOfUserId?: UserId };

/** Built by the API guard from the session + path, or by `forJob()` from the job envelope. Never from client input. */
export interface CallContext {
  readonly actor: Actor;
  readonly organizationId: OrganizationId;
  readonly projectId?: ProjectId;
  readonly correlationId: CorrelationId;
}

/** Opaque Drizzle transaction handle exported from `apps/api/src/platform/db` (ADR-008 rule 19). */
export type Tx = Brand<object, 'Tx'>;

/** Scope every repository function receives (ADR-020 rule 7). */
export interface ProjectScope {
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
}
export interface OrgScope {
  readonly organizationId: OrganizationId;
}

/** Reference to a resource in audit events, notifications and permission checks. */
export interface ResourceRef {
  readonly type: AuditResourceType;
  readonly id: string;
}

// =====================================================================
// 5. M5 — Permission service, project lifecycle, members directory
//    Contracts C-001, C-002, C-003, C-004 (ADR-020, ADR-024, ADR-026 rule 12)
// =====================================================================

/**
 * Closed list of user actions used by `@Requires(...)` and `can()`. One entry per row of
 * `04-Contracts/Permission-Catalogue.md`. DECIDED names from ADR-020 rule 1.3 plus PROPOSED additions
 * (marked in the catalogue).
 */
export type PermissionAction =
  // organization scope
  | 'org.view'
  | 'org.manage'
  | 'org.github.manage'
  | 'org.member.remove'
  | 'org.leave'
  | 'org.transferOwnership'
  | 'org.delete'
  | 'project.create'
  | 'audit.view'
  // project scope
  | 'project.view'
  | 'project.member.manage'
  | 'project.settings.edit'
  | 'environment.edit'
  | 'wallet.manage'
  | 'policy.edit'
  | 'policy.requireHumanApproval.edit'
  | 'project.selfApproval.edit'
  | 'project.approverList.edit'
  | 'pipeline.configure'
  | 'buildVariable.manage'
  | 'run.start'
  | 'run.cancel'
  | 'run.rerun'
  | 'run.approve'
  | 'finding.acknowledge'
  | 'deployment.request'
  | 'deployment.retrySync'
  | 'watcher.manage'
  | 'alertRule.manage'
  | 'alert.handle'
  | 'project.archive'
  | 'project.restore'
  | 'project.delete'
  // user scope
  | 'account.self'
  | 'invitation.accept';

/** Actions only a system actor may perform (ADR-020 rules 3.6, 6.3). PROPOSED list. */
export type SystemAction =
  | 'system.github.syncStatus'
  | 'system.run.execute'
  | 'system.run.cancelForArchive'
  | 'system.containers.sweep'
  | 'system.wallet.generate'
  | 'system.deployment.submit'
  | 'system.deployment.confirm'
  | 'system.deployment.reconcile'
  | 'system.registry.sync'
  | 'system.watcher.lifecycle'
  | 'system.watcher.run'
  | 'system.alert.evaluate'
  | 'system.run.autoApprove'
  | 'system.policy.reevaluate'
  | 'system.project.archiveEffects'
  | 'system.org.deleteEffects'
  | 'system.member.removalEffects'
  | 'system.notification.deliver'
  | 'system.email.send'
  | 'system.maintenance.cleanup';

/** Audit/notification resource types (Shared-Enums #10, PROPOSED default). */
export type AuditResourceType =
  | 'organization'
  | 'project'
  | 'member'
  | 'invitation'
  | 'github_installation'
  | 'repository'
  | 'pipeline_config'
  | 'run'
  | 'environment'
  | 'wallet'
  | 'deployment'
  | 'registry_entry'
  | 'watcher'
  | 'alert_rule'
  | 'alert'
  | 'policy_version'
  | 'finding';
/** Permission resources = audit resource types + three that are never audit resources (PROPOSED; Conflict X-17). */
export type ResourceType = AuditResourceType | 'build_variable' | 'artifact' | 'audit_event';

/** The resource an action targets, with its owning organization and project. */
export interface Resource {
  readonly type: ResourceType;
  readonly id: string;
  readonly organizationId: OrganizationId;
  readonly projectId?: ProjectId;
}

/** Facts M5 cannot know, passed by the owning module (ADR-020 rule 1.6). */
export interface PermissionAttrs {
  /** For `run.approve`: the run's initiator (`triggered_by_user_id`), or null if unmatched push (ADR-020 rule 3.4). */
  readonly runInitiatorUserId?: UserId | null;
  /** For member removal / leave / role change: the person affected. */
  readonly targetUserId?: UserId;
}

export type PermissionDecision =
  | { readonly allowed: true; readonly isSelfApproval?: boolean }
  | { readonly allowed: false; readonly reason: PermissionDenyReason };

/**
 * C-001 — M5 permission service. Default-deny; roles read live; a failure to decide is a denial.
 * @provider m5  @consumers m1, m2, m3, m4, m5 (API guard and every job handler)
 * @mode sync, in-process. `can()` never throws for a denial; it throws UnavailableError on DB failure.
 * DI token: PERMISSION_SERVICE.
 */
export interface PermissionService {
  can(
    ctx: CallContext,
    action: PermissionAction | SystemAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<PermissionDecision>;
  /** Same as `can()` but throws ForbiddenError on denial. */
  assertCan(
    ctx: CallContext,
    action: PermissionAction | SystemAction,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<{ readonly isSelfApproval?: boolean }>;
  /**
   * First call of every job handler (ADR-008 rule 24, ADR-020 rule 6.0). Validates the envelope,
   * reloads memberships, re-checks `action` for the actor, checks project lifecycle (unless the queue
   * implements archive/restore), and verifies payload IDs belong to `payload.projectId`.
   * Throws NonRetryableJobError on denial.
   */
  forJob(payload: JobEnvelope, action: PermissionAction | SystemAction): Promise<CallContext>;
  /** UI helper (ADR-027 rule 5.3): decisions for several actions on one resource, for hide/disable. */
  evaluateMany(
    ctx: CallContext,
    actions: ReadonlyArray<PermissionAction>,
    resource: Resource,
    attrs?: PermissionAttrs,
  ): Promise<ReadonlyMap<PermissionAction, PermissionDecision>>;
}

/**
 * C-002 — Project lifecycle guard (ADR-020 rule 5, ADR-024).
 * @provider m5  @consumers m1 (run start, webhook ingress, signer), m2 (attempt creation), m3 (watcher resume,
 *   rule enable), m4 (decideRun)
 * @mode sync, in-process.
 */
export interface ProjectLifecycleService {
  /**
   * Takes `SELECT … FOR SHARE` on the project row inside the caller's transaction.
   * Returns notFound (M5_PROJECT_NOT_FOUND) for deleted, conflict (M5_PROJECT_ARCHIVED) for archived.
   */
  assertProjectActiveInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<Result<void>>;
  /** Lock-free read for ingress code (webhook push → ignored "Project archived"). */
  getLifecycle(ctx: CallContext, projectId: ProjectId): Promise<ProjectLifecycle>;
}

/** Display data for a user, safe for every project member. */
export interface UserSummary {
  readonly userId: UserId;
  readonly displayName: string;
  readonly email: string;
}

/**
 * C-003 (and C-033 pusher matching) — Context and members directory (ADR-002 rule 8, ADR-026 rule 12.2, ADR-028 rule 5.3).
 * @provider m5  @consumers m1 (pusher matching), m3 (rule recipients), m2/m4 (names on screens)
 * @mode sync, in-process, read-only.
 */
export interface MembersDirectory {
  /** Case-insensitive, normalized e-mail match against CURRENT members of that project only. */
  findProjectMemberByEmail(ctx: CallContext, projectId: ProjectId, email: string): Promise<UserId | null>;
  /** Same project member lookup using the caller's transaction (webhook ingress, C-033). */
  findProjectMemberByEmailInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
    email: string,
  ): Promise<UserId | null>;
  /** Keeps only users who are current members of the project (M3 rule-named recipients). */
  filterCurrentProjectMembers(
    ctx: CallContext,
    projectId: ProjectId,
    userIds: ReadonlyArray<UserId>,
  ): Promise<ReadonlyArray<UserId>>;
  /** Batched display read; removed users still resolve (history keeps their names). */
  getUserSummaries(ctx: CallContext, userIds: ReadonlyArray<UserId>): Promise<ReadonlyMap<UserId, UserSummary>>;
}

/** Builds `CallContext` objects. Only the M5 guard and `forJob()` use it (BE-20). */
export interface CallContextFactory {
  /** API: from the verified session and the route's org/project path parameters. */
  fromRequest(request: unknown): Promise<CallContext>;
  /** System work with no user (sweepers, watchers). */
  forSystem(
    component: SystemComponent,
    scope: OrgScope & { readonly projectId?: ProjectId },
    correlationId: CorrelationId,
    onBehalfOfUserId?: UserId,
  ): CallContext;
}

// =====================================================================
// 6. M5 — Audit service (C-004; ADR-021, ADR-028)
// =====================================================================

/** Audit actor as stored (ADR-028 rule 2.1). Same shape as `Actor` (see Conflicts C-1). */
export type AuditActor = Actor;

interface RunRefDetails {
  readonly runId: RunId;
  readonly runNumber: number;
}

/** Typed `details` per audit action (ADR-028 rule 2, ADR-021 rule 2.3). `schemaVersion` is in the envelope. */
export interface AuditDetailsByAction {
  'm1.github.connected': { readonly installationId: GitHubInstallationId; readonly accountLogin: string; readonly repositoryIds: ReadonlyArray<RepositoryId> };
  'm1.github.disconnected': { readonly installationId: GitHubInstallationId; readonly cause: 'uninstalled' | 'repository_access_removed' | 'org_deleted'; readonly repositoryIds: ReadonlyArray<RepositoryId> };
  'm1.pipeline_config.changed': { readonly configVersionId: PipelineConfigVersionId; readonly configVersion: number; readonly changedFields: ReadonlyArray<string>; readonly buildVariableNamesChanged: ReadonlyArray<string> };
  'm1.run.started_manually': RunRefDetails & { readonly branch: string; readonly commitSha: CommitSha | null; readonly kind: 'manual' | 'rerun' | 'first_run'; readonly rerunOfRunId?: RunId };
  'm1.run.cancelled': RunRefDetails & { readonly reason: 'user' | 'project_archived'; readonly statusAtCancel: 'queued' | 'running' };
  'm1.environment.created': { readonly environmentId: EnvironmentId; readonly name: string; readonly network: Network; readonly chainId: ChainId };
  'm1.environment.changed': { readonly environmentId: EnvironmentId; readonly changedFields: ReadonlyArray<string> };
  'm1.wallet.key_replaced': { readonly environmentId: EnvironmentId; readonly oldAddress: Address; readonly newAddress: Address; readonly newWalletGeneration: number };
  'm1.signer.transaction_signed': { readonly deploymentAttemptId: DeploymentAttemptId; readonly environmentId: EnvironmentId; readonly chainId: ChainId; readonly txHash: TxHash; readonly from: Address; readonly nonce: Uint64String };
  'm1.signer.signing_refused': { readonly deploymentAttemptId: DeploymentAttemptId; readonly environmentId: EnvironmentId; readonly reason: SignerRefusalCode; readonly gateDenialReasons: ReadonlyArray<GateDenialReason> };
  'm2.deployment.requested': { readonly deploymentAttemptId: DeploymentAttemptId; readonly runId: RunId; readonly artifactId: ArtifactId; readonly artifactSha256: Sha256Hex; readonly environmentId: EnvironmentId; readonly network: Network; readonly contractName: string; readonly valueWei: WeiString };
  'm2.deployment.submitted': { readonly deploymentAttemptId: DeploymentAttemptId; readonly txHash: TxHash; readonly nonce: Uint64String; readonly network: Network };
  'm2.deployment.confirmed': { readonly deploymentAttemptId: DeploymentAttemptId; readonly txHash: TxHash; readonly contractAddress: Address; readonly blockNumber: BlockNumberString; readonly confirmations: number };
  'm2.deployment.failed': { readonly deploymentAttemptId: DeploymentAttemptId; readonly failureReason: DeploymentFailureReason; readonly detailCode?: BlockedBeforeSigningDetail; readonly txHash?: TxHash };
  'm3.watcher.added': { readonly watcherId: WatcherId; readonly registryEntryId: RegistryEntryId; readonly network: Network; readonly contractAddress: Address; readonly source: 'manual' | 'deployment_handoff' };
  'm3.watcher.removed': { readonly watcherId: WatcherId; readonly registryEntryId: RegistryEntryId };
  'm3.watcher.settings_changed': { readonly watcherId: WatcherId; readonly change: 'confirmations_changed' | 'poll_interval_changed' | 'subscription_added' | 'subscription_enabled' | 'subscription_disabled'; readonly changedFields: ReadonlyArray<string> };
  'm3.alert_rule.changed': { readonly ruleId: AlertRuleId; readonly change: 'created' | 'edited' | 'enabled' | 'disabled'; readonly ruleVersion: number; readonly changedFields: ReadonlyArray<string> };
  'm3.alert.acknowledged': { readonly alertId: AlertId; readonly ruleId: AlertRuleId };
  'm3.alert.resolved': { readonly alertId: AlertId; readonly ruleId: AlertRuleId };
  'm3.alert.reopened': { readonly alertId: AlertId; readonly ruleId: AlertRuleId };
  'm4.policy.changed': { readonly policyVersionId: PolicyVersionId; readonly policyVersion: number; readonly previousVersion: number | null; readonly changedRules: ReadonlyArray<string> };
  'm4.policy.human_approval_changed': { readonly policyVersionId: PolicyVersionId; readonly policyVersion: number; readonly from: boolean; readonly to: boolean };
  'm4.policy.pending_reevaluated': { readonly policyVersionId: PolicyVersionId; readonly policyVersion: number; readonly reevaluatedRunIds: ReadonlyArray<RunId>; readonly newlyBlockedRunIds: ReadonlyArray<RunId> };
  'm4.run.approved': RunRefDetails & { readonly source: 'human'; readonly isSelfApproval: boolean; readonly previousState: 'pending_approval' | 'approved_system'; readonly policyVersion: number; readonly note?: string };
  'm4.run.rejected': RunRefDetails & { readonly source: 'human'; readonly isSelfApproval: boolean; readonly previousState: 'pending_approval' | 'approved_system'; readonly policyVersion: number; readonly reason: string };
  'm4.run.self_approval_used': RunRefDetails & { readonly decision: 'approved' | 'rejected' };
  'm4.run.auto_approved': RunRefDetails & { readonly policyVersionId: PolicyVersionId; readonly policyVersion: number; readonly text: string };
  'm4.run.approval_refused': RunRefDetails & { readonly attemptedDecision: 'approve' | 'reject'; readonly reason: PermissionDenyReason };
  'm4.finding.acknowledged': { readonly findingId: FindingId; readonly severity: FindingSeverity; readonly note?: string };
  'm4.finding.unacknowledged': { readonly findingId: FindingId };
  'm5.project.self_approval_changed': { readonly from: boolean; readonly to: boolean };
  'm5.project.approver_list_changed': { readonly addedUserIds: ReadonlyArray<UserId>; readonly removedUserIds: ReadonlyArray<UserId>; readonly cause: 'edit' | 'member_removed' | 'role_changed' };
  'm5.project.created': { readonly name: string; readonly repositoryId: RepositoryId; readonly repositoryFullName: string; readonly firstRunId: RunId };
  'm5.project.deleted': { readonly name: string; readonly walletKeysDestroyed: number };
  'm5.project.archived': { readonly cancelledQueuedRunIds: ReadonlyArray<RunId>; readonly cause: 'user' | 'org_deleted' };
  'm5.project.restored': Record<string, never>;
  'm5.org.ownership_transferred': { readonly fromUserId: UserId; readonly toUserId: UserId };
  'm5.org.deleted': { readonly name: string; readonly archivedProjectIds: ReadonlyArray<ProjectId>; readonly revokedInvitationCount: number };
  'm5.invitation.sent': { readonly invitationId: InvitationId; readonly scope: 'organization' | 'project'; readonly email: string; readonly role: OrgRole | ProjectRole; readonly replacedInvitationId?: InvitationId };
  'm5.invitation.resent': { readonly invitationId: InvitationId; readonly newExpiresAt: IsoUtcString };
  'm5.invitation.revoked': { readonly invitationId: InvitationId; readonly cause: 'user' | 'replaced' | 'org_deleted' };
  'm5.invitation.accepted': { readonly invitationId: InvitationId; readonly scope: 'organization' | 'project'; readonly role: OrgRole | ProjectRole };
  'm5.member.role_changed': { readonly targetUserId: UserId; readonly scope: 'organization' | 'project'; readonly from: OrgRole | ProjectRole; readonly to: OrgRole | ProjectRole };
  'm5.member.removed': { readonly targetUserId: UserId; readonly scope: 'organization' | 'project'; readonly projectIds: ReadonlyArray<ProjectId> };
  'm5.member.left': { readonly userId: UserId; readonly projectIds: ReadonlyArray<ProjectId> };
}

/** Closed audit action catalogue `<module>.<resource>.<verb>` (ADR-028 rule 4). 45 actions. */
export type AuditAction = keyof AuditDetailsByAction;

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
  recordInTx<A extends AuditAction>(tx: Tx, ctx: CallContext, event: AuditEventInput<A>): Promise<AuditEventId>;
  /** Own short transaction. ONLY for `m4.run.approval_refused`, `m1.signer.signing_refused`,
   *  `m1.signer.transaction_signed` (ADR-028 rules 3.1–3.3). */
  recordStandalone<A extends 'm4.run.approval_refused' | 'm1.signer.signing_refused' | 'm1.signer.transaction_signed'>(
    ctx: CallContext,
    event: AuditEventInput<A>,
  ): Promise<AuditEventId>;
  /** Recent activity for the dashboard (ADR-027 rule 6.1). */
  listRecentForProject(ctx: CallContext, projectId: ProjectId, limit: number): Promise<ReadonlyArray<AuditEvent>>;
}

// =====================================================================
// 7. M5 — Notification API (C-005; ADR-028 rules 5–7)
// =====================================================================

/** Typed notification data per type (PROPOSED field lists). */
export interface NotificationDataByType {
  'run.failed': { readonly runId: RunId; readonly runNumber: number; readonly outcome: RunFailedOutcome; readonly branch: string; readonly commitSha: CommitSha; readonly trigger: RunTrigger };
  'run.awaiting_approval': { readonly runId: RunId; readonly runNumber: number; readonly policyDecision: 'allowed' | 'review_required'; readonly policyVersion: number; readonly reviewReasons: ReadonlyArray<string> };
  'run.approved': { readonly runId: RunId; readonly runNumber: number; readonly decidedByUserId: UserId; readonly note?: string };
  'run.rejected': { readonly runId: RunId; readonly runNumber: number; readonly decidedByUserId: UserId; readonly reason: string };
  'wallet.balance_low': { readonly environmentId: EnvironmentId; readonly environmentName: string; readonly walletAddress: Address; readonly balanceWei: WeiString; readonly thresholdWei: WeiString };
  'deployment.confirmed': { readonly deploymentAttemptId: DeploymentAttemptId; readonly runId: RunId; readonly environmentId: EnvironmentId; readonly network: Network; readonly contractName: string; readonly contractAddress: Address; readonly txHash: TxHash };
  'deployment.failed': { readonly deploymentAttemptId: DeploymentAttemptId; readonly runId: RunId; readonly environmentId: EnvironmentId; readonly network: Network; readonly contractName: string; readonly failureReason: DeploymentFailureReason; readonly detailCode?: BlockedBeforeSigningDetail; readonly txHash?: TxHash };
  'alert.triggered': { readonly alertId: AlertId; readonly ruleId: AlertRuleId; readonly ruleName: string; readonly severity: AlertSeverity; readonly registryEntryId: RegistryEntryId; readonly reopened: boolean };
}
/** Notification catalogue (ADR-028 rule 7). 8 types. No deployment-approval types exist. */
export type NotificationType = keyof NotificationDataByType;

/** Recipient hints; M5 applies the rule for the type (ADR-028 rule 5.1). */
export interface RecipientHints {
  readonly actorUserId?: UserId;
  /** Run author = `triggered_by_user_id` (ADR-026 rule 12.4). */
  readonly authorUserId?: UserId | null;
  /** Requester of a deployment attempt. */
  readonly deployerUserId?: UserId;
  /** Only `alert.triggered`: rule-named members (re-validated by M5). */
  readonly namedRecipientUserIds?: ReadonlyArray<UserId>;
}

export interface NotificationPublishInput<T extends NotificationType = NotificationType> {
  /** Stable per business event; singletonKey of `m5.deliver-notification`. */
  readonly eventId: NotificationEventId;
  readonly type: T;
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
  readonly resource: ResourceRef;
  readonly hints: RecipientHints;
  /** No secrets (ADR-028 rule 5.4). */
  readonly display: { readonly title: string; readonly body: string };
  /** App-relative link from `packages/contracts` link builders (ADR-003). */
  readonly link: string;
  readonly data: NotificationDataByType[T];
}

/**
 * C-005 — Notification API.
 * @provider m5  @consumers m1, m2, m3, m4
 * @mode producer call is sync inside the business transaction; delivery is the job `m5.deliver-notification`.
 * DI token: NOTIFICATION_SERVICE.
 */
export interface NotificationService {
  publishInTx<T extends NotificationType>(tx: Tx, ctx: CallContext, input: NotificationPublishInput<T>): Promise<JobId>;
}

/** One idempotent command, identified by the signed-in user (`ctx.actor`) and `requestKey`. */
export interface IdempotentCommand {
  readonly requestKey: RequestKey;
  /** Stable command name, e.g. `m4.decide-run`. A key reused for another operation is `reused`. */
  readonly operation: string;
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
  readonly resource: ResourceRef;
  /** JSON value; its canonical form is fingerprinted with operation, organization, project and resource. */
  readonly payload: unknown;
}
export type IdempotencyClaim =
  | { readonly kind: 'claimed' }
  | { readonly kind: 'replay'; readonly response: unknown }
  | { readonly kind: 'reused' }
  | { readonly kind: 'in_progress' };

/**
 * C-039 — Idempotency store (transaction-aware), over T-12.
 * @provider m5  @consumers m4
 * @mode sync, inside the caller's business transaction. DI token: IDEMPOTENCY_STORE.
 */
export interface IdempotencyStore {
  claimInTx(tx: Tx, ctx: CallContext, command: IdempotentCommand): Promise<IdempotencyClaim>;
  /** False when the response is over the T-12 size cap: the claim is released and a retry runs again. */
  completeInTx(tx: Tx, ctx: CallContext, requestKey: RequestKey, response: unknown): Promise<boolean>;
}

// =====================================================================
// 8. M1 — Queue service, job envelope, job payloads per queue (C-006, C-021, C-023; ADR-008)
// =====================================================================

/** Envelope every job payload extends (ADR-008 rule 13). IDs only; never secrets, URLs or copied state. */
export interface JobEnvelope {
  readonly v: 1;
  readonly correlationId: CorrelationId;
  readonly actor: Actor;
  readonly orgId: OrganizationId;
  readonly projectId?: ProjectId;
}

export interface ExecuteRunPayload extends JobEnvelope { readonly projectId: ProjectId; readonly runId: RunId }
export interface CancelRunPayload extends JobEnvelope { readonly projectId: ProjectId; readonly runId: RunId; readonly reason: 'user' | 'project_archived' }
export interface CancelRunsForArchivePayload extends JobEnvelope { readonly projectId: ProjectId; readonly archiveOperationId: Uuid }
export interface SweepOrphanContainersPayload extends JobEnvelope { readonly sweepAt: IsoUtcString }
export interface GenerateWalletPayload extends JobEnvelope { readonly projectId: ProjectId; readonly environmentId: EnvironmentId; readonly walletGeneration: number; readonly cause: 'environment_created' | 'key_replaced' }
export interface ProcessGitHubEventPayload extends JobEnvelope { readonly webhookDeliveryId: WebhookDeliveryId }
/** C-021 — submit job; queue policy key_strict_fifo, singletonKey `<chainId>:<walletAddress>`, retryLimit 0. */
export interface SubmitDeploymentPayload extends JobEnvelope { readonly projectId: ProjectId; readonly deploymentAttemptId: DeploymentAttemptId; readonly requestedByUserId: UserId }
export interface ConfirmDeploymentPayload extends JobEnvelope { readonly projectId: ProjectId; readonly deploymentAttemptId: DeploymentAttemptId }
export interface SyncRegistryPayload extends JobEnvelope { readonly projectId: ProjectId; readonly deploymentAttemptId: DeploymentAttemptId }
export interface ReconcileDeploymentPayload extends JobEnvelope { readonly projectId: ProjectId; readonly deploymentAttemptId: DeploymentAttemptId }
/** C-024 — M3 reports a Local chain regression to M2 (PROPOSED). */
export interface CheckLocalResetPayload extends JobEnvelope { readonly projectId: ProjectId; readonly environmentId: EnvironmentId; readonly observedHead: BlockNumberString }
/** C-023 — M2 → M3 handoff (ADR-023 rule 9.2). */
export interface InitWatcherPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly registryEntryId: RegistryEntryId;
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly environmentId: EnvironmentId;
  readonly chainId: ChainId;
  readonly contractAddress: Address;
  readonly artifactId: ArtifactId;
  readonly deployBlockNumber: BlockNumberString;
}
export interface StartWatcherPayload extends JobEnvelope { readonly projectId: ProjectId; readonly watcherId: WatcherId; readonly cause: 'user_resume' | 'manual_add' }
/** C-024 (and user Disconnect) — pause a watcher. Either `watcherId` (user) or `registryEntryId` (M2 supersession / reset). */
export interface StopWatcherPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly watcherId?: WatcherId;
  readonly registryEntryId?: RegistryEntryId;
  readonly reason: Exclude<WatcherPauseReason, 'project_archived'>;
}
export interface RecoverWatchersPayload extends JobEnvelope { readonly sweepAt: IsoUtcString }
export interface PauseWatchersForArchivePayload extends JobEnvelope { readonly projectId: ProjectId; readonly archiveOperationId: Uuid }
export interface ResumeWatchersForRestorePayload extends JobEnvelope { readonly projectId: ProjectId; readonly restoreOperationId: Uuid }
/** † PROPOSED (LATER-M3-007): one-time historical re-scan for a single newly (re-)enabled event signature. */
export interface BackfillSubscriptionPayload extends JobEnvelope { readonly projectId: ProjectId; readonly watcherId: WatcherId; readonly eventSignature: string }
export interface DeliverNotificationPayload extends JobEnvelope {
  readonly projectId: ProjectId;
  readonly eventId: NotificationEventId;
  readonly type: NotificationType;
  readonly resource: ResourceRef;
  readonly hints: RecipientHints;
  readonly display: { readonly title: string; readonly body: string };
  readonly link: string;
  readonly data: NotificationDataByType[NotificationType];
}
export interface SendEmailPayload extends JobEnvelope {
  readonly emailKind: 'invitation' | 'password_reset' | 'email_verification';
  /** invitation → InvitationId; password_reset / email_verification → UserId. */
  readonly subjectId: InvitationId | UserId;
  readonly requestId: Uuid;
}
export interface CleanupPayload extends JobEnvelope { readonly sweepAt: IsoUtcString }

/** Binding queue list (Jobs-and-Events.md §2). Name = `<module>.<verb-noun>`; dead letter = `<name>.dead`. */
export interface QueuePayloads {
  'm1.execute-run': ExecuteRunPayload;
  'm1.cancel-run': CancelRunPayload;
  'm1.cancel-runs-for-archive': CancelRunsForArchivePayload;
  'm1.sweep-orphan-containers': SweepOrphanContainersPayload;
  'm1.generate-wallet': GenerateWalletPayload;
  'm1.process-github-event': ProcessGitHubEventPayload;
  'm2.submit-deployment': SubmitDeploymentPayload;
  'm2.confirm-deployment': ConfirmDeploymentPayload;
  'm2.sync-registry': SyncRegistryPayload;
  'm2.reconcile-deployment': ReconcileDeploymentPayload;
  'm2.check-local-reset': CheckLocalResetPayload;
  'm3.init-watcher': InitWatcherPayload;
  'm3.start-watcher': StartWatcherPayload;
  'm3.stop-watcher': StopWatcherPayload;
  'm3.recover-watchers': RecoverWatchersPayload;
  'm3.pause-watchers-for-archive': PauseWatchersForArchivePayload;
  'm3.resume-watchers-for-restore': ResumeWatchersForRestorePayload;
  'm3.backfill-subscription': BackfillSubscriptionPayload;
  'm5.deliver-notification': DeliverNotificationPayload;
  'm5.send-email': SendEmailPayload;
  'm5.cleanup-idempotency-keys': CleanupPayload;
  'm5.cleanup-sessions': CleanupPayload;
}
export type QueueName = keyof QueuePayloads;
export type DeadLetterQueueName = `${QueueName}.dead`;
export type ModulePrefix = 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'platform';

/** pg-boss send options exposed by the wrapper (ADR-008 rules 14–16; ADR-017 rule 4.3). */
export interface SendOptions {
  readonly singletonKey?: string;
  readonly startAfterSeconds?: number;
}

/** Registry entry for one queue (ADR-008 rule 3, JOB-03). */
export interface QueueDefinition<Q extends QueueName = QueueName> {
  readonly name: Q;
  readonly owner: ModulePrefix;
  readonly policy: 'standard' | 'key_strict_fifo';
  readonly retryLimit: number;
  readonly retryDelaySeconds: number;
  readonly retryDelayMaxSeconds: number;
  readonly retryBackoff: boolean;
  readonly expireInSeconds: number;
  readonly deleteAfterSeconds: number;
  readonly heartbeatSeconds?: number;
  readonly deadLetter: `${Q}.dead`;
  /** Required when any value differs from the ADR-008 rule 14 defaults. */
  readonly overrideReason?: string;
}

export interface JobContext<Q extends QueueName> {
  readonly id: JobId;
  readonly queue: Q;
  readonly data: QueuePayloads[Q];
  readonly retryCount: number;
}

/** A job that failed for good, read from its queue's dead letter (ADR-008 rule 12). */
export interface DeadLetterContext<Q extends QueueName> extends JobContext<Q> {
  /** The failed job on the source queue. It holds a `key_strict_fifo` key until deleted. */
  readonly sourceJobId: JobId;
}

/** Queues the worker may schedule with `every` (Jobs-and-Events.md §2, "Periodic"). */
export type PeriodicQueueName =
  | 'm1.sweep-orphan-containers'
  | 'm3.recover-watchers'
  | 'm5.cleanup-idempotency-keys'
  | 'm5.cleanup-sessions';

/** Builds one payload per organization for a scheduling window; the owning module supplies the IDs. */
export type PeriodicPayloadProvider<Q extends PeriodicQueueName> = (
  scheduledAt: Date,
) => Promise<ReadonlyArray<QueuePayloads[Q]>>;

/**
 * C-006 — Queue service (only M1's QueueService imports pg-boss; ADR-008 rule 2).
 * @provider m1  @consumers m1, m2, m3, m4, m5
 * @mode `sendInTx` is sync inside the caller's transaction (outbox); handlers run only in the worker.
 * DI token: QUEUE_SERVICE.
 */
export interface QueueService {
  sendInTx<Q extends QueueName>(tx: Tx, queue: Q, payload: QueuePayloads[Q], options?: SendOptions): Promise<JobId>;
  /** Worker only. */
  register<Q extends QueueName>(queue: Q, handler: (job: JobContext<Q>) => Promise<void>): void;
  /** Worker only. Handles the jobs of `<queue>.dead`; delivery is at least once. */
  onDeadLetter<Q extends QueueName>(queue: Q, handler: (job: DeadLetterContext<Q>) => Promise<void>): void;
  /** Worker only. Removes a settled job; for a failed job this releases its singleton key. */
  deleteJob(queue: QueueName, id: JobId): Promise<void>;
  /** Worker only. Call once per periodic queue, before `every` and before the worker starts. */
  providePeriodicPayloads<Q extends PeriodicQueueName>(queue: Q, provider: PeriodicPayloadProvider<Q>): void;
  /** Worker only. Periodic work; aligned hourly sweep on DB_PROFILE=neon (ADR-008 rules 7, 10). */
  every<Q extends QueueName>(queue: Q, intervalSeconds: number, handler: (job: JobContext<Q>) => Promise<void>): void;
}

// =====================================================================
// 9. M1 — Runs, evidence, run sandbox, artifacts (C-007, C-008, C-017; ADR-026)
// =====================================================================

/** Artifact reference (ADR-026 rule 9.1). Artifacts are immutable: cache by ID. */
export interface ArtifactRef {
  readonly artifactId: ArtifactId;
  readonly runId: RunId;
  readonly contractName: string;
  /** Repo-relative source path (ADR-021 rule 4.2). */
  readonly sourcePath: string;
  readonly kind: ArtifactKind;
  readonly sha256: Sha256Hex;
}

/** Run evidence handed to M4 at stage time and later via `getEvidence` (ADR-026 rule 13.3). */
export interface RunEvidence {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly branch: string;
  readonly commitSha: CommitSha;
  readonly trigger: RunTrigger;
  readonly triggeredByUserId: UserId | null;
  readonly githubPusherLogin: string | null;
  readonly configVersionId: PipelineConfigVersionId;
  readonly build: { readonly status: StageStatus; readonly compilerVersions: ReadonlyArray<string> };
  readonly tests: { readonly status: StageStatus; readonly passed: number; readonly failed: number };
  readonly artifacts: ReadonlyArray<ArtifactRef>;
  readonly toolVersions: Readonly<Record<string, string>>;
  /** Names only, never values (Gate1 OQ-31). */
  readonly buildVariableNames: ReadonlyArray<string>;
}

/** Batched run summary for lists and other modules' screens (ADR-002 rule 5). */
export interface RunSummary {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly status: RunStatus;
  readonly outcome: RunOutcome | null;
  readonly branch: string;
  readonly commitSha: CommitSha | null;
  readonly trigger: RunTrigger;
  readonly triggeredByUserId: UserId | null;
  readonly createdAt: IsoUtcString;
  readonly finishedAt: IsoUtcString | null;
  readonly durationMs: DurationMs | null;
}

/**
 * C-007 — Run reads.
 * @provider m1  @consumers m2 (preflight: outcome, branch), m4 (reevaluation, review screen), m5 (dashboard, report)
 * @mode sync, in-process, read-only. notFound when the run is not in `ctx` scope.
 */
export interface RunReadService {
  getEvidence(ctx: CallContext, runId: RunId): Promise<Result<RunEvidence>>;
  getRunSummaries(ctx: CallContext, runIds: ReadonlyArray<RunId>): Promise<ReadonlyMap<RunId, RunSummary>>;
}

/** Typed Slither arguments; M1 builds the argv and rejects anything outside this schema (ADR-026 rule 13.2). */
export interface SlitherArgs {
  /** Repo-relative target, default ".". */
  readonly target: string;
  /** Workspace-relative output path for `--json`. */
  readonly jsonOutPath: string;
  readonly excludeDetectors?: ReadonlyArray<string>;
  readonly filterPaths?: ReadonlyArray<string>;
}
export interface ToolRunResult {
  readonly exitCode: number;
  readonly timedOut: boolean;
  /** References to masked, size-capped logs held by M1 (never raw streams). */
  readonly stdoutRef: string;
  readonly stderrRef: string;
  readonly durationMs: DurationMs;
}

/**
 * C-008 — RunSandbox capability object. Valid for one run until Cleanup; afterwards every
 * method throws M1_SANDBOX_CLOSED. No network during Slither (Gate1 OQ-12). No Docker access for M4.
 * @provider m1  @consumers m4 (Slither stage only)
 * @mode sync, in-process, passed as an argument (never injected).
 */
export interface RunSandbox {
  readonly runId: RunId;
  runTool(tool: 'slither', args: SlitherArgs, options: { readonly timeoutMs: DurationMs }): Promise<ToolRunResult>;
  /** Repo-relative path; `..`, absolute paths and symlinks are refused (M1_SANDBOX_PATH_REJECTED); 20 MB cap. */
  readWorkspaceFile(relPath: string): Promise<Uint8Array>;
  toolVersions(): Promise<Readonly<Record<string, string>>>;
}

/** Full artifact read (ADR-026 rule 9.2). ABI has been schema-validated (ADR-021 rule 3.1). */
export interface ArtifactDetail {
  readonly ref: ArtifactRef;
  readonly abi: ReadonlyArray<AbiItem>;
  readonly compilerVersion: string;
  readonly sizeBytes: number;
}
/** Minimal validated ABI item (names match `^[A-Za-z_$][A-Za-z0-9_$]{0,63}$`). */
export interface AbiItem {
  readonly type: 'function' | 'constructor' | 'event' | 'error' | 'fallback' | 'receive';
  readonly name?: string;
  readonly inputs?: ReadonlyArray<AbiParameter>;
  readonly outputs?: ReadonlyArray<AbiParameter>;
  readonly stateMutability?: 'pure' | 'view' | 'nonpayable' | 'payable';
  readonly anonymous?: boolean;
}
export interface AbiParameter {
  readonly name: string;
  readonly type: string;
  readonly indexed?: boolean;
  readonly components?: ReadonlyArray<AbiParameter>;
}
/** Deployable bytes, re-hashed before return (ADR-017 rule 3.3). */
export interface DeployableArtifact {
  readonly artifactId: ArtifactId;
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly kind: 'deployable';
  readonly sha256: Sha256Hex;
  readonly creationBytecode: Hex;
  readonly abi: ReadonlyArray<AbiItem>;
}

/**
 * C-017 — Artifact read API.
 * @provider m1  @consumers m2 (all three methods), m3 (get: ABI), m4 (listForRun, get), m5 (report)
 * @mode sync, in-process, read-only. `getDeployableArtifact` — M2 and the signer only (lint rule).
 */
export interface ArtifactReadService {
  listForRun(ctx: CallContext, runId: RunId): Promise<Result<ReadonlyArray<ArtifactRef>>>;
  get(ctx: CallContext, artifactId: ArtifactId): Promise<Result<ArtifactDetail>>;
  /** Errors: M1_ARTIFACT_INTEGRITY_FAILED (ineligible), M1_ARTIFACT_NOT_DEPLOYABLE (ineligible), PLATFORM_NOT_FOUND. */
  getDeployableArtifact(ctx: CallContext, artifactId: ArtifactId): Promise<Result<DeployableArtifact>>;
}

/** Shared pure helpers in `packages/contracts` (C-036). Both sides MUST use these. */
export declare function sha256OfStoredBytes(bytes: Uint8Array): Sha256Hex;
/** Confirmations of block b at head (ADR-023 rule 4.1): c = head − b + 1. */
export declare function confirmationsOf(head: bigint, blockNumber: bigint): bigint;
export declare function isConfirmed(head: bigint, blockNumber: bigint, required: bigint): boolean;
/** Artifact Kind rule (Gate1 OQ-30). */
export declare function classifyArtifactKind(sourcePath: string, contractName: string): ArtifactKind;

// =====================================================================
// 10. M1 — Environments, wallets, RPC client factory, signer, GitHub status (C-018…C-020, C-032; ADR-016, ADR-017)
// =====================================================================

/** Safe environment view. Never the RPC URL, keys or build secrets (ADR-016 rule 5.1). */
export interface EnvironmentDescriptor {
  readonly id: EnvironmentId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly network: Network;
  readonly chainId: ChainId;
  /** Local 1, Sepolia 2 (BR-008). */
  readonly confirmations: number;
  readonly explorerUrl: string | null;
  /** "Start watcher after deployment" setting (default on, BR-018). */
  readonly watcherAutoStart: boolean;
  readonly walletAddress: Address | null;
  /** ID of the active deployer wallet; null while the wallet is not ready. */
  readonly walletId: WalletId | null;
  readonly walletGeneration: number;
  readonly connectionStatus: EnvironmentConnectionStatus;
  readonly deploymentRulesSummary: string;
}

export interface WalletBalance {
  readonly environmentId: EnvironmentId;
  readonly address: Address;
  readonly balanceWei: bigint;
  readonly readAt: IsoUtcString;
  /** True while below 0.02 ETH since the last notification (ADR-028 rule 7). */
  readonly lowBalanceFlagged: boolean;
}

/**
 * C-018 — Environment and wallet reads.
 * @provider m1  @consumers m2 (preflight, submit, confirm), m3 (handoff, watcher), m5 (dashboard, wizard)
 * @mode sync, in-process. `getBalance` calls the RPC (outside any DB transaction, BE-12) and, for
 *   Sepolia, may set/clear the low-balance flag and publish `wallet.balance_low` in its own transaction.
 */
export interface EnvironmentReadService {
  getDescriptor(ctx: CallContext, environmentId: EnvironmentId): Promise<Result<EnvironmentDescriptor>>;
  listForProject(ctx: CallContext, projectId: ProjectId): Promise<ReadonlyArray<EnvironmentDescriptor>>;
  getBalance(ctx: CallContext, environmentId: EnvironmentId): Promise<Result<WalletBalance>>;
}

/** Receipt subset used by M2/M3. */
export interface RpcReceipt {
  readonly txHash: TxHash;
  readonly status: 'success' | 'reverted';
  readonly blockNumber: bigint;
  readonly blockHash: BlockHash;
  readonly contractAddress: Address | null;
  readonly gasUsed: bigint;
  readonly effectiveGasPriceWei: bigint;
  readonly from: Address;
  readonly to: Address | null;
}
export interface RpcTransaction {
  readonly hash: TxHash;
  readonly from: Address;
  readonly to: Address | null;
  readonly nonce: bigint;
  readonly input: Hex;
  readonly valueWei: bigint;
  readonly blockNumber: bigint | null;
}
export interface RpcBlock {
  readonly number: bigint;
  readonly hash: BlockHash;
  readonly parentHash: BlockHash;
  readonly timestamp: bigint;
  readonly transactions: ReadonlyArray<RpcTransaction>;
}
export interface RpcLog {
  readonly address: Address;
  readonly topics: ReadonlyArray<Hex>;
  readonly data: Hex;
  readonly blockNumber: bigint;
  readonly blockHash: BlockHash;
  readonly transactionHash: TxHash;
  readonly logIndex: bigint;
}
export interface FeeData {
  readonly baseFeeWei: bigint;
  readonly maxPriorityFeePerGasWei: bigint;
}

/** Methods allowed for purpose 'deploy' (ADR-016 rule 5.2). Errors thrown as UnavailableError with M1_RPC_* codes. */
export interface DeployRpcClient {
  readonly purpose: 'deploy';
  readonly environmentId: EnvironmentId;
  getChainId(): Promise<number>;
  getBlockNumber(): Promise<bigint>;
  getBalance(address: Address): Promise<bigint>;
  getPendingTransactionCount(address: Address): Promise<bigint>;
  estimateGas(request: { readonly from: Address; readonly data: Hex; readonly valueWei: bigint }): Promise<bigint>;
  getFeeData(): Promise<FeeData>;
  sendRawTransaction(raw: Hex): Promise<TxHash>;
  getTransactionReceipt(hash: TxHash): Promise<RpcReceipt | null>;
  getTransactionByHash(hash: TxHash): Promise<RpcTransaction | null>;
  getCode(address: Address, blockNumber?: bigint): Promise<Hex>;
  getBlockHash(blockNumber: bigint): Promise<BlockHash | null>;
}
/** Methods allowed for purpose 'monitor'. Traces are OPEN (DEC-M3-006). */
export interface MonitorRpcClient {
  readonly purpose: 'monitor';
  readonly environmentId: EnvironmentId;
  getChainId(): Promise<number>;
  getBlockNumber(): Promise<bigint>;
  getBlock(blockNumber: bigint, includeTransactions: boolean): Promise<RpcBlock | null>;
  getLogs(filter: { readonly address: Address; readonly fromBlock: bigint; readonly toBlock: bigint; readonly topics?: ReadonlyArray<Hex | null> }): Promise<ReadonlyArray<RpcLog>>;
  getTransactionByHash(hash: TxHash): Promise<RpcTransaction | null>;
  getTransactionReceipt(hash: TxHash): Promise<RpcReceipt | null>;
}
export type RpcPurpose = 'deploy' | 'monitor';
export type RpcClientFor<P extends RpcPurpose> = P extends 'deploy' ? DeployRpcClient : MonitorRpcClient;

/**
 * C-019 — RPC client factory, called as `m1.rpc.clientFor(ctx, environmentId, purpose)` everywhere (ADR-014/016/017). The URL stays inside M1's closure (ADR-016 rule 5.2), SSRF rules apply
 * (ADR-021 rule 6). Clients may be cached per worker process.
 * @provider m1  @consumers m2 ('deploy'), m3 ('monitor'); m1 itself for Test connection
 * @mode sync, in-process. Worker for deploy/monitor; api only for M1 "Test connection".
 */
export interface RpcClientFactory {
  clientFor<P extends RpcPurpose>(ctx: CallContext, environmentId: EnvironmentId, purpose: P): Promise<Result<RpcClientFor<P>>>;
}

/** Contract-creation transaction to sign (ADR-017 rule 2). No `to` field exists. */
export interface UnsignedCreationTx {
  readonly chainId: ChainId;
  readonly nonce: bigint;
  readonly data: Hex;
  readonly valueWei: bigint;
  readonly gasLimit: bigint;
  readonly maxFeePerGasWei: bigint;
  readonly maxPriorityFeePerGasWei: bigint;
}
/** Trusted internal context (P-CMD-005) the signer uses for its own re-checks (ADR-017 rule 2). */
export interface SignerCallContext {
  readonly deploymentAttemptId: DeploymentAttemptId;
  /** Scope the signer re-reads persisted state in (ADR-020 rule 7). */
  readonly organizationId: OrganizationId;
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly expectedWalletAddress: Address;
  readonly walletGeneration: number;
  readonly actorUserId: UserId;
  readonly correlationId: CorrelationId;
}
/** Never key material. */
export interface SignedTx {
  readonly rawTransaction: Hex;
  readonly txHash: TxHash;
  readonly from: Address;
}

/**
 * C-020 — Signer. Registered only in the worker; imported only from `@chainops/m1/signer-internal`
 * by M2's deployment-submit handler (ADR-017 rule 1). Re-reads persisted state; refuses with SignerError.
 * Writes `m1.signer.transaction_signed` / `m1.signer.signing_refused` standalone (ADR-028 rule 3).
 * @provider m1  @consumers m2 (submit job only)
 * @mode sync, in-process, worker only. DI token: SIGNER (not exported from M1's public index).
 */
export interface Signer {
  signTransaction(environmentId: EnvironmentId, tx: UnsignedCreationTx, ctx: SignerCallContext): Promise<SignedTx>;
}

/** C-032 shapes for GitHub status (ADR-026 rule 11.5). */
export interface ProjectSourceStatus {
  readonly repositoryId: RepositoryId;
  readonly repoFullName: string;
  readonly defaultBranch: string;
  readonly releaseBranch: 'main';
  readonly status: ConnectionStatus;
  readonly lastError: string | null;
  readonly installationStatus: ConnectionStatus;
}
export interface OrgInstallationStatus {
  readonly installationId: GitHubInstallationId | null;
  readonly accountLogin: string | null;
  readonly status: ConnectionStatus | 'not_connected';
  readonly repositoryCount: number;
  readonly connectedAt: IsoUtcString | null;
}

/**
 * C-032 — GitHub connection status reads.
 * @provider m1  @consumers m5 (organization Integrations card, project settings, dashboard)
 * @mode sync, in-process, read-only.
 */
export interface GitHubStatusService {
  getProjectSourceStatus(ctx: CallContext, projectId: ProjectId): Promise<Result<ProjectSourceStatus>>;
  getOrgInstallation(ctx: CallContext, organizationId: OrganizationId): Promise<OrgInstallationStatus>;
}

// =====================================================================
// 11. M1 — Project-creation wizard steps, lifecycle hooks, dashboard (C-027…C-029, C-031, C-034)
// =====================================================================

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
  listGrantedRepositories(ctx: CallContext, organizationId: OrganizationId): Promise<Result<ReadonlyArray<GrantedRepository>>>;
  /** Errors: M1_RELEASE_BRANCH_MISSING (ineligible), M1_REPOSITORY_NOT_GRANTED (notFound). */
  checkReleaseBranch(ctx: CallContext, repositoryId: RepositoryId): Promise<Result<{ readonly mainExists: true; readonly defaultBranch: string }>>;
  validatePipelineConfig(ctx: CallContext, draft: PipelineConfigDraft): Promise<Result<{ readonly valid: true }, string>>;
  /** Errors: M1_REPOSITORY_NOT_GRANTED (notFound), M1_REPOSITORY_ALREADY_LINKED (conflict). */
  linkRepositoryInTx(tx: Tx, ctx: CallContext, input: { readonly projectId: ProjectId; readonly repositoryId: RepositoryId }): Promise<Result<void>>;
  createInitialConfigInTx(tx: Tx, ctx: CallContext, input: { readonly projectId: ProjectId; readonly draft: PipelineConfigDraft }): Promise<Result<{ readonly configVersionId: PipelineConfigVersionId }>>;
  /**
   * Branch `main`, trigger Manual, triggered by the creator; commit resolved at checkout (ADR-024 L4).
   * Errors: M1_RUNS_DISABLED, M1_QUOTA_EXCEEDED (ineligible).
   */
  createFirstRunInTx(tx: Tx, ctx: CallContext, input: { readonly projectId: ProjectId }): Promise<Result<{ readonly runId: RunId; readonly runNumber: number; readonly jobId: JobId }>>;
}

/**
 * C-027 / C-028 / C-029 — M1 lifecycle hooks (archive, project delete, org delete) (ADR-024).
 * @provider m1  @consumers m5 only (system component m5.archive / m5.org-delete)
 * @mode sync inside M5's locked transaction. Never calls Docker or GitHub (BE-12).
 */
export interface PipelineLifecycleHooks {
  /** Compare-and-set Queued → outcome Cancelled; audits `m1.run.cancelled` reason project_archived. */
  cancelQueuedForArchiveInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<{ readonly cancelledRunIds: ReadonlyArray<RunId> }>;
  /** Crypto-shred all wallet key ciphertexts (active and retired) of the project (ADR-024 rule 3.4). */
  destroyKeysForProjectInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<{ readonly destroyedKeyCount: number }>;
  /** Mark installation + repositories Disconnected and unlinked; audits `m1.github.disconnected` (cause org_deleted). */
  unlinkOrgInstallationInTx(tx: Tx, ctx: CallContext, organizationId: OrganizationId): Promise<{ readonly installationId: GitHubInstallationId | null }>;
}

/** M1 dashboard section (ADR-027 rule 6.1). */
export interface PipelineDashboardSummary {
  readonly latestRuns: ReadonlyArray<RunSummary>;
  readonly source: ProjectSourceStatus | null;
}

// =====================================================================
// 12. M4 — Stages, governance, approvals, gate, policies, scans (C-009…C-016)
// =====================================================================

export interface FindingCounts {
  readonly high: number;
  readonly medium: number;
  readonly low: number;
  readonly informational: number;
  readonly optimization: number;
}
export interface SlitherStageResult {
  readonly scanId: ScanId;
  readonly status: 'succeeded' | 'failed';
  readonly failureReason?: ScanFailureReason;
  readonly findingCounts: FindingCounts;
}
export interface PolicyStageInput {
  readonly evidence: RunEvidence;
  readonly scanId: ScanId;
}
export interface PolicyStageResult {
  readonly policyEvaluationId: PolicyEvaluationId;
  readonly decision: PolicyDecision;
  readonly policyVersionId: PolicyVersionId;
  readonly policyVersion: number;
  readonly reasons: ReadonlyArray<string>;
}

/**
 * C-009 — Slither and Policy stage calls (ADR-026 rule 13; DEC-M1-004 = direct call).
 * Idempotent per run: a second call returns the stored result. Infrastructure failure → UnavailableError.
 * @provider m4  @consumers m1 (run job only)
 * @mode sync, in-process, inside the M1 run job (worker), outside any DB transaction held by M1.
 */
export interface StageService {
  runSlither(ctx: CallContext, sandbox: RunSandbox, evidence: RunEvidence): Promise<SlitherStageResult>;
  /** Binds the policy version current at Policy-stage start (ADR-022 rule 5.1). Missing evidence → M4_POLICY_EVIDENCE_MISSING. */
  evaluatePolicy(ctx: CallContext, input: PolicyStageInput): Promise<Result<PolicyStageResult>>;
}

/** Facts M1 passes when it writes the outcome (ADR-022 rule 3.1). */
export interface RunFinalizedSummary {
  readonly runId: RunId;
  readonly projectId: ProjectId;
  readonly runNumber: number;
  readonly outcome: RunOutcome;
  readonly branch: string;
  readonly triggeredByUserId: UserId | null;
  readonly policyEvaluationId: PolicyEvaluationId | null;
}
export interface RunFinalizedResult {
  readonly approvalEntryCreated: boolean;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
}

/** One run's governance view (ADR-022 rule 1.2). `null` status = never entered approval ("—"). */
export interface RunGovernanceView {
  readonly runId: RunId;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
  readonly policyDecision: PolicyDecision | null;
  readonly policyVersion: number | null;
  readonly sepoliaEligible: boolean;
  readonly localEligible: boolean;
  readonly closedByReevaluation: boolean;
  readonly decidedAt: IsoUtcString | null;
  readonly decidedByUserId: UserId | null;
}

/**
 * C-010 (onRunFinalizedInTx) / C-011 (getRunGovernance) — Governance hooks and reads.
 * @provider m4  @consumers m1 (onRunFinalizedInTx; run lists), m2 (attempt screens), m5 (dashboard, report)
 * @mode `onRunFinalizedInTx`: sync inside M1's outcome transaction (creates entry, auto-approval,
 *   audit, `run.awaiting_approval`). `getRunGovernance`: sync, batched read.
 */
export interface GovernanceService {
  onRunFinalizedInTx(tx: Tx, ctx: CallContext, summary: RunFinalizedSummary): Promise<RunFinalizedResult>;
  getRunGovernance(ctx: CallContext, runIds: ReadonlyArray<RunId>): Promise<ReadonlyMap<RunId, RunGovernanceView>>;
}

export interface DecideRunInput {
  readonly runId: RunId;
  readonly decision: 'approve' | 'reject';
  readonly note?: string;
  /** Required when decision = reject (M4_REASON_REQUIRED). */
  readonly reason?: string;
  readonly requestKey: RequestKey;
}
export interface ApprovalDecisionRecord {
  readonly approvalRecordId: ApprovalRecordId;
  readonly runId: RunId;
  readonly approvalStatus: 'approved' | 'rejected';
  readonly approvalSource: 'human';
  readonly reviewerUserId: UserId;
  readonly isSelfApproval: boolean;
  readonly policyVersionId: PolicyVersionId;
  readonly decidedAt: IsoUtcString;
}

/**
 * C-012 — Approval decision command (ADR-022 rule 4). One transaction; row lock; first valid decision wins.
 * Errors: M5_PROJECT_ARCHIVED, M4_ALREADY_DECIDED, M4_NO_APPROVAL_ENTRY, M4_POLICY_BLOCKED, M4_NOT_RELEASE_BRANCH,
 *   M4_APPROVAL_NOT_ALLOWED (reasons ROLE_INSUFFICIENT | NOT_ON_APPROVER_LIST | SELF_APPROVAL_DISABLED; audited standalone),
 *   M4_REASON_REQUIRED.
 * @provider m4  @consumers web (HTTP via M4 controller); no other module calls it
 * @mode sync.
 */
export interface ApprovalService {
  decideRun(ctx: CallContext, input: DecideRunInput): Promise<Result<ApprovalDecisionRecord, PermissionDenyReason>>;
}

export type GateTarget = Network;
export interface GateAnswer {
  readonly allowed: boolean;
  readonly approvalStatus: ApprovalStatus | null;
  readonly approvalSource: ApprovalSource | null;
  readonly approvedAt: IsoUtcString | null;
  readonly approverUserId: UserId | null;
  readonly policyDecision: PolicyDecision | null;
  readonly policyVersion: number | null;
  readonly denialReasons: ReadonlyArray<Reason<GateDenialReason>>;
}

/**
 * C-013 — Deployment-gate query (ADR-022 rule 8). Persisted rows only; never cached.
 * Governance only; M2 owns the full deployability check.
 * @provider m4  @consumers m2 (preflight and pre-sign re-check), m1 signer (check 3.2-3)
 * @mode sync, in-process, read-only. notFound if the run is not in scope.
 */
export interface DeploymentGate {
  checkRunForTarget(ctx: CallContext, input: { readonly runId: RunId; readonly targetNetwork: GateTarget }): Promise<Result<GateAnswer>>;
}

/** Release-policy fields (rule details LATER, M4 backlog). */
export interface ReleasePolicyDraft {
  readonly blockOnSeverities: ReadonlyArray<FindingSeverity>;
  readonly reviewOnSeverities: ReadonlyArray<FindingSeverity>;
  /** "Require human approval" (Local Hardhat only). Changing it needs `policy.requireHumanApproval.edit`. */
  readonly requireHumanApproval: boolean;
  readonly extraRules: ReadonlyArray<Readonly<Record<string, unknown>>>;
}
export interface PolicySaveInput {
  readonly projectId: ProjectId;
  readonly basePolicyVersionId: PolicyVersionId;
  readonly policy: ReleasePolicyDraft;
  /** "Reevaluate pending runs?" (FR-M4-049). Reevaluation is synchronous in the same transaction (Gate1 OQ-21). */
  readonly reevaluatePending: boolean;
  readonly requestKey: RequestKey;
}
export interface PolicySaveResult {
  readonly policyVersionId: PolicyVersionId;
  readonly policyVersion: number;
  readonly reevaluatedRunIds: ReadonlyArray<RunId>;
  readonly newlyBlockedRunIds: ReadonlyArray<RunId>;
}

/**
 * C-014 (save + reevaluation) / C-015 (createDefaultInTx) — Policy service: default policy at project creation, policy save + reevaluation.
 * @provider m4  @consumers m5 (createDefaultInTx); web (save, via M4 controller)
 * @mode `createDefaultInTx`: sync inside M5's createProject transaction. `save`: sync; reevaluation inside
 *   the same transaction (reads `RunReadService.getEvidence`).
 */
export interface PolicyService {
  /** Policy v1: block High, review Medium, requireHumanApproval = true (ADR-022 rule 5.3). */
  createDefaultInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<{ readonly policyVersionId: PolicyVersionId }>;
  save(ctx: CallContext, input: PolicySaveInput): Promise<Result<PolicySaveResult, PermissionDenyReason>>;
}

export interface ScanSummary {
  readonly scanId: ScanId;
  readonly runId: RunId;
  readonly status: ScanStatus;
  readonly failureReason: ScanFailureReason | null;
  readonly findingCounts: FindingCounts;
  readonly slitherVersion: string | null;
  readonly finishedAt: IsoUtcString | null;
}

/**
 * C-016 — Scan reads (release report, dashboard, run page).
 * @provider m4  @consumers m5, m1 (run page)
 * @mode sync, read-only. `null` = the run never reached the Slither stage.
 */
export interface ScanReadService {
  getForRun(ctx: CallContext, runId: RunId): Promise<ScanSummary | null>;
}

/** M4 dashboard section (ADR-027 rule 6.1). */
export interface GovernanceDashboardSummary {
  /** Pending filter only (excludes auto-approved and closed by reevaluation). */
  readonly pendingApprovalCount: number;
  readonly autoApprovedLocalOnlyCount: number;
  readonly latestScan: ScanSummary | null;
  readonly openFindingCounts: FindingCounts;
}

// =====================================================================
// 13. M2 — Attempt read port, lifecycle hooks, Registry reads (C-022, C-026, C-027, C-029)
// =====================================================================

/**
 * C-022 — M2 read-only port for M1 (reverse dependency, read-only; ADR-017 rules 1.4, 4.7; ADR-025 rule 9.2).
 * @provider m2  @consumers m1 (signer, key replacement)
 * @mode sync, in-process, read-only.
 */
export interface DeploymentAttemptPort {
  /** True only if the attempt exists, belongs to the environment, and has no stored signed transaction. */
  isAwaitingSignature(ctx: CallContext, deploymentAttemptId: DeploymentAttemptId): Promise<boolean>;
  /** The nonce M2 recorded on the attempt; null if the attempt is not in this environment or has none (ADR-017 rule 3.2-9). */
  getJournaledNonce(
    ctx: CallContext,
    environmentId: EnvironmentId,
    deploymentAttemptId: DeploymentAttemptId,
  ): Promise<bigint | null>;
  /** Any attempt Pending (any stage) or Unknown for this wallet. */
  hasUnresolvedForWallet(ctx: CallContext, chainId: ChainId, address: Address): Promise<boolean>;
}

export interface InFlightAttempt {
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly projectId: ProjectId;
  readonly environmentId: EnvironmentId;
  readonly status: 'pending' | 'unknown';
}

/**
 * C-027 / C-029 — M2 lifecycle hook for archive / org delete (ADR-024 rules 2.1-3, 4.2).
 * @provider m2  @consumers m5 (archive, org delete)
 * @mode sync inside M5's locked transaction (lock order org → project → module rows).
 */
export interface DeploymentLifecycleHooks {
  hasPendingOrUnknownAttemptsInTx(tx: Tx, ctx: CallContext, projectId: ProjectId): Promise<{ readonly blocked: boolean; readonly attempts: ReadonlyArray<InFlightAttempt> }>;
}

/** Release evidence chain root (ADR-027 rule 3.6). */
export interface ReleaseEvidence {
  readonly registryEntryId: RegistryEntryId;
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly contractName: string;
  readonly txHash: TxHash;
  readonly contractAddress: Address;
  readonly deployBlockNumber: bigint;
  readonly confirmedAt: IsoUtcString;
  /** System-assigned family version v1, v2… (Gate1 OQ-26). */
  readonly version: number;
  readonly lifecycle: RegistryStatus;
  readonly requestedByUserId: UserId;
}
export interface LatestRelease {
  readonly environmentId: EnvironmentId;
  /** Newest Active entry; Superseded and Local-network-reset entries are never "latest" (ADR-027 rule 3.5). */
  readonly release: ReleaseEvidence | null;
}
export interface DeploymentSummary {
  readonly deploymentAttemptId: DeploymentAttemptId;
  readonly environmentId: EnvironmentId;
  readonly runId: RunId;
  readonly contractName: string;
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  readonly failureReason: DeploymentFailureReason | null;
  readonly registrySyncStatus: RegistrySyncStatus | null;
  readonly requestedAt: IsoUtcString;
}

/**
 * C-026 — Registry and deployment reads.
 * Authorization: project.view for users and list methods. getReleaseEvidence additionally permits
 * only system:m3.watcher under system.watcher.lifecycle, with a matching explicit project and
 * C-002 organization/deletion verification. Archived evidence is readable; other system actors
 * and unscoped/cross-tenant contexts are denied (#205, developer authorized 17 Dec 2026).
 * @provider m2  @consumers m5 (dashboard, release report), m3 (Add Contract: entry lookup)
 * @mode sync, in-process, read-only.
 */
export interface RegistryReadService {
  getReleaseEvidence(ctx: CallContext, registryEntryId: RegistryEntryId): Promise<Result<ReleaseEvidence>>;
  listLatestReleases(ctx: CallContext, projectId: ProjectId): Promise<ReadonlyArray<LatestRelease>>;
  /** All active contract families, newest confirmed first; authorized by project.view. */
  listActiveReleases(ctx: CallContext, projectId: ProjectId): Promise<ReadonlyArray<ReleaseEvidence>>;
  getLatestDeployments(ctx: CallContext, projectId: ProjectId): Promise<ReadonlyArray<DeploymentSummary>>;
}

/** M2 dashboard section. */
export interface DeploymentDashboardSummary {
  readonly latestDeploymentPerEnvironment: ReadonlyArray<DeploymentSummary>;
  readonly latestReleases: ReadonlyArray<LatestRelease>;
}

/** M2 preflight answer (HTTP body of `POST …/deployment-attempts` on failure carries the same reasons). */
export interface PreflightResult {
  readonly gasLimit: bigint;
  readonly maxFeePerGasWei: bigint;
  readonly maxCostWei: bigint;
  readonly balanceWei: bigint;
  readonly balanceAfterWei: bigint;
}

// =====================================================================
// 14. M3 — Watcher state reads, lifecycle hooks (C-024, C-025, C-030)
// =====================================================================

export interface WatcherStatusView {
  readonly watcherId: WatcherId;
  readonly state: WatcherState;
  readonly pauseReason: WatcherPauseReason | null;
  readonly lastIndexedBlock: bigint | null;
  readonly lagBlocks: bigint | null;
  readonly updatedAt: IsoUtcString;
}

/**
 * DEC-M2-013 mapping (ADR-023 rule 10.2): M2 screens, dashboard and report show M3's exact state name,
 * or the label "Not monitored" when there is no watcher. No "Healthy/Degraded" collapse.
 */
export type WatcherDisplay =
  | { readonly kind: 'state'; readonly state: WatcherState; readonly pauseReason: WatcherPauseReason | null }
  | { readonly kind: 'not_monitored' };
export declare function toWatcherDisplay(view: WatcherStatusView | null): WatcherDisplay;

/**
 * C-025 — Watcher state reads.
 * @provider m3  @consumers m2 (contract page, Registry), m5 (dashboard, release report)
 * @mode sync, in-process, batched read. Map value `null` = no watcher.
 */
export interface WatcherReadService {
  getStatusForRegistryEntries(
    ctx: CallContext,
    registryEntryIds: ReadonlyArray<RegistryEntryId>,
  ): Promise<ReadonlyMap<RegistryEntryId, WatcherStatusView | null>>;
}

/**
 * C-030 — M3 member-removal hook (ADR-027 rule 4.2).
 * @provider m3  @consumers m5 (member removal / org member removal)
 * @mode sync inside M5's removal transaction.
 */
export interface MonitoringMemberHooks {
  removeRecipientInTx(tx: Tx, ctx: CallContext, input: { readonly projectId: ProjectId; readonly userId: UserId }): Promise<{ readonly updatedRuleIds: ReadonlyArray<AlertRuleId> }>;
}

/** M3 dashboard section. */
export interface MonitoringDashboardSummary {
  readonly watcherCountsByState: Readonly<Record<WatcherState, number>>;
  readonly openAlertCount: number;
}

// =====================================================================
// 15. Dashboard and release report composition (C-034, C-035; ADR-027)
// =====================================================================

/** Every module exposes one dashboard read; M5 calls them in parallel. */
export interface DashboardSummaryProvider<S> {
  getDashboardSummary(ctx: CallContext, projectId: ProjectId): Promise<S>;
}
export type PipelineDashboardProvider = DashboardSummaryProvider<PipelineDashboardSummary>;
export type GovernanceDashboardProvider = DashboardSummaryProvider<GovernanceDashboardSummary>;
export type DeploymentDashboardProvider = DashboardSummaryProvider<DeploymentDashboardSummary>;
export type MonitoringDashboardProvider = DashboardSummaryProvider<MonitoringDashboardSummary>;

/** A section that failed shows "unavailable" on its own (ADR-027 rule 6.3). */
export type DashboardSection<S> =
  | { readonly status: 'ok'; readonly data: S }
  | { readonly status: 'unavailable'; readonly code: ErrorCode; readonly correlationId: CorrelationId };

/** HTTP DTO of the project dashboard (JSON; bigint fields serialized as strings by the API layer). */
export interface ProjectDashboard {
  readonly projectId: ProjectId;
  readonly generatedAt: IsoUtcString;
  readonly pipeline: DashboardSection<PipelineDashboardSummary>;
  readonly governance: DashboardSection<GovernanceDashboardSummary>;
  readonly deployments: DashboardSection<DeploymentDashboardSummary>;
  readonly monitoring: DashboardSection<MonitoringDashboardSummary>;
  readonly recentActivity: DashboardSection<ReadonlyArray<AuditEvent>>;
}

/** Live release report, keyed by Registry entry (Gate1 OQ-37). Missing evidence is shown as missing. */
export interface ReleaseReport {
  readonly registryEntryId: RegistryEntryId;
  readonly generatedAt: IsoUtcString;
  readonly release: ReleaseEvidence;
  readonly run: RunEvidence | null;
  readonly artifact: ArtifactDetail | null;
  readonly governance: RunGovernanceView | null;
  readonly scan: ScanSummary | null;
  readonly watcher: WatcherDisplay;
  readonly missing: ReadonlyArray<'run' | 'artifact' | 'governance' | 'scan'>;
}

// =====================================================================
// 16. M5 — Project and organization commands (C-027…C-031; ADR-024, ADR-027)
// =====================================================================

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
  archiveProject(ctx: CallContext, input: { readonly projectId: ProjectId; readonly requestKey: RequestKey }): Promise<Result<{ readonly cancelledQueuedRunIds: ReadonlyArray<RunId> }>>;
  restoreProject(ctx: CallContext, input: { readonly projectId: ProjectId; readonly requestKey: RequestKey }): Promise<Result<void>>;
  /** Archived only; typed confirmation = project name. */
  deleteProject(ctx: CallContext, input: { readonly projectId: ProjectId; readonly confirmationText: string }): Promise<Result<void>>;
  /** Owner only; typed confirmation = organization name. */
  deleteOrganization(ctx: CallContext, input: { readonly organizationId: OrganizationId; readonly confirmationText: string }): Promise<Result<{ readonly archivedProjectIds: ReadonlyArray<ProjectId> }>>;
  transferOwnership(ctx: CallContext, input: { readonly organizationId: OrganizationId; readonly newOwnerUserId: UserId }): Promise<Result<void>>;
}

/**
 * C-030 — Membership commands (ADR-027 rule 4). Sole-PM check with row lock inside the transaction.
 * @provider m5  @consumers web (HTTP); calls MonitoringMemberHooks.removeRecipientInTx
 * @mode sync.
 */
export interface MembershipCommands {
  removeProjectMember(ctx: CallContext, input: { readonly projectId: ProjectId; readonly userId: UserId }): Promise<Result<void>>;
  removeOrgMember(ctx: CallContext, input: { readonly organizationId: OrganizationId; readonly userId: UserId }): Promise<Result<void>>;
  leaveOrganization(ctx: CallContext, input: { readonly organizationId: OrganizationId }): Promise<Result<void>>;
  changeProjectRole(ctx: CallContext, input: { readonly projectId: ProjectId; readonly userId: UserId; readonly role: ProjectRole }): Promise<Result<void>>;
  /** PM only; listed users must be current project Developers (M5_APPROVER_NOT_DEVELOPER). */
  setRunApprovers(ctx: CallContext, input: { readonly projectId: ProjectId; readonly userIds: ReadonlyArray<UserId> }): Promise<Result<void>>;
  setSelfApproval(ctx: CallContext, input: { readonly projectId: ProjectId; readonly allow: boolean }): Promise<Result<void>>;
}

// =====================================================================
// 17. Frontend ↔ backend: HTTP shapes and error display (C-037; ADR-007, IMP-C-043)
// =====================================================================

/** RFC 9457 Problem Details with ChainOps extensions (ADR-007 rule 6). */
export interface ProblemDetails {
  /** `urn:chainops:problem:<code in lowercase kebab-case>` */
  readonly type: `urn:chainops:problem:${string}`;
  readonly title: string;
  readonly status: 400 | 401 | 403 | 404 | 409 | 413 | 422 | 429 | 500 | 503;
  readonly detail: string;
  readonly instance: string;
  readonly code: ErrorCode;
  readonly correlationId: CorrelationId;
  readonly errors?: ReadonlyArray<FieldError>;
  readonly denialReasons?: ReadonlyArray<Reason>;
}

/** Cursor page (ADR-007 rule 10). */
export interface Page<T> {
  readonly items: ReadonlyArray<T>;
  readonly nextCursor: string | null;
  readonly totalCount?: number;
}

/** UI message table owned by the module that defines the codes (ADR-007 rule 9). */
export type ErrorMessageTable = Readonly<Partial<Record<ErrorCode | ReasonCode, string>>>;

/** How the web app shows an error (API-23, API-24). */
export interface ErrorDisplay {
  readonly message: string;
  readonly fieldErrors: Readonly<Record<string, string>>;
  readonly reasons: ReadonlyArray<string>;
  /** Shown for unknown codes and 5xx. */
  readonly correlationId: CorrelationId | null;
  readonly retryAfterSeconds: number | null;
}
export declare function toErrorDisplay(problem: ProblemDetails, tables: ReadonlyArray<ErrorMessageTable>): ErrorDisplay;

/** Action availability for hide/disable (ADR-027 rule 5), from `PermissionService.evaluateMany`. */
export interface ActionAvailability {
  readonly action: PermissionAction;
  readonly visibility: 'shown' | 'disabled' | 'hidden';
  readonly reason: Reason | null;
}

// =====================================================================
// 18. DI tokens (ADR-002 rule 12). Declared here; values created in each module's `public/`.
// =====================================================================

export declare const PERMISSION_SERVICE: unique symbol;
export declare const PROJECT_LIFECYCLE_SERVICE: unique symbol;
export declare const MEMBERS_DIRECTORY: unique symbol;
export declare const CALL_CONTEXT_FACTORY: unique symbol;
export declare const AUDIT_SERVICE: unique symbol;
export declare const NOTIFICATION_SERVICE: unique symbol;
export declare const PROJECT_LIFECYCLE_COMMANDS: unique symbol;
export declare const MEMBERSHIP_COMMANDS: unique symbol;
export declare const IDEMPOTENCY_STORE: unique symbol;
export declare const QUEUE_SERVICE: unique symbol;
export declare const RUN_READ_SERVICE: unique symbol;
export declare const ARTIFACT_READ_SERVICE: unique symbol;
export declare const ENVIRONMENT_READ_SERVICE: unique symbol;
export declare const RPC_CLIENT_FACTORY: unique symbol;
export declare const GITHUB_STATUS_SERVICE: unique symbol;
export declare const PROJECT_SETUP_SERVICE: unique symbol;
export declare const PIPELINE_LIFECYCLE_HOOKS: unique symbol;
export declare const PIPELINE_DASHBOARD: unique symbol;
/** Exported ONLY from `@chainops/m1/signer-internal` (ADR-017 rule 1.2). */
export declare const SIGNER: unique symbol;
export declare const STAGE_SERVICE: unique symbol;
export declare const GOVERNANCE_SERVICE: unique symbol;
export declare const APPROVAL_SERVICE: unique symbol;
export declare const DEPLOYMENT_GATE: unique symbol;
export declare const POLICY_SERVICE: unique symbol;
export declare const SCAN_READ_SERVICE: unique symbol;
export declare const GOVERNANCE_DASHBOARD: unique symbol;
export declare const DEPLOYMENT_ATTEMPT_PORT: unique symbol;
export declare const DEPLOYMENT_LIFECYCLE_HOOKS: unique symbol;
export declare const REGISTRY_READ_SERVICE: unique symbol;
export declare const DEPLOYMENT_DASHBOARD: unique symbol;
export declare const WATCHER_READ_SERVICE: unique symbol;
export declare const MONITORING_MEMBER_HOOKS: unique symbol;
export declare const MONITORING_DASHBOARD: unique symbol;
