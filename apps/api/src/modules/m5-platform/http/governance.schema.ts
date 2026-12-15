// Schemas for the project governance routes (ticket #414). ASSUMPTION: kept inside M5 like
// orgs.schema.ts (API-21 would put them in packages/contracts, which needs the lead).
import { z } from "zod";

export const selfApprovalBody = z.strictObject({ allow: z.boolean() });
export type SelfApprovalBody = z.infer<typeof selfApprovalBody>;

/** The project's self-approval setting; `false` until a PM turns it on. */
export const governanceSettings = z.strictObject({ allowSelfApproval: z.boolean() });
export type GovernanceSettings = z.infer<typeof governanceSettings>;
