import {
  APPROVAL_FILTER_VALUES,
  APPROVAL_SOURCE_VALUES,
  APPROVAL_STATUS_VALUES,
  POLICY_DECISION_VALUES,
} from "@chainops/contracts";
import { z } from "zod";

export const listApprovalsQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.uuidv7().optional(),
  filter: z.enum(APPROVAL_FILTER_VALUES).optional(),
});

export const approvalsPage = z.strictObject({
  items: z.array(
    z.strictObject({
      runId: z.uuid(),
      runNumber: z.number().int().positive(),
      branch: z.string(),
      commitSha: z.string().nullable(),
      startedBy: z.string().nullable(),
      status: z.enum(APPROVAL_STATUS_VALUES),
      source: z.enum(APPROVAL_SOURCE_VALUES).nullable(),
      policyDecision: z.enum(POLICY_DECISION_VALUES).nullable(),
      policyVersion: z.number().int().positive().nullable(),
      policyReasons: z.array(z.string()),
      decidedBy: z.string().nullable(),
      decidedAt: z.iso.datetime().nullable(),
      note: z.string().nullable(),
    }),
  ),
  nextCursor: z.string().nullable(),
});
export type ApprovalsPage = z.output<typeof approvalsPage>;
export type ListApprovalsQuery = z.output<typeof listApprovalsQuery>;
