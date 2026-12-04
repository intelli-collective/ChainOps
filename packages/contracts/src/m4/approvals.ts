// @provider m4
// @consumers web (HTTP via M4 controller); m5 (audit, notification)
// C-012 approval decision command (contracts.d.ts §12; ADR-022 rule 4).
import type {
  ApprovalRecordId,
  CallContext,
  IsoUtcString,
  PolicyVersionId,
  RequestKey,
  Result,
  RunId,
  UserId,
} from "../common/index.js";
import type { PermissionDenyReason } from "../errors/index.js";

export interface DecideRunInput {
  readonly runId: RunId;
  readonly decision: "approve" | "reject";
  readonly note?: string;
  /** Required when decision = reject (M4_REASON_REQUIRED). */
  readonly reason?: string;
  readonly requestKey: RequestKey;
}
export interface ApprovalDecisionRecord {
  readonly approvalRecordId: ApprovalRecordId;
  readonly runId: RunId;
  readonly approvalStatus: "approved" | "rejected";
  readonly approvalSource: "human";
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
  decideRun(
    ctx: CallContext,
    input: DecideRunInput,
  ): Promise<Result<ApprovalDecisionRecord, PermissionDenyReason>>;
}
