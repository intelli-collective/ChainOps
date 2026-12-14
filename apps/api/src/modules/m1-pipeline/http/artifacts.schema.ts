// Query schema for GET /api/v1/projects/{projectId}/artifacts (API-15, ADR-007 rule 10).
import { ARTIFACT_KIND_VALUES } from "@chainops/contracts";
import { z } from "zod";

export const listArtifactsQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    /**
     * Opaque; the server checks it when decoding. It holds a source path of up to 512
     * characters, which can be three bytes each.
     */
    cursor: z.string().min(1).max(4000).optional(),
    kind: z.enum(ARTIFACT_KIND_VALUES).optional(),
    runNumber: z.coerce.number().int().min(1).max(2_147_483_647).optional(),
    /** Contract name, compiled file, source path or commit. */
    q: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .refine((value) => !value.includes("\0"), { message: "Invalid search text." })
      .optional(),
  })
  .strict();

export type ListArtifactsQuery = z.output<typeof listArtifactsQuery>;
