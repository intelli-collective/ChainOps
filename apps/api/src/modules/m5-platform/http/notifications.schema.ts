// Query schema for GET /api/v1/notifications (M5.7.F02, #146, #172).
import { z } from "zod";

/** API-15: `limit` defaults to 25, at most 100. Query values arrive as strings. */
export const listNotificationsQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  cursor: z.string().min(1).max(256).optional(),
});

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuery>;
