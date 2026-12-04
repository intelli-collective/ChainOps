// @provider m5 (notification catalogue, C-005; producers m1-m4)
// @consumers m1, m2, m3, m4, m5
// Typed notification data and recipient hints (contracts.d.ts §7; Jobs-and-Events.md §4).
// Here because the `m5.deliver-notification` payload carries them. T-P-006 re-exports these
// from the m5 folder; it must not redefine them.
import { z } from "zod";
import type {
  Address,
  AlertId,
  AlertRuleId,
  CommitSha,
  DeploymentAttemptId,
  EnvironmentId,
  RegistryEntryId,
  RunId,
  TxHash,
  UserId,
  WeiString,
} from "../common/brands.js";
import type {
  AlertSeverity,
  DeploymentFailureReason,
  Network,
  NotificationType,
  RunFailedOutcome,
  RunTrigger,
} from "../common/enums.js";
import {
  ALERT_SEVERITY_VALUES,
  DEPLOYMENT_FAILURE_REASON_VALUES,
  NETWORK_VALUES,
  RUN_FAILED_OUTCOME_VALUES,
  RUN_TRIGGER_VALUES,
} from "../common/enums.js";
import type { BlockedBeforeSigningDetail } from "../errors/reason-codes.js";
import { PREFLIGHT_REASON_VALUES, SIGNER_REFUSAL_CODE_VALUES } from "../errors/reason-codes.js";
import { address, commitSha, txHash, uuidOf, weiString } from "../common/zod.js";

/** Typed notification data per type (PROPOSED field lists). */
export interface NotificationDataByType {
  "run.failed": {
    readonly runId: RunId;
    readonly runNumber: number;
    readonly outcome: RunFailedOutcome;
    readonly branch: string;
    readonly commitSha: CommitSha;
    readonly trigger: RunTrigger;
  };
  "run.awaiting_approval": {
    readonly runId: RunId;
    readonly runNumber: number;
    readonly policyDecision: "allowed" | "review_required";
    readonly policyVersion: number;
    readonly reviewReasons: ReadonlyArray<string>;
  };
  "run.approved": {
    readonly runId: RunId;
    readonly runNumber: number;
    readonly decidedByUserId: UserId;
    readonly note?: string;
  };
  "run.rejected": {
    readonly runId: RunId;
    readonly runNumber: number;
    readonly decidedByUserId: UserId;
    readonly reason: string;
  };
  "wallet.balance_low": {
    readonly environmentId: EnvironmentId;
    readonly environmentName: string;
    readonly walletAddress: Address;
    readonly balanceWei: WeiString;
    readonly thresholdWei: WeiString;
  };
  "deployment.confirmed": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly runId: RunId;
    readonly environmentId: EnvironmentId;
    readonly network: Network;
    readonly contractName: string;
    readonly contractAddress: Address;
    readonly txHash: TxHash;
  };
  "deployment.failed": {
    readonly deploymentAttemptId: DeploymentAttemptId;
    readonly runId: RunId;
    readonly environmentId: EnvironmentId;
    readonly network: Network;
    readonly contractName: string;
    readonly failureReason: DeploymentFailureReason;
    readonly detailCode?: BlockedBeforeSigningDetail;
    readonly txHash?: TxHash;
  };
  "alert.triggered": {
    readonly alertId: AlertId;
    readonly ruleId: AlertRuleId;
    readonly ruleName: string;
    readonly severity: AlertSeverity;
    readonly registryEntryId: RegistryEntryId;
    readonly reopened: boolean;
  };
}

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

// ASSUMPTION: run and policy numbers are positive integers; free-text fields are non-empty
// except the optional `note`. The docs give types only.
const runNumber = z.number().int().positive();
const name = z.string().min(1);
const blockedBeforeSigningDetail = z.enum([
  ...new Set<BlockedBeforeSigningDetail>([
    ...PREFLIGHT_REASON_VALUES,
    ...SIGNER_REFUSAL_CODE_VALUES,
  ]),
] as [BlockedBeforeSigningDetail, ...BlockedBeforeSigningDetail[]]);

/** Strict schema of each notification type's `data`. */
export const NOTIFICATION_DATA_SCHEMAS = {
  "run.failed": z.strictObject({
    runId: uuidOf<RunId>(),
    runNumber,
    outcome: z.enum(RUN_FAILED_OUTCOME_VALUES),
    branch: name,
    commitSha,
    trigger: z.enum(RUN_TRIGGER_VALUES),
  }),
  "run.awaiting_approval": z.strictObject({
    runId: uuidOf<RunId>(),
    runNumber,
    policyDecision: z.enum(["allowed", "review_required"]),
    policyVersion: z.number().int().positive(),
    reviewReasons: z.array(z.string()).readonly(),
  }),
  "run.approved": z.strictObject({
    runId: uuidOf<RunId>(),
    runNumber,
    decidedByUserId: uuidOf<UserId>(),
    note: z.string().optional(),
  }),
  "run.rejected": z.strictObject({
    runId: uuidOf<RunId>(),
    runNumber,
    decidedByUserId: uuidOf<UserId>(),
    reason: name,
  }),
  "wallet.balance_low": z.strictObject({
    environmentId: uuidOf<EnvironmentId>(),
    environmentName: name,
    walletAddress: address,
    balanceWei: weiString,
    thresholdWei: weiString,
  }),
  "deployment.confirmed": z.strictObject({
    deploymentAttemptId: uuidOf<DeploymentAttemptId>(),
    runId: uuidOf<RunId>(),
    environmentId: uuidOf<EnvironmentId>(),
    network: z.enum(NETWORK_VALUES),
    contractName: name,
    contractAddress: address,
    txHash,
  }),
  "deployment.failed": z.strictObject({
    deploymentAttemptId: uuidOf<DeploymentAttemptId>(),
    runId: uuidOf<RunId>(),
    environmentId: uuidOf<EnvironmentId>(),
    network: z.enum(NETWORK_VALUES),
    contractName: name,
    failureReason: z.enum(DEPLOYMENT_FAILURE_REASON_VALUES),
    detailCode: blockedBeforeSigningDetail.optional(),
    txHash: txHash.optional(),
  }),
  "alert.triggered": z.strictObject({
    alertId: uuidOf<AlertId>(),
    ruleId: uuidOf<AlertRuleId>(),
    ruleName: name,
    severity: z.enum(ALERT_SEVERITY_VALUES),
    registryEntryId: uuidOf<RegistryEntryId>(),
    reopened: z.boolean(),
  }),
} as const satisfies {
  readonly [T in NotificationType]: z.ZodType<NotificationDataByType[T], unknown>;
};

export const recipientHints = z.strictObject({
  actorUserId: uuidOf<UserId>().optional(),
  authorUserId: uuidOf<UserId>().nullable().optional(),
  deployerUserId: uuidOf<UserId>().optional(),
  namedRecipientUserIds: z.array(uuidOf<UserId>()).readonly().optional(),
});
