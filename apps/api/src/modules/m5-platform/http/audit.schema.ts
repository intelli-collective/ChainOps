// Query schema for GET /api/v1/projects/{projectId}/audit (M5.8.F01, #147).
// ASSUMPTION: kept inside M5 for this ticket, like notifications.schema.ts (API-21 would put it in
// packages/contracts, which needs the lead). Filters, search and export are T-M5-040.
import { z } from "zod";

/** API-15: `limit` defaults to 25, at most 100; `cursor` is opaque and comes from `nextCursor`. */
export const listAuditQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(200).optional(),
});

export type ListAuditQuery = z.infer<typeof listAuditQuery>;
