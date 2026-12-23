import { Injectable } from "@nestjs/common";
import type { AlertRuleId, CallContext, ProjectId, RegistryEntryId } from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";
import type { AlertRuleSource, EvaluationRule } from "../application/alert-rule-source.js";
import { AlertRulesRepository } from "./alert-rules.repository.js";

/** Reads #206 rules for evaluation. The row lock serialises evaluation with enable/disable. */
@Injectable()
export class AlertRuleSourceAdapter implements AlertRuleSource {
  constructor(private readonly rules: AlertRulesRepository) {}

  async findLockedInTx(
    tx: Tx,
    ctx: CallContext,
    ruleId: AlertRuleId,
  ): Promise<EvaluationRule | null> {
    if (!ctx.projectId) return null;
    const row = await this.rules.findInTx(tx, ctx.projectId, ruleId, true);
    if (!row) return null;
    // Default recipients: no named hint, so M5 applies its project default (ADR-028).
    const recipientUserIds = row.defaultRecipients
      ? []
      : await this.rules.recipientIdsInTx(tx, row.id);
    const base = {
      id: row.id,
      projectId: row.projectId,
      registryEntryId: row.registryEntryId,
      version: row.version,
      name: row.name,
      contractName: row.contractName,
      contractAddress: row.contractAddress.toLowerCase(),
      severity: row.severity,
      threshold: row.threshold,
      windowMinutes: row.windowMinutes,
      enabled: row.enabled,
      recipientUserIds,
    };
    // Row is stored, not statically typed; eventSignature's nullability must match type (ADR-023 r6).
    return row.type === "transaction"
      ? { ...base, type: "transaction", eventSignature: null }
      : { ...base, type: "event", eventSignature: row.eventSignature! };
  }

  enabledForTargetInTx(tx: Tx, projectId: ProjectId, registryEntryId: RegistryEntryId) {
    return this.rules.enabledForTargetInTx(tx, projectId, registryEntryId);
  }
}
