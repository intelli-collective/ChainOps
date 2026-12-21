// C-030 M3 member-removal hook (#218, ADR-027 rule 4.2). Runs inside M5's removal transaction,
// so the membership and the recipient change commit together. M5 has already checked permission
// and records the member audit event (`m5.member.removed` / `m5.member.left`).
import { Injectable } from "@nestjs/common";
import type { CallContext, m3, ProjectId, Tx, UserId } from "@chainops/contracts";
import type { Tx as DbTx } from "../../../platform/db/database.service.js";
import { AlertRecipientsRepository } from "../infra/alert-recipients.repository.js";

@Injectable()
export class MemberHooksService implements m3.MonitoringMemberHooks {
  constructor(private readonly recipients: AlertRecipientsRepository) {}

  /** Removing someone who is not a recipient is a no-op success (C-030). */
  async removeRecipientInTx(
    tx: Tx,
    _ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId },
  ) {
    const updatedRuleIds = await this.recipients.removeFromProjectInTx(
      tx as DbTx,
      input.projectId,
      input.userId,
    );
    return { updatedRuleIds };
  }
}
