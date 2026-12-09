import { FINDING_SEVERITY_VALUES } from "@chainops/contracts";
import { z } from "zod";

const severityList = z
  .array(z.enum(FINDING_SEVERITY_VALUES))
  .refine((values) => new Set(values).size === values.length, "Severity entries must be unique.");

export const policyRulesSchema = z.strictObject({
  schemaVersion: z.literal(1),
  blockOnSeverities: severityList,
  reviewOnSeverities: severityList,
  extraRules: z.tuple([]),
});

export type PolicyRules = z.infer<typeof policyRulesSchema>;
