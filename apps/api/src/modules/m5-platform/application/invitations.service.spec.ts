// Unit tests for InvitationsService with fakes (TST-01): the order of checks and the retry on the
// one-pending-per-e-mail conflict. Database behaviour is covered by http/invitations.int.spec.ts.
import type { CallContext, OrganizationId, UserId } from "@chainops/contracts";
import type { ConfigService } from "@nestjs/config";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { InvitationRow, InvitationsRepository } from "../infra/invitations.repository.js";
import { InvitationsService } from "./invitations.service.js";

const ctx = {
  actor: { kind: "user", userId: "019ae000-0000-7000-8000-000000000001" as UserId },
  organizationId: "019ae000-0000-7000-8000-0000000000a1" as OrganizationId,
  correlationId: "019ae000-0000-7000-8000-0000000000c1",
} as unknown as CallContext;

const row = (): InvitationRow => ({
  id: "019ae000-0000-7000-8000-0000000000b1",
  organizationId: ctx.organizationId,
  projectId: null,
  email: "new.person@example.test",
  role: "member",
  status: "pending",
  invitedByUserId: "019ae000-0000-7000-8000-000000000001",
  createdAt: new Date("2026-12-15T10:00:00.000Z"),
  expiresAt: new Date("2026-12-22T10:00:00.000Z"),
  acceptedAt: null,
  acceptedByUserId: null,
  revokedAt: null,
  revokedByUserId: null,
  updatedAt: new Date("2026-12-15T10:00:00.000Z"),
});

/** What the driver throws for a unique violation: the pg error sits under `cause`. */
function conflict(constraint: string): Error {
  return new Error("insert failed", {
    cause: Object.assign(new Error("dup"), { code: "23505", constraint }),
  });
}

function build(overrides: { insert?: () => Promise<InvitationRow>; denied?: boolean } = {}) {
  const repo = {
    isOrgMemberByEmailInTx: vi.fn().mockResolvedValue(false),
    findPendingByEmailForUpdateInTx: vi.fn().mockResolvedValue(undefined),
    insertInTx: vi.fn<(...args: unknown[]) => Promise<InvitationRow>>(
      overrides.insert ?? (() => Promise.resolve(row())),
    ),
    insertTokenInTx: vi.fn<(...args: unknown[]) => Promise<void>>().mockResolvedValue(undefined),
    revokeInTx: vi.fn().mockResolvedValue(undefined),
  };
  const database = {
    withTransaction: vi.fn((body: (tx: Tx) => Promise<unknown>) => body({} as Tx)),
  };
  const permissions = {
    assertCan: vi.fn(() =>
      overrides.denied ? Promise.reject(new Error("ROLE_INSUFFICIENT")) : Promise.resolve({}),
    ),
  };
  const audit = { recordInTx: vi.fn().mockResolvedValue("event") };
  const queue = { sendInTx: vi.fn().mockResolvedValue("job") };
  const config = { getOrThrow: vi.fn().mockReturnValue("http://localhost:3000") };
  const service = new InvitationsService(
    database as unknown as DatabaseService,
    repo as unknown as InvitationsRepository,
    permissions as never,
    audit as never,
    queue as never,
    config as unknown as ConfigService,
  );
  return { service, repo, database, permissions, audit, queue };
}

describe("InvitationsService.create", () => {
  it("[#167] checks org.manage on the organization before it touches the database", async () => {
    const { service, database, permissions } = build({ denied: true });
    await expect(service.create(ctx, { email: "a@b.co", role: "member" })).rejects.toThrow(
      "ROLE_INSUFFICIENT",
    );
    expect(permissions.assertCan).toHaveBeenCalledWith(ctx, "org.manage", {
      type: "organization",
      id: ctx.organizationId,
      organizationId: ctx.organizationId,
    });
    expect(database.withTransaction).not.toHaveBeenCalled();
  });

  it("[#167] refuses a malformed e-mail without a transaction", async () => {
    const { service, database } = build();
    const result = await service.create(ctx, { email: "not-an-email", role: "member" });
    expect(result).toMatchObject({ ok: false, error: { code: "PLATFORM_VALIDATION_FAILED" } });
    expect(database.withTransaction).not.toHaveBeenCalled();
  });

  it("[#167] stores the link token as a hash and puts the raw token only in the link", async () => {
    const { service, repo } = build();
    const result = await service.create(ctx, {
      email: " New.Person@Example.test ",
      role: "member",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const token = new URL(result.value.link).searchParams.get("token") ?? "";
    expect(token.length).toBeGreaterThan(20);
    const [, , kind, hash] = repo.insertTokenInTx.mock.calls[0] ?? [];
    expect(kind).toBe("link");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(token);
    expect(repo.insertInTx.mock.calls[0]?.[2]).toMatchObject({ email: "new.person@example.test" });
  });

  it("[#167] retries once when a racing re-invite already took the pending slot", async () => {
    const insert = vi
      .fn<() => Promise<InvitationRow>>()
      .mockRejectedValueOnce(conflict("invitations_pending_org_email_key"))
      .mockResolvedValue(row());
    const { service, database, queue } = build({ insert });
    const result = await service.create(ctx, { email: "new.person@example.test", role: "member" });
    expect(result.ok).toBe(true);
    expect(database.withTransaction).toHaveBeenCalledTimes(2);
    // Only the committed attempt queued an e-mail.
    expect(queue.sendInTx).toHaveBeenCalledTimes(1);
  });

  it("[#167] does not hide other database failures", async () => {
    const insert = vi
      .fn<() => Promise<InvitationRow>>()
      .mockRejectedValue(conflict("some_other_key"));
    const { service, database } = build({ insert });
    await expect(service.create(ctx, { email: "a@b.co", role: "member" })).rejects.toThrow(
      "insert failed",
    );
    expect(database.withTransaction).toHaveBeenCalledTimes(1);
  });

  it("[#167] gives up after one retry", async () => {
    const insert = vi
      .fn<() => Promise<InvitationRow>>()
      .mockRejectedValue(conflict("invitations_pending_org_email_key"));
    const { service, database } = build({ insert });
    await expect(service.create(ctx, { email: "a@b.co", role: "member" })).rejects.toThrow();
    expect(database.withTransaction).toHaveBeenCalledTimes(2);
  });
});
