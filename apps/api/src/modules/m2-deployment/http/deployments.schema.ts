// Request/query schemas for /api/v1/projects/{projectId}/deployments (API-15, ADR-007 rule 10, R10).
import { z } from "zod";

export const listDeploymentsQuery = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).default(25),
    cursor: z.string().min(1).max(200).optional(),
    // Filters and sort (LATER-M2-007). Codes are the Shared-Enums values.
    status: z.enum(["pending", "confirmed", "failed", "unknown"]).optional(),
    network: z.enum(["local_hardhat", "sepolia"]).optional(),
    sort: z.enum(["newest", "oldest"]).default("newest"),
  })
  .strict();

export type ListDeploymentsQuery = z.output<typeof listDeploymentsQuery>;

export const requestDeploymentBody = z
  .object({
    runId: z.uuid(),
    artifactId: z.uuid(),
    environmentId: z.uuid(),
    constructorArgs: z.array(z.unknown()).default([]),
    valueWei: z.string().regex(/^\d+$/).default("0"),
  })
  .strict();

export type RequestDeploymentBody = z.output<typeof requestDeploymentBody>;

export const idempotencyKeyHeaderSchema = z.uuid();

export const eligibilityQuery = z
  .object({
    runIds: z.preprocess((val: unknown): unknown[] => {
      if (typeof val === "string") {
        return val
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
      }
      if (Array.isArray(val)) {
        return val.flatMap((v: unknown): unknown[] =>
          typeof v === "string"
            ? v
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
            : [v],
        );
      }
      return [];
    }, z.array(z.uuid()).max(25)),
  })
  .strict();

export type EligibilityQuery = z.output<typeof eligibilityQuery>;

export const optionsQuery = z
  .object({
    runId: z.uuid(),
  })
  .strict();

export type OptionsQuery = z.output<typeof optionsQuery>;

export const constructorQuery = z.object({ artifactId: z.uuid() }).strict();

export type ConstructorQuery = z.output<typeof constructorQuery>;
