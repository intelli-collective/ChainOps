// Request schema for POST /api/v1/invitations/preview and /accept (#187).
// ASSUMPTION: kept inside M5 for this ticket, like invitations.schema.ts (API-21).
import { z } from "zod";

/** The token travels in the body, not the URL, so API request logs never hold it (ADR-021). */
export const invitationTokenBody = z.strictObject({ token: z.string().min(1).max(512) });

export type InvitationTokenBody = z.infer<typeof invitationTokenBody>;
