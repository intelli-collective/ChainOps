// The cleanup jobs against real PostgreSQL and the real permission service (T-M5-042, #135,
// TST-04): the `platform.maintenance` actor is allowed, any other actor is refused and deletes
// nothing, and the rows follow the 24 h / session limits. Rolled back per test.
import type { CleanupPayload, CorrelationId, IsoUtcString } from "@chainops/contracts";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withRollbackTx } from "../../../../test/support/db/test-database.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { realPermissions, seedTenancy } from "../../../../test/support/m5/permission-real.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import { IdempotencyKeysRepository } from "../infra/idempotency-keys.repository.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { SessionsRepository } from "../infra/sessions.repository.js";
import { idempotencyKeys } from "../infra/tables/idempotency-keys.table.js";
import { sessions } from "../infra/tables/sessions.table.js";
import { CleanupService } from "./cleanup.service.js";
import { EmailVerificationTokensRepository } from "../infra/email-verification-tokens.repository.js";
import { PasswordResetTokensRepository } from "../infra/password-reset-tokens.repository.js";
import { passwordResetTokens } from "../infra/tables/password-reset-tokens.table.js";
import { emailVerificationTokens } from "../infra/tables/email-verification-tokens.table.js";

const now = new Date("2026-12-09T12:00:00.000Z");
const hour = 3_600_000;
const before = (ms: number) => new Date(now.getTime() - ms);
const after = (ms: number) => new Date(now.getTime() + ms);

const payload = (actor: CleanupPayload["actor"]): CleanupPayload => ({
  v: 1,
  correlationId: "019ae000-0000-7000-8000-000000000c42" as CorrelationId,
  actor,
  orgId: fx.org.chainOpsTeam.id,
  sweepAt: now.toISOString() as IsoUtcString,
});
const maintenance = payload({ kind: "system", component: "platform.maintenance" });

async function seed(tx: Tx): Promise<CleanupService> {
  await seedTenancy(tx);
  const userId = fx.user.developer.id;
  await tx.insert(sessions).values([
    { tokenHash: "expired", userId, idleExpiresAt: before(hour), absoluteExpiresAt: after(hour) },
    { tokenHash: "live", userId, idleExpiresAt: after(hour), absoluteExpiresAt: after(hour) },
  ]);
  const key = (name: string, expiresAt: Date) => ({
    actorUserId: userId,
    key: name,
    requestFingerprint: "0".repeat(64),
    method: "POST",
    path: "/api/v1/projects",
    state: "completed" as const,
    createdAt: before(25 * hour),
    expiresAt,
  });
  const token = (tokenHash: string, expiresAt: Date, usedAt?: Date) => ({
    userId,
    tokenHash,
    expiresAt,
    ...(usedAt ? { usedAt } : {}),
  });
  await tx
    .insert(emailVerificationTokens)
    .values([
      token("expired-token", before(hour)),
      token("used-token", after(hour), before(hour)),
      token("live-token", after(hour)),
    ]);
  await tx
    .insert(passwordResetTokens)
    .values([
      token("expired-reset", before(hour)),
      token("used-reset", after(hour), before(hour)),
      token("live-reset", after(hour)),
    ]);
  await tx.insert(idempotencyKeys).values([key("old", before(hour)), key("young", after(hour))]);
  return new CleanupService(
    realPermissions(tx),
    { db: tx } as unknown as DatabaseService,
    new SessionsRepository(),
    new IdempotencyKeysRepository(),
    new OrganizationsRepository(),
    new EmailVerificationTokensRepository(),
    new PasswordResetTokensRepository(),
  );
}

describe("CleanupService (real database)", () => {
  // The cutoff is capped at the clock; only Date is faked so the database driver keeps its timers.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("[AC-T-M5-042-01] deletes the old rows and keeps the younger ones", () =>
    withRollbackTx(async (tx) => {
      const service = await seed(tx);
      await expect(service.cleanupSessions(maintenance)).resolves.toBe(1);
      await expect(service.cleanupIdempotencyKeys(maintenance)).resolves.toBe(1);
      const left = await tx.select({ hash: sessions.tokenHash }).from(sessions);
      const keys = await tx.select({ key: idempotencyKeys.key }).from(idempotencyKeys);
      expect(left).toEqual([{ hash: "live" }]);
      const tokens = await tx
        .select({ hash: emailVerificationTokens.tokenHash })
        .from(emailVerificationTokens);
      expect(tokens).toEqual([{ hash: "live-token" }]);
      const resets = await tx
        .select({ hash: passwordResetTokens.tokenHash })
        .from(passwordResetTokens);
      expect(resets).toEqual([{ hash: "live-reset" }]);
      expect(keys).toEqual([{ key: "young" }]);
    }));

  it("[AC-T-M5-042-02] delivered twice: the second run deletes nothing more", () =>
    withRollbackTx(async (tx) => {
      const service = await seed(tx);
      await service.cleanupSessions(maintenance);
      await service.cleanupIdempotencyKeys(maintenance);
      await expect(service.cleanupSessions(maintenance)).resolves.toBe(0);
      await expect(service.cleanupIdempotencyKeys(maintenance)).resolves.toBe(0);
    }));

  it.each([
    ["another system component", { kind: "system", component: "m1.run-executor" } as const],
    ["a user", { kind: "user", userId: fx.user.owner.id } as const],
  ])("[AC-T-M5-042-03] %s is refused and nothing is deleted", (_label, actor) =>
    withRollbackTx(async (tx) => {
      const service = await seed(tx);
      await expect(service.cleanupSessions(payload(actor))).rejects.toBeInstanceOf(
        NonRetryableJobError,
      );
      await expect(service.cleanupIdempotencyKeys(payload(actor))).rejects.toBeInstanceOf(
        NonRetryableJobError,
      );
      expect(await tx.select().from(sessions)).toHaveLength(2);
      expect(await tx.select().from(idempotencyKeys)).toHaveLength(2);
      expect(await tx.select().from(passwordResetTokens)).toHaveLength(3);
    }),
  );

  it("[AC-T-M5-042-04] makes one payload for the one live organization", () =>
    withRollbackTx(async (tx) => {
      const service = await seed(tx);
      const payloads = await service.payloadsFor(now);
      expect(payloads.map((p) => p.orgId)).toEqual([fx.org.chainOpsTeam.id]);
    }));

  it("[AC-T-M5-042-06] a sweepAt in the future keeps live rows", () =>
    withRollbackTx(async (tx) => {
      const service = await seed(tx);
      const future = {
        ...maintenance,
        sweepAt: after(365 * 24 * hour).toISOString() as IsoUtcString,
      };
      await expect(service.cleanupSessions(future)).resolves.toBe(1);
      await expect(service.cleanupIdempotencyKeys(future)).resolves.toBe(1);
      const left = await tx.select({ hash: sessions.tokenHash }).from(sessions);
      expect(left).toEqual([{ hash: "live" }]);
    }));
});
