// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// Reason codes (Error-Codes.md §3, contracts.d.ts §3). No module prefix: one reason can come from several places.

/** Permission refusal reasons from `can()` (ADR-020 rule 1.1). Unprefixed reason codes. */
export const PERMISSION_DENY_REASON_VALUES = [
  "NOT_AUTHENTICATED",
  "EMAIL_NOT_VERIFIED",
  "NOT_ORG_MEMBER",
  "NOT_PROJECT_MEMBER",
  "ROLE_INSUFFICIENT",
  "NOT_ON_APPROVER_LIST",
  "SELF_APPROVAL_DISABLED",
  "PROJECT_ARCHIVED",
  "OWNER_PROTECTED",
  "OWNER_MUST_TRANSFER",
  "SOLE_PM",
  "SYSTEM_ACTION_NOT_ALLOWED",
  "PROJECT_NOT_FOUND",
] as const;
export type PermissionDenyReason = (typeof PERMISSION_DENY_REASON_VALUES)[number];

/** Deployment-gate denial reasons (ADR-022 rule 8.2). All applicable reasons are returned together. */
export const GATE_DENIAL_REASON_VALUES = [
  "NO_APPROVAL_ENTRY",
  "NOT_RELEASE_BRANCH",
  "POLICY_BLOCKED",
  "POLICY_EVALUATION_MISSING",
  "APPROVAL_PENDING",
  "APPROVAL_REJECTED",
  "AUTO_APPROVAL_LOCAL_ONLY",
] as const;
export type GateDenialReason = (typeof GATE_DENIAL_REASON_VALUES)[number];

/** Signer refusal codes (ADR-017 rule 2.2). Carried in `SignerError.reason`. */
export const SIGNER_REFUSAL_CODE_VALUES = [
  "ENVIRONMENT_NOT_FOUND",
  "ATTEMPT_NOT_AWAITING_SIGNATURE",
  "PROJECT_ARCHIVED",
  "APPROVAL_NOT_VALID",
  "APPROVAL_SOURCE_NOT_ALLOWED",
  "RUN_NOT_MAIN",
  "CHAIN_MISMATCH",
  "NETWORK_NOT_ALLOWED",
  "NOT_CONTRACT_CREATION",
  "ARTIFACT_MISMATCH",
  "VALUE_NOT_ALLOWED",
  "GAS_LIMIT_EXCEEDED",
  "NONCE_MISMATCH",
  "WALLET_MISMATCH",
  "DECRYPTION_FAILED",
  "SIGNER_UNAVAILABLE",
] as const;
export type SignerRefusalCode = (typeof SIGNER_REFUSAL_CODE_VALUES)[number];

/**
 * M2 preflight / pre-sign re-check reasons (ADR-025 rule 2.1, 2.5). PROPOSED names.
 * Includes every GateDenialReason. Also used as the detail code of "Blocked before signing".
 */
export const PREFLIGHT_REASON_VALUES = [
  ...GATE_DENIAL_REASON_VALUES,
  "PERMISSION_REVOKED",
  "PROJECT_ARCHIVED",
  "RUN_NOT_PASSED",
  "ARTIFACT_NOT_IN_RUN",
  "ARTIFACT_NOT_DEPLOYABLE",
  "ARTIFACT_INTEGRITY_FAILED",
  "ENVIRONMENT_NOT_IN_PROJECT",
  "NETWORK_NOT_ALLOWED",
  "WRONG_CHAIN",
  "RPC_UNAVAILABLE",
  "WALLET_NOT_READY",
  "WALLET_BUSY",
  "INSUFFICIENT_BALANCE",
  "CONSTRUCTOR_ARGS_INVALID",
  "VALUE_NOT_ALLOWED",
  "ESTIMATE_FAILED",
  "GAS_LIMIT_EXCEEDED",
] as const;
export type PreflightReason = (typeof PREFLIGHT_REASON_VALUES)[number];

/** Detail code stored on a Failed "Blocked before signing" attempt. */
export type BlockedBeforeSigningDetail = PreflightReason | SignerRefusalCode;

/** Run-admission refusal reasons (ADR-019 rule 8.3). */
export const RUN_ADMISSION_REASON_VALUES = [
  "QUOTA_EXCEEDED",
  "RUNS_DISABLED",
  "PROJECT_ARCHIVED",
] as const;
export type RunAdmissionReason = (typeof RUN_ADMISSION_REASON_VALUES)[number];

/** Every reason code that may appear in `reasons` / `denialReasons`. */
export type ReasonCode =
  | PermissionDenyReason
  | GateDenialReason
  | SignerRefusalCode
  | PreflightReason
  | RunAdmissionReason;
