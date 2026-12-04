// @provider m4
// @consumers m5 (createDefaultInTx); web (save); reads m1 (C-007)
// C-014 policy save and reevaluation, C-015 default policy (contracts.d.ts §12; ADR-022 rules 5, 7).
import type {
  CallContext,
  FindingSeverity,
  PolicyVersionId,
  ProjectId,
  RequestKey,
  Result,
  RunId,
  Tx,
} from "../common/index.js";
import type { PermissionDenyReason } from "../errors/index.js";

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
  createDefaultInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<{ readonly policyVersionId: PolicyVersionId }>;
  save(
    ctx: CallContext,
    input: PolicySaveInput,
  ): Promise<Result<PolicySaveResult, PermissionDenyReason>>;
}
