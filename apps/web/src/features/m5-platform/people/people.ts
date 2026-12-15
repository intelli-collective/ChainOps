// Pure rules for the People page (M5.5.F02, #167). No React, no network.
import type { OrgRole } from "@chainops/contracts";

/**
 * ASSUMPTION: these shapes mirror `InvitationItem` / `IssuedInvitation` in
 * apps/api/src/modules/m5-platform/application/invitations.service.ts. The generated api-client has
 * no response types for these routes, so the web parses them here. If the API shape changes, the
 * parser throws `UnreadableInvitationError` and the screen shows its error state.
 */
export type InvitationRole = "admin" | "member";
export type InvitationStatus = "pending" | "expired";

export type Invitation = {
  readonly id: string;
  readonly email: string;
  readonly role: InvitationRole;
  readonly status: InvitationStatus;
  readonly invitedByName: string | null;
  readonly expiresAt: string;
};

/** The answer to create and resend: the copyable link is shown once and cannot be read again. */
export type IssuedInvitation = { readonly invitation: Invitation; readonly link: string };

export class UnreadableInvitationError extends Error {
  constructor() {
    super("The invitation response could not be read.");
    this.name = "UnreadableInvitationError";
  }
}

/** Owner and Admin may invite (Permission-Catalogue #2). Roles an invitation can carry (T-06). */
export const INVITATION_ROLES: readonly { value: InvitationRole; label: string }[] = [
  { value: "member", label: "Member" },
  { value: "admin", label: "Admin" },
];

/**
 * UX only, never an authorization decision (the API enforces `org.manage`). ADR-027 r5.1 hides
 * what a role can never do, so a Member never sees the invite form.
 */
export function canManageInvitations(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function roleLabel(role: InvitationRole): string {
  return role === "admin" ? "Admin" : "Member";
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function parseInvitation(value: unknown): Invitation {
  if (
    !isRecord(value) ||
    typeof value["id"] !== "string" ||
    typeof value["email"] !== "string" ||
    (value["role"] !== "admin" && value["role"] !== "member") ||
    (value["status"] !== "pending" && value["status"] !== "expired") ||
    typeof value["expiresAt"] !== "string" ||
    Number.isNaN(Date.parse(value["expiresAt"]))
  ) {
    throw new UnreadableInvitationError();
  }
  return {
    id: value["id"],
    email: value["email"],
    role: value["role"],
    status: value["status"],
    invitedByName: typeof value["invitedByName"] === "string" ? value["invitedByName"] : null,
    expiresAt: value["expiresAt"],
  };
}

export function parseInvitationList(value: unknown): readonly Invitation[] {
  if (!isRecord(value) || !Array.isArray(value["items"])) throw new UnreadableInvitationError();
  return (value["items"] as unknown[]).map(parseInvitation);
}

export function parseIssuedInvitation(value: unknown): IssuedInvitation {
  if (!isRecord(value) || typeof value["link"] !== "string" || value["link"] === "") {
    throw new UnreadableInvitationError();
  }
  return { invitation: parseInvitation(value["invitation"]), link: value["link"] };
}

/**
 * The link panel after a revoke: a revoked invitation's link no longer works, so its panel goes.
 * A panel for another invitation stays.
 */
export function linkAfterRevoke(
  issued: IssuedInvitation | undefined,
  revokedId: string,
): IssuedInvitation | undefined {
  return issued?.invitation.id === revokedId ? undefined : issued;
}

/** "Expires Dec 22, 2026" (Figma 6800:23490), or "Expired Dec 8, 2026" once past. */
export function expiryLabel(invitation: Invitation): string {
  const date = new Date(invitation.expiresAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${invitation.status === "expired" ? "Expired" : "Expires"} ${date}`;
}

/** A quick client-side check so an obvious typo gets an answer without a round trip. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(value.trim());
}
