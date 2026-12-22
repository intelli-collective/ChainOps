// Request schemas for the organization member routes (#150). Kept inside M5, like the other M5
// request schemas (API-21 would put them in packages/contracts, which needs the lead).
import { z } from "zod";

/** API-15: `limit` defaults to 25, at most 100. Query values arrive as strings. */
export const listMembersQuery = z.strictObject({
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().min(1).max(256).optional(),
  q: z.string().trim().max(100).optional(),
  role: z.enum(["owner", "admin", "member"]).optional(),
});

export type ListMembersQuery = z.infer<typeof listMembersQuery>;

/** `owner` is not offered: ownership moves only by transfer (ADR-020 rule 4). */
export const setRoleBody = z.strictObject({ role: z.enum(["admin", "member"]) });

export type SetRoleBody = z.infer<typeof setRoleBody>;

/** A project has two roles; both can be set (ADR-027 rule 4). */
export const setProjectRoleBody = z.strictObject({ role: z.enum(["pm", "developer"]) });

export type SetProjectRoleBody = z.infer<typeof setProjectRoleBody>;
