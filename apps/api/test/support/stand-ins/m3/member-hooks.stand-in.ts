// Stand-in for M3's C-030 member-removal hook (TST-10, TST-11; ADR-027 rule 4.2).
// In memory only: tests seed alert rules and their recipients through the constructor.
// The real hook runs inside M5's removal transaction; the stand-in ignores `tx`.
import type { AlertRuleId, CallContext, m3, ProjectId, Tx, UserId } from "@chainops/contracts";

type MonitoringMemberHooks = m3.MonitoringMemberHooks;

/** One seeded alert rule with the users it notifies. */
export interface AlertRuleRecipientsSeed {
  readonly id: AlertRuleId;
  readonly projectId: ProjectId;
  readonly recipientUserIds: ReadonlyArray<UserId>;
}

export class MonitoringMemberHooksStandIn implements MonitoringMemberHooks {
  private readonly rules: Map<AlertRuleId, { projectId: ProjectId; recipients: Set<UserId> }>;

  constructor(seed: ReadonlyArray<AlertRuleRecipientsSeed> = []) {
    this.rules = new Map(
      seed.map((rule) => [
        rule.id,
        { projectId: rule.projectId, recipients: new Set(rule.recipientUserIds) },
      ]),
    );
  }

  /** Removing a user who is not a recipient is a no-op success (C-030). */
  removeRecipientInTx(
    _tx: Tx,
    _ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly userId: UserId },
  ): Promise<{ readonly updatedRuleIds: ReadonlyArray<AlertRuleId> }> {
    const updatedRuleIds: AlertRuleId[] = [];
    for (const [id, rule] of this.rules) {
      if (rule.projectId === input.projectId && rule.recipients.delete(input.userId)) {
        updatedRuleIds.push(id);
      }
    }
    return Promise.resolve({ updatedRuleIds });
  }

  /** Test helper: the current recipients of one rule (empty when the rule is unknown). */
  recipientsOf(ruleId: AlertRuleId): ReadonlyArray<UserId> {
    return [...(this.rules.get(ruleId)?.recipients ?? [])];
  }
}
