// @provider m3
// @consumers m5 (member removal, org member removal)
// C-030 M3 member-removal hook (contracts.d.ts §14; ADR-027 rule 4.2).
import type { AlertRuleId, CallContext, ProjectId, Tx, UserId } from "../common/index.js";

/**
 * C-030 — M3 member-removal hook (ADR-027 rule 4.2).
 * @provider m3  @consumers m5 (member removal / org member removal)
 * @mode sync inside M5's removal transaction.
 */
export interface MonitoringMemberHooks {
  removeRecipientInTx(
    tx: Tx,
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId },
  ): Promise<{ readonly updatedRuleIds: ReadonlyArray<AlertRuleId> }>;
}
