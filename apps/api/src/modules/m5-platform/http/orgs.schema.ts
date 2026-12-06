// Request schema for POST /api/v1/orgs (M5.3.F01, FR-M5-033).
// ASSUMPTION: kept inside M5 for this ticket, like sign-up.schema.ts (API-21 would put it in
// packages/contracts, which needs the lead).
import { z } from "zod";
import { TEAM_SIZE_VALUES } from "../domain/org-slug.rules.js";

/**
 * Name: 1–100 characters after trimming (ASSUMPTION: T-04 gives no limit; "invalid fields once
 * limits decided" in M5.3.F01). The slug is only typed here: the service normalizes it and
 * applies the length, character and reserved-word rules, so the answer carries the same field
 * error for every slug problem.
 */
export const createOrganizationBody = z.strictObject({
  name: z.string().trim().min(1).max(100),
  slug: z.string().max(100),
  teamSize: z.enum(TEAM_SIZE_VALUES),
});

export type CreateOrganizationBody = z.infer<typeof createOrganizationBody>;
