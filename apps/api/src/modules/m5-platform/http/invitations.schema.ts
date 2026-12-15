// Request schema for POST /api/v1/orgs/{slug}/invitations (M5.5.F02, ADR-027 rule 2, #167).
// ASSUMPTION: kept inside M5 for this ticket, like orgs.schema.ts (API-21 would put it in
// packages/contracts, which needs the lead).
import { z } from "zod";
import { ORG_INVITATION_ROLES } from "../domain/invitation.rules.js";

/**
 * The e-mail is only typed here (bounded length); the service normalizes it and applies the
 * shape rule, so every e-mail problem gives the same field error. The Owner role is not
 * accepted: ownership moves by transfer only (Permission-Catalogue #6).
 */
export const createInvitationBody = z.strictObject({
  email: z.string().max(254),
  role: z.enum(ORG_INVITATION_ROLES),
});

export type CreateInvitationBody = z.infer<typeof createInvitationBody>;
