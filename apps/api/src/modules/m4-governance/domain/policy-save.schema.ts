import { z } from "zod";
import { policyRulesSchema } from "./policy-rules.schema.js";

export const releasePolicyDraft = policyRulesSchema.omit({ schemaVersion: true }).extend({
  requireHumanApproval: z.boolean(),
});

export const policySaveBody = z.strictObject({
  basePolicyVersionId: z.uuidv7(),
  policy: releasePolicyDraft,
  reevaluatePending: z.boolean(),
});
