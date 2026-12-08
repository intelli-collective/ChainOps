// Query schema for GET /api/v1/projects/{projectId}/deployments (API-15, ADR-007 rule 10).
import { z } from "zod";

export const listDeploymentsQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export type ListDeploymentsQuery = z.output<typeof listDeploymentsQuery>;
