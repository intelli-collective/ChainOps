import type {
  AlertRuleId,
  AlertSeverity,
  CallContext,
  ProjectId,
  RegistryEntryId,
  UserId,
} from "@chainops/contracts";
import type { Tx } from "../../../platform/db/database.service.js";

type EvaluationRuleBase = {
  id: AlertRuleId;
  projectId: ProjectId;
  registryEntryId: RegistryEntryId;
  version: number;
  name: string;
  contractName: string;
  contractAddress: string;
  severity: AlertSeverity;
  threshold: bigint;
  windowMinutes: number;
  enabled: boolean;
  recipientUserIds: readonly UserId[];
};
/** Private M3 port over #206 rules; the adapter re-reads and locks the rule in the caller's transaction.
 * A discriminated union so `eventSignature` narrows with `type` (null only for Transaction rules, ADR-023 r6). */
export type EvaluationRule =
  | (EvaluationRuleBase & { type: "event"; eventSignature: string })
  | (EvaluationRuleBase & { type: "transaction"; eventSignature: null });
export interface AlertRuleSource {
  findLockedInTx(tx: Tx, ctx: CallContext, ruleId: AlertRuleId): Promise<EvaluationRule | null>;
  /** Enabled rule IDs for one watched contract, in the caller's project only. */
  enabledForTargetInTx(
    tx: Tx,
    projectId: ProjectId,
    registryEntryId: RegistryEntryId,
  ): Promise<AlertRuleId[]>;
}
export const ALERT_RULE_SOURCE = Symbol("m3.alert-rule-source");
