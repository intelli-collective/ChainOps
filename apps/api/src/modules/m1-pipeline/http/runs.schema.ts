// Query schema for GET /api/v1/projects/{projectId}/runs (API-15, ADR-007 rule 10).
import { z } from "zod";

export const listRunsQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    /** Opaque; the server checks it when decoding. Long values are refused here. */
    cursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export type ListRunsQuery = z.output<typeof listRunsQuery>;
