// Integration tests for the expiry deletes behind `m5.cleanup-sessions` and
// `m5.cleanup-idempotency-keys` (T-M5-042, #135). Real PostgreSQL (TST-04), rolled back per test.
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import type { Tx } from "../../../platform/db/database.service.js";
import { IdempotencyKeysRepository } from "./idempotency-keys.repository.js";
import { SessionsRepository } from "./sessions.repository.js";
import { idempotencyKeys } from "./tables/idempotency-keys.table.js";
import { sessions } from "./tables/sessions.table.js";
import { users } from "./tables/users.table.js";

const now = new Date("2026-12-09T12:00:00.000Z");
const before = (ms: number) => new Date(now.getTime() - ms);
const after = (ms: number) => new Date(now.getTime() + ms);
const hour = 3_600_000;

async function insertUser(tx: Tx): Promise<void> {
  await tx.insert(users).values({
    id: fx.user.developer.id,
    fullName: fx.user.developer.displayName,
    email: fx.user.developer.email,
    passwordHash: "<ARGON2ID_PHC_PLACEHOLDER>",
    termsAcceptedAt: before(30 * 24 * hour),
  });
}

const session = (tokenHash: string, idleExpiresAt: Date, absoluteExpiresAt: Date) => ({
  tokenHash,
  userId: fx.user.developer.id,
  idleExpiresAt,
  absoluteExpiresAt,
});

const idempotencyRow = (key: string, expiresAt: Date) => ({
  actorUserId: fx.user.developer.id,
  key,
  requestFingerprint: "0".repeat(64),
  method: "POST",
  path: "/api/v1/projects",
  state: "completed" as const,
  createdAt: before(25 * hour),
  expiresAt,
});

describe("SessionsRepository.deleteExpired", () => {
  const repository = new SessionsRepository();

  it("[AC-T-M5-042-01] deletes idle- and absolute-expired sessions and keeps live ones", async () => {
    const remaining = await withRollbackTx(async (tx) => {
      await insertUser(tx);
      await tx
        .insert(sessions)
        .values([
          session("idle-expired", before(hour), after(24 * hour)),
          session("absolute-expired", after(24 * hour), before(hour)),
          session("both-expired", before(2 * hour), before(hour)),
          session("live", after(hour), after(24 * hour)),
        ]);
      const removed = await repository.deleteExpired(tx, now);
      const rows = await tx.select({ tokenHash: sessions.tokenHash }).from(sessions);
      return { removed, hashes: rows.map((row) => row.tokenHash) };
    });
    expect(remaining).toEqual({ removed: 3, hashes: ["live"] });
  });

  it("[AC-T-M5-042-01] keeps a session that expires exactly one millisecond later", async () => {
    const removed = await withRollbackTx(async (tx) => {
      await insertUser(tx);
      await tx.insert(sessions).values(session("edge", after(1), after(1)));
      return repository.deleteExpired(tx, now);
    });
    expect(removed).toBe(0);
  });

  it("[AC-T-M5-042-02] a second run deletes nothing more", async () => {
    const second = await withRollbackTx(async (tx) => {
      await insertUser(tx);
      await tx.insert(sessions).values(session("idle-expired", before(hour), after(hour)));
      await repository.deleteExpired(tx, now);
      return repository.deleteExpired(tx, now);
    });
    expect(second).toBe(0);
  });
});

describe("IdempotencyKeysRepository.deleteExpired", () => {
  const repository = new IdempotencyKeysRepository();

  it("[AC-T-M5-042-01] deletes rows past their 24 h window and keeps younger rows", async () => {
    const result = await withRollbackTx(async (tx) => {
      await insertUser(tx);
      await tx
        .insert(idempotencyKeys)
        .values([
          idempotencyRow("old-completed", before(hour)),
          { ...idempotencyRow("old-in-progress", before(1)), state: "in_progress" as const },
          idempotencyRow("young", after(hour)),
        ]);
      const removed = await repository.deleteExpired(tx, now);
      const rows = await tx.select({ key: idempotencyKeys.key }).from(idempotencyKeys);
      return { removed, keys: rows.map((row) => row.key) };
    });
    expect(result).toEqual({ removed: 2, keys: ["young"] });
  });

  it("[AC-T-M5-042-02] a second run deletes nothing more", async () => {
    const second = await withRollbackTx(async (tx) => {
      await insertUser(tx);
      await tx.insert(idempotencyKeys).values(idempotencyRow("old", before(hour)));
      await repository.deleteExpired(tx, now);
      return repository.deleteExpired(tx, now);
    });
    expect(second).toBe(0);
  });
});
