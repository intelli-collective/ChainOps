import type { ConfigService } from "@nestjs/config";
import type { UserId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { InvitationsRepository } from "../infra/invitations.repository.js";
import type { NewUser, UsersRepository } from "../infra/users.repository.js";
import type { EmailVerificationService } from "./email-verification.service.js";
import { type SignUpMode, SignUpService } from "./sign-up.service.js";

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const USER_ID = "019ae000-0000-7000-8000-000000000501" as UserId;

const OPEN_INVITATION = {
  invitation: {
    email: "ada@example.test",
    status: "pending",
    expiresAt: new Date(Date.now() + 86_400_000),
  },
  token: { voidedAt: null },
  organizationDeletedAt: null,
};

function setup(
  mode: SignUpMode,
  outcome: "created" | "email_taken" = "created",
  invitation?: unknown,
) {
  const inserted: NewUser[] = [];
  const users = {
    insert: vi.fn((_db: unknown, user: NewUser) => {
      inserted.push(user);
      return Promise.resolve(
        outcome === "created"
          ? { id: USER_ID, fullName: user.fullName, email: user.email }
          : "email_taken",
      );
    }),
  } as unknown as UsersRepository;
  const database = {
    db: {},
    withTransaction: (work: (tx: unknown) => unknown) => Promise.resolve(work({})),
  } as unknown as DatabaseService;
  const invitations = {
    findByTokenHashInTx: vi.fn(() => Promise.resolve(invitation)),
  } as unknown as InvitationsRepository;
  const config = { getOrThrow: () => mode } as unknown as ConfigService;
  const requestInTx = vi.fn(() => Promise.resolve());
  const verification = { requestInTx } as unknown as EmailVerificationService;
  return {
    service: new SignUpService(database, users, invitations, verification, config),
    inserted,
    requestInTx,
  };
}

const input = {
  fullName: "  Ada Lovelace ",
  email: " Ada@Example.TEST ",
  password: PASSWORD,
  termsAccepted: true as const,
};

describe("SignUpService", () => {
  it("[M5.2.F01] open mode: stores a normalized e-mail and an argon2id hash, returns no hash", async () => {
    const { service, inserted, requestInTx } = setup("open");
    const result = await service.signUp(input);
    expect(requestInTx).toHaveBeenCalledWith(expect.anything(), USER_ID);

    expect(result).toEqual({
      ok: true,
      value: { id: USER_ID, fullName: "Ada Lovelace", email: "ada@example.test" },
    });
    expect(inserted).toHaveLength(1);
    expect(inserted[0]?.email).toBe("ada@example.test");
    expect(inserted[0]?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(inserted[0]?.termsAcceptedAt).toBeInstanceOf(Date);
    expect(JSON.stringify(result)).not.toContain(inserted[0]?.passwordHash);
    expect(JSON.stringify(result)).not.toContain(PASSWORD);
  });

  it("[M5.2.F01] duplicate e-mail → M5_EMAIL_ALREADY_REGISTERED (409 conflict)", async () => {
    const { service, requestInTx } = setup("open", "email_taken");
    const result = await service.signUp(input);
    expect(requestInTx).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: false,
      error: { category: "conflict", code: "M5_EMAIL_ALREADY_REGISTERED" },
    });
  });

  it("[M5.2.F01] a password outside the policy → M5_PASSWORD_POLICY_FAILED, nothing hashed or stored", async () => {
    const { service, inserted } = setup("open");
    for (const password of ["short1!", "nonumber!", "nosymbol1", `${"a".repeat(127)}1!`]) {
      const result = await service.signUp({ ...input, password });
      expect(result).toMatchObject({
        ok: false,
        error: { category: "invalidInput", code: "M5_PASSWORD_POLICY_FAILED" },
      });
    }
    expect(inserted).toHaveLength(0);
  });

  it.each(["open", "invite", "closed"] as const)(
    "[AC-P-65-01] signUpMode() reports the configured mode (%s)",
    (mode) => {
      expect(setup(mode).service.signUpMode()).toBe(mode);
    },
  );

  it("[ADR-019 r8.1] closed mode → M5_SIGNUP_CLOSED, nothing stored", async () => {
    const { service, inserted } = setup("closed");
    expect(await service.signUp(input)).toMatchObject({
      ok: false,
      error: { category: "denied", code: "M5_SIGNUP_CLOSED" },
    });
    expect(inserted).toHaveLength(0);
  });

  it("[ADR-019 r8.1] invite mode without an invitation → M5_SIGNUP_INVITE_REQUIRED", async () => {
    const { service, inserted } = setup("invite");
    expect(await service.signUp(input)).toMatchObject({
      ok: false,
      error: { category: "denied", code: "M5_SIGNUP_INVITE_REQUIRED" },
    });
    expect(inserted).toHaveLength(0);
  });

  it("[#187] invite mode: a usable invitation for the same e-mail creates the account", async () => {
    const { service, inserted } = setup("invite", "created", OPEN_INVITATION);
    expect(await service.signUp({ ...input, invitationToken: "link-token" })).toMatchObject({
      ok: true,
    });
    expect(inserted).toHaveLength(1);
  });

  it("[#187] invite mode: an unusable invitation or a deleted organization is refused", async () => {
    const unusable = [
      undefined,
      { ...OPEN_INVITATION, token: { voidedAt: new Date() } },
      { ...OPEN_INVITATION, organizationDeletedAt: new Date() },
      {
        ...OPEN_INVITATION,
        invitation: { ...OPEN_INVITATION.invitation, expiresAt: new Date(0) },
      },
    ];
    for (const found of unusable) {
      const { service, inserted } = setup("invite", "created", found);
      expect(await service.signUp({ ...input, invitationToken: "link-token" })).toMatchObject({
        ok: false,
        error: { code: "M5_SIGNUP_INVITE_REQUIRED" },
      });
      expect(inserted).toHaveLength(0);
    }
  });

  it("[#187] invite mode: another e-mail than the invited one is refused", async () => {
    const { service, inserted } = setup("invite", "created", OPEN_INVITATION);
    expect(
      await service.signUp({ ...input, email: "eve@example.test", invitationToken: "link-token" }),
    ).toMatchObject({ ok: false, error: { code: "M5_INVITATION_EMAIL_MISMATCH" } });
    expect(inserted).toHaveLength(0);
  });
});
