import { ALERT_SEVERITY_VALUES, ALERT_STATE_VALUES } from "@chainops/contracts";
import { z } from "zod";
export const alertsQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(10),
  cursor: z.uuidv7().optional(),
  state: z.enum(ALERT_STATE_VALUES).optional(),
});
export const alertView = z.strictObject({
  id: z.uuidv7(),
  ruleId: z.uuidv7(),
  ruleVersion: z.number().int().positive(),
  registryEntryId: z.uuidv7(),
  ruleName: z.string(),
  contractName: z.string(),
  contractAddress: z.string(),
  eventSignature: z.string(),
  severity: z.enum(ALERT_SEVERITY_VALUES),
  state: z.enum(ALERT_STATE_VALUES),
  occurrences: z.string(),
  firstTriggeredAt: z.iso.datetime(),
  lastTriggeredAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
});
export const alertsPage = z.strictObject({
  items: z.array(alertView),
  nextCursor: z.uuidv7().nullable(),
});
export const alertDetail = alertView.extend({
  windows: z.array(
    z.strictObject({
      start: z.iso.datetime(),
      end: z.iso.datetime(),
      observedCount: z.string(),
      /** Set when a chain reorganization took this window's evidence back (ADR-023 r5.3). */
      invalidatedAt: z.iso.datetime().nullable(),
    }),
  ),
  windowsLimited: z.boolean(),
});
/** Body of acknowledge / resolve / reopen: the state the member saw and an optional note. */
export const alertCommandBody = z.strictObject({
  expectedState: z.enum(ALERT_STATE_VALUES),
  note: z.string().trim().min(1).max(1000).nullable().default(null),
});
export type AlertCommandBody = z.infer<typeof alertCommandBody>;
