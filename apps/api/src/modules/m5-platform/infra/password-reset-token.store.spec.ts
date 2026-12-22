// Unit tests for the reset e-mail's token store (#166). The repositories are fakes; the real
// rows are covered in http/password-reset.int.spec.ts.
import type { UserId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { Tx } from "../../../platform/db/database.service.js";
import { PasswordResetTokenStore, RESET_TOKEN_TTL_MS } from "./password-reset-token.store.js";
import type { PasswordResetTokensRepository } from "./password-reset-tokens.repository.js";
import type { UsersRepository } from "./users.repository.js";

const USER = "019ae000-0000-7000-8000-0000000000a1" as UserId;
const tx = { marker: "tx" } as unknown as Tx;
const now = new Date("2026-12-22T12:00:00.000Z");

function setup(account: object | undefined) {
  const users = { lockProfileInTx: vi.fn(() => Promise.resolve(account)) };
  const tokens = {
    invalidateOpenInTx: vi.fn(() => Promise.resolve()),
    insertInTx: vi.fn(() => Promise.resolve()),
  };
  const store = new PasswordResetTokenStore(
    users as unknown as UsersRepository,
    tokens as unknown as PasswordResetTokensRepository,
  );
  return { store, users, tokens };
}

describe("PasswordResetTokenStore", () => {
  it("[AC-M5.2.F03-29] a deleted account gets no e-mail", async () => {
    const { store, users } = setup(undefined);
    await expect(store.prepareInTx(tx, USER, now)).resolves.toBeNull();
    expect(users.lockProfileInTx).toHaveBeenCalledWith(tx, USER);
  });

  it("[AC-M5.2.F03-30] a live account gets a 30 minute link to its own address", async () => {
    const { store } = setup({ email: "ada@example.test", fullName: "Ada" });
    await expect(store.prepareInTx(tx, USER, now)).resolves.toEqual({
      recipient: { email: "ada@example.test", name: "Ada" },
      expiresAt: new Date(now.getTime() + RESET_TOKEN_TTL_MS),
    });
    expect(RESET_TOKEN_TTL_MS).toBe(30 * 60_000);
  });

  it("[AC-M5.2.F03-31] a new token voids the older open ones first", async () => {
    const { store, tokens } = setup({});
    const expiresAt = new Date(now.getTime() + RESET_TOKEN_TTL_MS);
    await store.issueInTx(tx, USER, "hash", expiresAt);
    expect(tokens.invalidateOpenInTx.mock.invocationCallOrder[0]).toBeLessThan(
      tokens.insertInTx.mock.invocationCallOrder[0] ?? 0,
    );
    expect(tokens.insertInTx).toHaveBeenCalledWith(tx, USER, "hash", expiresAt);
  });
});
