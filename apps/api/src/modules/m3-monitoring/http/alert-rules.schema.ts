// Feature-local HTTP schemas like M5's projects.schema.ts; no shared facade change.
import { ALERT_RULE_TYPE_VALUES, ALERT_SEVERITY_VALUES } from "@chainops/contracts";
import { z } from "zod";

const baseRuleFields = {
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).default(""),
  severity: z.enum(ALERT_SEVERITY_VALUES),
  registryEntryId: z.uuidv7(),
  threshold: z
    .string()
    .regex(/^(0|[1-9][0-9]{0,18})$/)
    .refine(
      (value) => /^(0|[1-9][0-9]{0,18})$/.test(value) && BigInt(value) <= 9223372036854775807n,
      "Use a nonnegative whole count within the storage limit.",
    ),
  windowMinutes: z.number().int().positive().max(2147483647),
  enabled: z.boolean(),
  recipientEmails: z
    .array(
      z
        .email()
        .max(254)
        .transform((value) => value.toLowerCase()),
    )
    .max(100)
    .default([]),
};
/** ADR-023 r6: Transaction rules count failed direct transactions; no event signature. */
const createEventRuleBody = z.strictObject({
  ...baseRuleFields,
  type: z.literal("event"),
  eventSignature: z.string().min(3).max(2048),
});
const createTransactionRuleBody = z.strictObject({
  ...baseRuleFields,
  type: z.literal("transaction"),
});
export const createAlertRuleBody = z.discriminatedUnion("type", [
  createEventRuleBody,
  createTransactionRuleBody,
]);
export type CreateAlertRuleBody = z.output<typeof createAlertRuleBody>;
/** Full replacement of the editable fields; expectedVersion guards against lost updates. */
export const updateAlertRuleBody = z.discriminatedUnion("type", [
  createEventRuleBody.extend({ expectedVersion: z.number().int().positive().max(2147483647) }),
  createTransactionRuleBody.extend({
    expectedVersion: z.number().int().positive().max(2147483647),
  }),
]);
export type UpdateAlertRuleBody = z.output<typeof updateAlertRuleBody>;
export const alertRuleStatusBody = z.strictObject({ enabled: z.boolean() });
export type AlertRuleStatusBody = z.output<typeof alertRuleStatusBody>;

export const listAlertRulesQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(200).optional(),
});
export type ListAlertRulesQuery = z.output<typeof listAlertRulesQuery>;

export const alertRuleResponse = z.strictObject({
  id: z.uuidv7(),
  name: z.string(),
  description: z.string(),
  type: z.enum(ALERT_RULE_TYPE_VALUES),
  severity: z.enum(ALERT_SEVERITY_VALUES),
  registryEntryId: z.uuidv7(),
  contractName: z.string(),
  contractAddress: z.string(),
  /** Null for Transaction rules. */
  eventSignature: z.string().nullable(),
  threshold: z.string(),
  windowMinutes: z.number().int(),
  enabled: z.boolean(),
  version: z.number().int(),
  createdAt: z.iso.datetime(),
});
export const alertRuleDetailResponse = alertRuleResponse.extend({
  /** Named recipients; empty when the rule uses the project's default recipients. */
  recipientEmails: z.array(z.string()),
  defaultRecipients: z.boolean(),
  canManage: z.boolean(),
});
export const alertRulesResponse = z.strictObject({
  items: z.array(alertRuleResponse),
  nextCursor: z.string().nullable(),
  canManage: z.boolean(),
});
export const alertRuleTargetsResponse = z.strictObject({
  items: z.array(
    z.strictObject({
      registryEntryId: z.uuidv7(),
      contractName: z.string(),
      contractAddress: z.string(),
      events: z.array(z.string()),
    }),
  ),
});
export type AlertRuleView = z.output<typeof alertRuleResponse>;
export type AlertRulesView = z.output<typeof alertRulesResponse>;
export type AlertRuleDetailView = z.output<typeof alertRuleDetailResponse>;
export type AlertRuleTargetsView = z.output<typeof alertRuleTargetsResponse>;
