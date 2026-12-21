// The stored form of an invitation token: SHA-256 hex (ADR-019 rule 9.4, ADR-021). The raw token
// is never stored, logged or audited.
import { createHash } from "node:crypto";

export function hashInvitationToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}
