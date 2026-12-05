import type { UserId } from "@chainops/contracts";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type { SignInCredentials, UsersRepository } from "../infra/users.repository.js";
import { ARGON2ID_PARAMETERS, hashPassword, needsRehash } from "./password-hashing.js";
import type { SessionService } from "./session.service.js";
import { SignInService, WRONG_CREDENTIALS_MESSAGE } from "./sign-in.service.js";
import { hash } from "@node-rs/argon2";

// Test-only values, not real credentials (TST-07).
const PASSWORD = "<TEST_PASSWORD>1";
const EMAIL = "ada@sign-in.example.test";
const USER = "0193a7e0-0000-7000-8000-000000000001" as UserId;
const T0 = new Date("2026-12-05T12:00:00Z");
const MINUTE_MS = 60_000;
const tx = {} as Tx;

let storedHash: string;

function fakes(account: Partial<SignInCredentials> = {}) {
  const row: { -readonly [K in keyof SignInCredentials]: SignInCredentials[K] } = {
    id: USER,
    passwordHash: storedHash,
    failedLoginCount: 0,
    lockedUntil: null,
    ...account,
  };
  let exists = true;
  const users = {
    findSignInCredentials: vi.fn((_db: unknown, email: string) =>
      Promise.resolve(exists && email === EMAIL ? { ...row } : undefined),
    ),
    findProfile: vi.fn(() =>
      Promise.resolve({ id: USER, fullName: "Ada", email: EMAIL, emailVerifiedAt: null }),
    ),
    incrementFailedSignIns: vi.fn(() => Promise.resolve(++row.failedLoginCount)),
    setLockedUntil: vi.fn((_db: unknown, _id: UserId, until: Date) => {
      row.lockedUntil = until;
      return Promise.resolve();
    }),
    clearFailedSignIns: vi.fn(() => {
      row.failedLoginCount = 0;
      row.lockedUntil = null;
      return Promise.resolve();
    }),
    updatePasswordHash: vi.fn((_db: unknown, _id: UserId, next: string) => {
      row.passwordHash = next;
      return Promise.resolve();
    }),
  };
  const sessions = {
    createInTx: vi.fn(() =>
      Promise.resolve({
        sessionId: "s-1",
        userId: USER,
        token: "t".repeat(43),
        absoluteExpiresAt: new Date(T0.getTime() + 30 * 24 * 60 * MINUTE_MS),
      }),
    ),
    revokeByToken: vi.fn(() => Promise.resolve()),
  };
  const database = {
    db: {},
    withTransaction: vi.fn(<T>(operation: (t: Tx) => Promise<T>) => operation(tx)),
  };
  const service = new SignInService(
    database as unknown as DatabaseService,
    users as unknown as UsersRepository,
    sessions as unknown as SessionService,
  );
  return { row, users, sessions, service, remove: () => (exists = false) };
}

describe("SignInService", () => {
  beforeAll(async () => {
    storedHash = await hashPassword(PASSWORD);
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(T0);
  });
  afterEach(() => vi.useRealTimers());

  it("[M5.2.F02] correct credentials (any e-mail case or spacing) create a session", async () => {
    const { service, sessions } = fakes();
    const result = await service.signIn(
      { email: `  ${EMAIL.toUpperCase()} `, password: PASSWORD },
      { ip: "10.0.0.1" },
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.user).toEqual({ id: USER, fullName: "Ada", email: EMAIL });
    expect(sessions.createInTx).toHaveBeenCalledWith(tx, USER, { ip: "10.0.0.1" });
  });

  it("[ADR-019 r5.3] wrong password and unknown e-mail give the same generic error", async () => {
    const { service, users } = fakes();
    const wrong = await service.signIn({ email: EMAIL, password: `${PASSWORD}x` });
    const unknown = await service.signIn({ email: "nobody@example.test", password: PASSWORD });
    for (const result of [wrong, unknown]) {
      expect(result).toEqual({
        ok: false,
        error: {
          category: "denied",
          code: "M5_WRONG_CREDENTIALS",
          message: WRONG_CREDENTIALS_MESSAGE,
        },
      });
    }
    expect(WRONG_CREDENTIALS_MESSAGE).toBe("Wrong email or password.");
    // Only the existing account counts a failure; an unknown e-mail writes nothing.
    expect(users.incrementFailedSignIns).toHaveBeenCalledTimes(1);
  });

  it("[ADR-019 r5.2] the 5th failure locks for 1 minute; the lock doubles up to 15 minutes", async () => {
    const { service, row } = fakes();
    for (let i = 0; i < 4; i++) await service.signIn({ email: EMAIL, password: "wrong-1!" });
    expect(row.failedLoginCount).toBe(4);
    expect(row.lockedUntil).toBeNull();
    const waits: number[] = [];
    for (let failure = 5; failure <= 10; failure++) {
      await service.signIn({ email: EMAIL, password: "wrong-1!" });
      waits.push((row.lockedUntil?.getTime() ?? 0) - Date.now());
      // Wait the lock out, so the next attempt is checked again.
      vi.setSystemTime(row.lockedUntil ?? new Date());
    }
    expect(waits.map((ms) => ms / MINUTE_MS)).toEqual([1, 2, 4, 8, 15, 15]);
  });

  it("[ADR-019 r5.2-5.3] during the lock even the right password gets the generic error and counts nothing", async () => {
    const lockedUntil = new Date(T0.getTime() + MINUTE_MS);
    const { service, users, sessions } = fakes({ failedLoginCount: 5, lockedUntil });
    const result = await service.signIn({ email: EMAIL, password: PASSWORD });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe("M5_WRONG_CREDENTIALS");
    expect(users.incrementFailedSignIns).not.toHaveBeenCalled();
    expect(sessions.createInTx).not.toHaveBeenCalled();
    // No permanent lock: after the wait the right password works and clears the streak.
    vi.setSystemTime(lockedUntil);
    expect((await service.signIn({ email: EMAIL, password: PASSWORD })).ok).toBe(true);
    expect(users.clearFailedSignIns).toHaveBeenCalledWith(tx, USER);
  });

  it("[ADR-019 r5.2] a success with no earlier failure writes no counter", async () => {
    const { service, users } = fakes();
    await service.signIn({ email: EMAIL, password: PASSWORD });
    expect(users.clearFailedSignIns).not.toHaveBeenCalled();
    expect(users.setLockedUntil).not.toHaveBeenCalled();
  });

  it("[ADR-019 r4.3] re-hashes a password stored with other parameters, only after a success", async () => {
    const old = await hash(PASSWORD, { ...ARGON2ID_PARAMETERS, memoryCost: 8_192 });
    const { service, users, row } = fakes({ passwordHash: old });
    await service.signIn({ email: EMAIL, password: `${PASSWORD}x` });
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
    await service.signIn({ email: EMAIL, password: PASSWORD });
    expect(users.updatePasswordHash).toHaveBeenCalledTimes(1);
    expect(needsRehash(row.passwordHash)).toBe(false);
  });

  it("[ADR-019 r1.5] sign-out revokes the session of the presented token", async () => {
    const { service, sessions } = fakes();
    await service.signOut("t".repeat(43));
    expect(sessions.revokeByToken).toHaveBeenCalledWith("t".repeat(43));
  });
});
