// Query schema for GET /api/v1/notifications (M5.7.F02, #146).
// ASSUMPTION: kept inside M5 for this ticket, like orgs.schema.ts (API-21 would put it in
// packages/contracts, which needs the lead). `cursor` and filters arrive with T-M5-041.
import { z } from "zod";

/** API-15: `limit` defaults to 25, at most 100. Query values arrive as strings. */
export const listNotificationsQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;
