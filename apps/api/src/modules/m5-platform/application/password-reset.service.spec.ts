// Unit tests for PasswordResetService (#166). Repositories and the queue are fakes; the real
// database behaviour is covered in http/password-reset.int.spec.ts.
import type { m1, UserId } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import type { PasswordResetTokensRepository } from "../infra/password-reset-tokens.repository.js";
import type { SessionsRepository } from "../infra/sessions.repository.js";
import type { UsersRepository } from "../infra/users.repository.js";
import { PasswordResetService } from "./password-reset.service.js";

const USER = "019ae000-0000-7000-8000-0000000000a1" as UserId;

function setup(
  opts: { known?: boolean; recent?: boolean; consumed?: boolean; live?: boolean } = {},
) {
  const { known = true, recent = false, consumed = true, live = true } = opts;
  const tx = { marker: "tx" };
  const users = {
    findIdByEmail: vi.fn(() => Promise.resolve(known ? USER : undefined)),
    lockProfileInTx: vi.fn(() => Promise.resolve({})),
    updatePasswordHash: vi.fn(() => Promise.resolve()),
    clearFailedSignIns: vi.fn(() => Promise.resolve()),
  };
  const tokens = {
    isLiveInTx: vi.fn(() => Promise.resolve(live)),
    hasCreatedSinceInTx: vi.fn(() => Promise.resolve(recent)),
    findUserIdInTx: vi.fn(() => Promise.resolve(USER)),
    consumeInTx: vi.fn(() => Promise.resolve(consumed ? USER : undefined)),
  };
  const sessions = { deleteByUser: vi.fn(() => Promise.resolve()) };
  const queue = { sendInTx: vi.fn(() => Promise.resolve()) };
  const database = {
    withTransaction: <T>(work: (t: unknown) => Promise<T>) => work(tx),
  } as unknown as DatabaseService;
  const service = new PasswordResetService(
    database,
    users as unknown as UsersRepository,
    tokens as unknown as PasswordResetTokensRepository,
    sessions as unknown as SessionsRepository,
    queue as unknown as m1.QueueService,
  );
  return { service, users, tokens, sessions, queue, tx };
}

describe("PasswordResetService.request", () => {
  it("[AC-M5.2.F03-21] queues one reset e-mail job for a known address, normalized", async () => {
    const { service, users, queue, tx } = setup();
    await service.request("  Ada@Example.TEST ");
    expect(users.findIdByEmail).toHaveBeenCalledWith(tx, "ada@example.test");
    expect(queue.sendInTx).toHaveBeenCalledTimes(1);
    expect(queue.sendInTx).toHaveBeenCalledWith(
      tx,
      "m5.send-email",
      expect.objectContaining({ emailKind: "password_reset", subjectId: USER }),
    );
  });

  it("[AC-M5.2.F03-22] an unknown address queues nothing and does not throw", async () => {
    const { service, queue } = setup({ known: false });
    await expect(service.request("ghost@example.test")).resolves.toBeUndefined();
    expect(queue.sendInTx).not.toHaveBeenCalled();
  });

  it("[AC-M5.2.F03-23] a request inside the one-minute window queues nothing", async () => {
    const { service, queue } = setup({ recent: true });
    await service.request("ada@example.test");
    expect(queue.sendInTx).not.toHaveBeenCalled();
  });
});

describe("PasswordResetService.confirm", () => {
  it("[AC-M5.2.F03-24] a weak password is refused before the token is touched", async () => {
    const { service, tokens } = setup();
    const result = await service.confirm("token", "weak");
    expect(result).toMatchObject({ ok: false, error: { code: "M5_PASSWORD_POLICY_FAILED" } });
    expect(tokens.consumeInTx).not.toHaveBeenCalled();
  });

  it("[AC-M5.2.F03-25] a good token saves the hash, clears the lockout and deletes every session", async () => {
    const { service, users, sessions, tx } = setup();
    const result = await service.confirm("token", "<NEW_PW>1");
    expect(result.ok).toBe(true);
    expect(users.updatePasswordHash).toHaveBeenCalledWith(
      tx,
      USER,
      expect.stringMatching(/^\$argon2id\$/),
    );
    expect(users.clearFailedSignIns).toHaveBeenCalledWith(tx, USER);
    expect(sessions.deleteByUser).toHaveBeenCalledWith(tx, USER);
  });

  it("[AC-M5.2.F03-27] a link that cannot work is refused before any hashing or write", async () => {
    const { service, users, tokens } = setup({ live: false });
    const result = await service.confirm("token", "<NEW_PW>1");
    expect(result).toMatchObject({ ok: false, error: { code: "M5_RESET_TOKEN_INVALID" } });
    expect(tokens.consumeInTx).not.toHaveBeenCalled();
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
  });

  it("[AC-M5.2.F03-26] a used or expired token changes nothing", async () => {
    const { service, users, sessions } = setup({ consumed: false });
    const result = await service.confirm("token", "<NEW_PW>1");
    expect(result).toMatchObject({ ok: false, error: { code: "M5_RESET_TOKEN_INVALID" } });
    expect(users.updatePasswordHash).not.toHaveBeenCalled();
    expect(sessions.deleteByUser).not.toHaveBeenCalled();
  });
});
