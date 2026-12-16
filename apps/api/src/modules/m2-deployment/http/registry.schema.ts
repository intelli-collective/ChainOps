// Request/query schemas for /api/v1/projects/{projectId}/registry (API-15, #244).
import { z } from "zod";

export const listRegistryQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(200).optional(),
  })
  .strict();

export type ListRegistryQuery = z.output<typeof listRegistryQuery>;
