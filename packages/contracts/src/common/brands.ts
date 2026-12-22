// @provider platform (lead, packages/contracts)
// @consumers m1, m2, m3, m4, m5, web
// Primitive and branded types (contracts.d.ts §1, ADR-005).

declare const __brand: unique symbol;
/** Nominal ("branded") type: a plain string at runtime, but not interchangeable at compile time. */
export type Brand<T, B extends string> = T & { readonly [__brand]: B };

/** UUID v7 string (ADR-005 rule 1). */
export type Uuid = Brand<string, "Uuid">;

export type UserId = Brand<string, "UserId">;
export type OrganizationId = Brand<string, "OrganizationId">;
export type ProjectId = Brand<string, "ProjectId">;
export type InvitationId = Brand<string, "InvitationId">;
export type GitHubInstallationId = Brand<string, "GitHubInstallationId">;
export type RepositoryId = Brand<string, "RepositoryId">;
export type WebhookDeliveryId = Brand<string, "WebhookDeliveryId">;
export type PipelineConfigVersionId = Brand<string, "PipelineConfigVersionId">;
export type RunId = Brand<string, "RunId">;
export type ArtifactId = Brand<string, "ArtifactId">;
export type EnvironmentId = Brand<string, "EnvironmentId">;
export type WalletId = Brand<string, "WalletId">;
export type PolicyVersionId = Brand<string, "PolicyVersionId">;
export type PolicyEvaluationId = Brand<string, "PolicyEvaluationId">;
export type ScanId = Brand<string, "ScanId">;
export type FindingId = Brand<string, "FindingId">;
export type ApprovalRecordId = Brand<string, "ApprovalRecordId">;
export type DeploymentAttemptId = Brand<string, "DeploymentAttemptId">;
export type RegistryEntryId = Brand<string, "RegistryEntryId">;
export type WatcherId = Brand<string, "WatcherId">;
export type AlertRuleId = Brand<string, "AlertRuleId">;
export type AlertId = Brand<string, "AlertId">;
export type WatcherFailureId = Brand<string, "WatcherFailureId">;
export type AuditEventId = Brand<string, "AuditEventId">;
export type NotificationEventId = Brand<string, "NotificationEventId">;
export type JobId = Brand<string, "JobId">;

/** Request ID from Caddy or a new UUID v7 (ADR-007 rule 16, ADR-008 rule 26). */
export type CorrelationId = Brand<string, "CorrelationId">;
/** Client `Idempotency-Key` value, UUID (ADR-007 rule 12). */
export type RequestKey = Brand<string, "RequestKey">;

/** ISO 8601 UTC with milliseconds and `Z`, e.g. "2027-01-15T09:30:12.345Z" (ADR-005 rule 6). */
export type IsoUtcString = Brand<string, "IsoUtcString">;
/** Integer wei as a decimal string, e.g. "15000000000000000" (ADR-005 rule 13). JSON only. */
export type WeiString = Brand<string, "WeiString">;
/** Unsigned 64-bit integer as a decimal string (gas, nonce, log index). JSON only. */
export type Uint64String = Brand<string, "Uint64String">;
/** Block number as a decimal string. JSON only. */
export type BlockNumberString = Brand<string, "BlockNumberString">;
/** Integer milliseconds (ADR-005 rule 8). */
export type DurationMs = number;

export type Hex = `0x${string}`;
/** Lowercase `0x` + 40 hex in storage; EIP-55 casing in API responses (ADR-005 rule 16). */
export type Address = Brand<Hex, "Address">;
/** Lowercase `0x` + 64 hex (ADR-005 rule 17). */
export type TxHash = Brand<Hex, "TxHash">;
export type BlockHash = Brand<Hex, "BlockHash">;
/** SHA-256 of the exact stored artifact bytes, lowercase hex, 64 chars, no `0x` (Gate1 OQ-30). */
export type Sha256Hex = Brand<string, "Sha256Hex">;
/** Git commit SHA, 40 lowercase hex. */
export type CommitSha = Brand<string, "CommitSha">;

/** Only two chains exist (BR-008). Chain ID travels as a JSON number (ADR-005 rule 15). */
export const CHAIN_ID_VALUES = [31337, 11155111] as const;
export type ChainId = (typeof CHAIN_ID_VALUES)[number];
