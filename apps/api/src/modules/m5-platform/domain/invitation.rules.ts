// Invitation rules (ADR-027 rule 2, ADR-019 rule 9.4, Shared-Tables T-06). Pure functions: no I/O.
import type { InvitationStatus } from "@chainops/contracts";

/** ADR-027 rule 2.2: an invitation lives 7 days; "Resend" starts a new 7 days (rule 2.6). */
export const INVITATION_LIFETIME_DAYS = 7;

/** Organization invitations carry `admin` or `member` only; the Owner role moves by transfer. */
export const ORG_INVITATION_ROLES = ["admin", "member"] as const;
export type OrgInvitationRole = (typeof ORG_INVITATION_ROLES)[number];

/** What a person sees: the stored status, or `expired` derived when read (ADR-027 rule 2.2). */
export type InvitationDisplayStatus = InvitationStatus;

export function invitationExpiry(now: Date): Date {
  return new Date(now.getTime() + INVITATION_LIFETIME_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * `expired` is never stored: a pending invitation whose `expires_at` has passed. `status` is the
 * stored column (a CHECK limits it to pending, accepted or revoked), so it is typed as text.
 */
export function displayStatus(
  invitation: { readonly status: string; readonly expiresAt: Date },
  now: Date,
): InvitationDisplayStatus {
  if (invitation.status === "pending" && invitation.expiresAt.getTime() <= now.getTime()) {
    return "expired";
  }
  return invitation.status as InvitationDisplayStatus;
}

export type InvitationRefusal =
  "M5_INVITATION_ALREADY_ACCEPTED" | "M5_INVITATION_REVOKED" | "M5_INVITATION_EXPIRED";

/**
 * Why a presented link cannot be used, or undefined when it can. A voided token of a pending
 * invitation is an old link after a resend (or a replaced e-mail token), shown as revoked
 * (Error-Codes.md `M5_INVITATION_REVOKED`).
 */
export function invitationRefusal(
  invitation: { readonly status: string; readonly expiresAt: Date },
  token: { readonly voidedAt: Date | null },
  now: Date,
): InvitationRefusal | undefined {
  if (invitation.status === "accepted") return "M5_INVITATION_ALREADY_ACCEPTED";
  if (invitation.status === "revoked" || token.voidedAt !== null) return "M5_INVITATION_REVOKED";
  return displayStatus(invitation, now) === "expired" ? "M5_INVITATION_EXPIRED" : undefined;
}

/**
 * ASSUMPTION: a deliberately loose shape check (one `@`, no spaces, a dot in the domain, at most
 * 254 characters). Whether the address exists is only known when someone accepts. If the owners
 * want RFC-strict parsing, change only this function and its tests.
 */
export function isPlausibleEmail(normalizedEmail: string): boolean {
  if (normalizedEmail.length > 254 || /\s/.test(normalizedEmail)) return false;
  const parts = normalizedEmail.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts as [string, string];
  return local.length > 0 && local.length <= 64 && /^[^.]+(\.[^.]+)+$/.test(domain);
}
