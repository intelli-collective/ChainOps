import { z } from "zod";
import { policySaveBody, releasePolicyDraft } from "../domain/policy-save.schema.js";

export { policySaveBody };
export const policySaveResult = z.strictObject({
  policyVersionId: z.uuid(),
  policyVersion: z.number().int().positive(),
  reevaluatedRunIds: z.array(z.uuid()),
  newlyBlockedRunIds: z.array(z.uuid()),
});
export const projectPolicy = z.strictObject({
  policyVersionId: z.uuid(),
  policyVersion: z.number().int().positive(),
  policy: releasePolicyDraft,
  createdAt: z.iso.datetime(),
  canEdit: z.boolean(),
  canChangeHumanApproval: z.boolean(),
});
export type ProjectPolicy = z.output<typeof projectPolicy>;
