// Request schema for POST /api/v1/orgs/{slug}/projects (C-031, M5.4.F01, #163).
// ASSUMPTION: kept inside M5 like orgs.schema.ts (API-21 would put it in packages/contracts,
// which needs the lead).
import { RUNNER_NODE_VERSION_VALUES } from "@chainops/contracts";
import { z } from "zod";

/**
 * The wizard's pipeline step (PipelineConfigDraft). M1's `validatePipelineConfig` owns the rules;
 * this only bounds the shape. ASSUMPTION: 1000 characters per command until M1 sets limits.
 */
const pipelineConfigDraft = z.strictObject({
  nodeVersion: z.enum(RUNNER_NODE_VERSION_VALUES),
  installCommand: z.string().max(1000).optional(),
  compileCommand: z.string().max(1000).optional(),
  testCommand: z.string().max(1000).optional(),
  settings: z.record(z.string(), z.unknown()),
});

/**
 * Name: 1–100 characters after trimming; description: up to 500 (ASSUMPTION: T-07 gives no
 * limits). No `invitations` field: members only until the invitations ticket (#163 scope), so
 * sending one is refused as an unknown field.
 */
export const createProjectBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  description: z.string().trim().max(500).optional(),
  repositoryId: z.uuid(),
  pipelineConfig: pipelineConfigDraft,
});

export type CreateProjectBody = z.infer<typeof createProjectBody>;
