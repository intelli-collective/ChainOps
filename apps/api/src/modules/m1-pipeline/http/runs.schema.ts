// Query schema for GET /api/v1/projects/{projectId}/runs (API-15, ADR-007 rule 10).
import { STAGE_NAME_VALUES } from "@chainops/contracts";
import { z } from "zod";

export const listRunsQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    /** Opaque; the server checks it when decoding. Long values are refused here. */
    cursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export type ListRunsQuery = z.output<typeof listRunsQuery>;

/** `GET /api/v1/projects/{projectId}/runs/{runNumber}/log?stage=<StageName>`. */
export const runLogQuery = z.object({ stage: z.enum(STAGE_NAME_VALUES) }).strict();

export type RunLogQuery = z.output<typeof runLogQuery>;

export const runLogResponse = z
  .object({
    /** Masked and size-capped plain text; empty until the stage has finished. */
    text: z.string(),
    truncated: z.boolean(),
  })
  .strict();
