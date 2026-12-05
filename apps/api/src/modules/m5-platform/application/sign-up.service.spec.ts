import type { ConfigService } from "@nestjs/config";
import type { UserId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { NewUser, UsersRepository } from "../infra/users.repository.js";
import { type SignUpMode, SignUpService } from "./sign-up.service.js";

// Test-only value, not a real credential (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const USER_ID = "019ae000-0000-7000-8000-000000000501" as UserId;

function setup(mode: SignUpMode, outcome: "created" | "email_taken" = "created") {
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
  const database = { db: {} } as unknown as DatabaseService;
  const config = { getOrThrow: () => mode } as unknown as ConfigService;
  return { service: new SignUpService(database, users, config), inserted };
}

const input = {
  fullName: "  Ada Lovelace ",
  email: " Ada@Example.TEST ",
  password: PASSWORD,
  termsAccepted: true as const,
};

describe("SignUpService", () => {
  it("[M5.2.F01] open mode: stores a normalized e-mail and an argon2id hash, returns no hash", async () => {
    const { service, inserted } = setup("open");
    const result = await service.signUp(input);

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
    const { service } = setup("open", "email_taken");
    const result = await service.signUp(input);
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
});
