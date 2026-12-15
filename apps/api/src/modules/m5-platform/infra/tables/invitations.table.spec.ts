// Shape of platform.invitations (Shared-Tables T-06) and its private token table, no database.
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { invitationTokens } from "./invitation-tokens.table.js";
import { invitations } from "./invitations.table.js";

const config = getTableConfig(invitations);
const tokenConfig = getTableConfig(invitationTokens);

describe("platform.invitations (T-06)", () => {
  it("[T-06] lives in the platform schema", () => {
    expect(config.schema).toBe("platform");
    expect(config.name).toBe("invitations");
  });

  it("[T-06] has the columns of the shared table; project_id is the only scope switch", () => {
    const columns = Object.fromEntries(config.columns.map((c) => [c.name, c.notNull]));
    expect(columns).toEqual({
      id: true,
      organizationId: true,
      projectId: false,
      email: true,
      role: true,
      status: true,
      invitedByUserId: true,
      createdAt: true,
      expiresAt: true,
      acceptedAt: false,
      acceptedByUserId: false,
      revokedAt: false,
      revokedByUserId: false,
      updatedAt: true,
    });
  });

  it("[T-06] never stores `expired`: the status CHECK has three values", () => {
    expect(config.checks.map((c) => c.name).sort()).toEqual([
      "invitations_email_check",
      "invitations_role_scope_check",
      "invitations_status_check",
    ]);
  });

  it("[#167] allows one pending invitation per scope and e-mail", () => {
    const unique = config.indexes.filter((i) => i.config.unique);
    expect(unique.map((i) => i.config.name).sort()).toEqual([
      "invitations_pending_org_email_key",
      "invitations_pending_project_email_key",
    ]);
    // Partial: an old revoked or accepted row must not block a new invitation.
    expect(unique.every((i) => i.config.where !== undefined)).toBe(true);
  });

  it("[T-06] references organizations, projects and the four user columns", () => {
    const targets = config.foreignKeys.map((fk) => fk.reference().columns[0]?.name).sort();
    expect(targets).toEqual([
      "acceptedByUserId",
      "invitedByUserId",
      "organizationId",
      "projectId",
      "revokedByUserId",
    ]);
  });
});

describe("platform.invitation_tokens (M5-private, ADR-019 rule 9.4)", () => {
  it("stores only a token hash, never the token", () => {
    const names = tokenConfig.columns.map((c) => c.name);
    expect(names).toContain("tokenHash");
    expect(names).not.toContain("token");
  });

  it("has one row per hash and a kind of link or email", () => {
    expect(tokenConfig.checks.map((c) => c.name)).toEqual(["invitation_tokens_kind_check"]);
    expect(tokenConfig.indexes.filter((i) => i.config.unique).map((i) => i.config.name)).toEqual([
      "invitation_tokens_token_hash_key",
    ]);
  });
});
