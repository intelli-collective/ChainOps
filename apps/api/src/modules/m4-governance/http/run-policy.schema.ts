import { FINDING_SEVERITY_VALUES, POLICY_DECISION_VALUES } from "@chainops/contracts";
import { z } from "zod";

const count = z.number().int().nonnegative();
const severities = z.array(z.enum(FINDING_SEVERITY_VALUES));

/** `evaluation` is null when the run never completed the Policy stage; it never means "allowed". */
export const runPolicyResponse = z.strictObject({
  evaluation: z
    .strictObject({
      policyEvaluationId: z.uuid(),
      decision: z.enum(POLICY_DECISION_VALUES),
      reasons: z.array(z.string()),
      policyVersion: z.number().int().positive(),
      blockOnSeverities: severities,
      reviewOnSeverities: severities,
      requireHumanApproval: z.boolean(),
      evaluatedAt: z.iso.datetime(),
      /** The evidence the decision read. */
      compilerVersions: z.array(z.string()),
      tests: z.strictObject({ passed: count, failed: count }),
      findingCounts: z
        .strictObject({
          high: count,
          medium: count,
          low: count,
          informational: count,
          optimization: count,
        })
        .nullable(),
      slitherVersion: z.string().nullable(),
    })
    .nullable(),
});

export type RunPolicyResponse = z.output<typeof runPolicyResponse>;
