import {
  APPROVAL_FILTER_VALUES,
  APPROVAL_SOURCE_VALUES,
  APPROVAL_STATUS_VALUES,
  POLICY_DECISION_VALUES,
} from "@chainops/contracts";
import { z } from "zod";

export const listApprovalsQuery = z
  .strictObject({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.uuidv7().optional(),
    filter: z.enum(APPROVAL_FILTER_VALUES).optional(),
    search: z.string().trim().min(1).max(120).optional(),
    reviewer: z
      .string()
      .refine(
        (value) => value === "system" || z.uuid().safeParse(value).success,
        "Reviewer must be a user ID or system.",
      )
      .optional(),
    decidedFrom: z.iso.date().optional(),
    decidedThrough: z.iso.date().optional(),
  })
  .refine(
    ({ decidedFrom, decidedThrough }) =>
      !decidedFrom || !decidedThrough || decidedFrom <= decidedThrough,
    { path: ["decidedThrough"], message: "End date must be on or after start date." },
  );

export const approvalItem = z.strictObject({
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
});

export const approvalReview = approvalItem.extend({
  policyDecision: z.enum(POLICY_DECISION_VALUES),
  policyVersion: z.number().int().positive(),
  canDecide: z.boolean(),
  isOwnRun: z.boolean(),
  restriction: z
    .enum(["closed", "archived", "self_approval_disabled", "reviewer_required"])
    .nullable(),
});

export const approvalDecisionBody = z.discriminatedUnion("decision", [
  z.strictObject({ decision: z.literal("approve"), note: z.string().optional() }),
  z.strictObject({ decision: z.literal("reject"), reason: z.string().optional() }),
]);

export const approvalDecisionRecord = z.strictObject({
  approvalRecordId: z.uuid(),
  runId: z.uuid(),
  approvalStatus: z.enum(["approved", "rejected"]),
  approvalSource: z.literal("human"),
  reviewerUserId: z.uuid(),
  isSelfApproval: z.boolean(),
  policyVersionId: z.uuid(),
  decidedAt: z.iso.datetime(),
});

export const approvalsPage = z.strictObject({
  items: z.array(approvalItem),
  nextCursor: z.string().nullable(),
  reviewers: z.array(z.strictObject({ id: z.uuid(), name: z.string() })),
});
export type ApprovalReview = z.output<typeof approvalReview>;
export type ApprovalItem = z.output<typeof approvalItem>;
export type ApprovalDecisionBody = z.output<typeof approvalDecisionBody>;
export type ApprovalsPage = z.output<typeof approvalsPage>;
export type ListApprovalsQuery = z.output<typeof listApprovalsQuery>;
