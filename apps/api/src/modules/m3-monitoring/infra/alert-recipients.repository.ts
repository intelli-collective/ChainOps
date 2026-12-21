// Removing one person from the named recipients of a project's alert rules (C-030, ADR-027 rule
// 4.2). Private to M3. Tables: monitor.alert_rules and monitor.alert_rule_recipients.
import { Injectable } from "@nestjs/common";
import type { AlertRuleId, ProjectId, UserId } from "@chainops/contracts";
import { and, asc, eq, inArray, notExists } from "drizzle-orm";
import type { Tx } from "../../../platform/db/database.service.js";
import { alertRuleRecipients, alertRules } from "./tables/alert-rules.table.js";

@Injectable()
export class AlertRecipientsRepository {
  /**
   * The IDs of the project's rules that named `userId`, after removing the name; empty when none
   * did. The rule rows are locked in ID order, the same lock evaluation takes.
   * ASSUMPTION (M3 to confirm): a rule left with no named recipient switches to the project's
   * default recipients. Evaluation already treats an empty list that way; storing it keeps the
   * rule editable and lets the screen show who is notified. If wrong, drop the last update.
   */
  async removeFromProjectInTx(tx: Tx, projectId: ProjectId, userId: UserId) {
    const namingTheUser = tx
      .select({ ruleId: alertRuleRecipients.ruleId })
      .from(alertRuleRecipients)
      .where(eq(alertRuleRecipients.userId, userId));
    const rules = await tx
      .select({ id: alertRules.id })
      .from(alertRules)
      .where(and(eq(alertRules.projectId, projectId), inArray(alertRules.id, namingTheUser)))
      .orderBy(asc(alertRules.id))
      .for("update");
    if (rules.length === 0) return [] as AlertRuleId[];
    const ruleIds = rules.map((rule) => rule.id);
    await tx
      .delete(alertRuleRecipients)
      .where(
        and(inArray(alertRuleRecipients.ruleId, ruleIds), eq(alertRuleRecipients.userId, userId)),
      );
    await tx
      .update(alertRules)
      .set({ defaultRecipients: true })
      .where(
        and(
          inArray(alertRules.id, ruleIds),
          notExists(
            tx
              .select({ ruleId: alertRuleRecipients.ruleId })
              .from(alertRuleRecipients)
              .where(eq(alertRuleRecipients.ruleId, alertRules.id)),
          ),
        ),
      );
    return ruleIds;
  }
}
