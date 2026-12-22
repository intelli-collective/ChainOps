// Unit tests for the M5 cleanup jobs (T-M5-042, #135). Repositories and permissions are fakes;
// the real deletes are covered in infra/cleanup.repositories.int.spec.ts.
import type {
  CleanupPayload,
  CorrelationId,
  IsoUtcString,
  OrganizationId,
  m5,
} from "@chainops/contracts";
import { QUEUE_PAYLOAD_SCHEMAS } from "@chainops/contracts";
import type { LoggerService } from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DatabaseService } from "../../../platform/db/database.service.js";
import { NonRetryableJobError } from "../../../platform/errors/platform.error.js";
import type { EmailVerificationTokensRepository } from "../infra/email-verification-tokens.repository.js";
import type { IdempotencyKeysRepository } from "../infra/idempotency-keys.repository.js";
import type { OrganizationsRepository } from "../infra/organizations.repository.js";
import type { PasswordResetTokensRepository } from "../infra/password-reset-tokens.repository.js";
import type { SessionsRepository } from "../infra/sessions.repository.js";
import { CleanupService } from "./cleanup.service.js";

const ORG_A = "019ae000-0000-7000-8000-0000000001a1" as OrganizationId;
const ORG_B = "019ae000-0000-7000-8000-0000000001a2" as OrganizationId;
const sweepAt = "2026-12-09T12:00:00.000Z" as IsoUtcString;

const payload: CleanupPayload = {
  v: 1,
  correlationId: "019ae000-0000-7000-8000-0000000001c1" as CorrelationId,
  actor: { kind: "system", component: "platform.maintenance" },
  orgId: ORG_A,
  sweepAt,
};

// The service caps the cutoff at the clock, so the clock is fixed an hour after `sweepAt`.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-09T13:00:00.000Z") });
});
afterEach(() => {
  vi.useRealTimers();
});

function setup(forbidden = false) {
  const db = { marker: "db" };
  const permissions = {
    forJob: vi.fn(() =>
      forbidden
        ? Promise.reject(new NonRetryableJobError("M5_FORBIDDEN", "role_insufficient"))
        : Promise.resolve({}),
    ),
  };
  const sessions = {
    deleteExpired: vi.fn<(db: unknown, now: Date) => Promise<number>>(() => Promise.resolve(3)),
  };
  const idempotencyKeys = {
    deleteExpired: vi.fn<(db: unknown, now: Date) => Promise<number>>(() => Promise.resolve(5)),
  };
  const organizations = { listLiveIds: vi.fn(() => Promise.resolve([ORG_A, ORG_B])) };
  const verificationTokens = { deleteDead: vi.fn(() => Promise.resolve(2)) };
  const resetTokens = { deleteDead: vi.fn(() => Promise.resolve(4)) };
  const logger = { log: vi.fn() };
  const service = new CleanupService(
    permissions as unknown as m5.PermissionService,
    { db } as unknown as DatabaseService,
    sessions as unknown as SessionsRepository,
    idempotencyKeys as unknown as IdempotencyKeysRepository,
    organizations as unknown as OrganizationsRepository,
    verificationTokens as unknown as EmailVerificationTokensRepository,
    resetTokens as unknown as PasswordResetTokensRepository,
    logger as unknown as LoggerService,
  );
  return {
    service,
    db,
    permissions,
    sessions,
    idempotencyKeys,
    organizations,
    resetTokens,
    logger,
  };
}

describe("CleanupService.cleanupSessions", () => {
  it("[AC-T-M5-042-01] re-authorizes first, then deletes sessions expired at sweepAt", async () => {
    const { service, db, permissions, sessions } = setup();
    await expect(service.cleanupSessions(payload)).resolves.toBe(3);
    expect(permissions.forJob).toHaveBeenCalledWith(payload, "system.maintenance.cleanup");
    expect(sessions.deleteExpired).toHaveBeenCalledWith(db, new Date(sweepAt));
    expect(permissions.forJob.mock.invocationCallOrder[0]).toBeLessThan(
      sessions.deleteExpired.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("[AC-T-M5-042-03] deletes nothing when the actor is refused", async () => {
    const { service, sessions, resetTokens } = setup(true);
    await expect(service.cleanupSessions(payload)).rejects.toBeInstanceOf(NonRetryableJobError);
    expect(sessions.deleteExpired).not.toHaveBeenCalled();
    expect(resetTokens.deleteDead).not.toHaveBeenCalled();
  });

  it("[AC-406-01] also sweeps dead reset tokens at the same cutoff", async () => {
    const { service, db, resetTokens } = setup();
    await service.cleanupSessions(payload);
    expect(resetTokens.deleteDead).toHaveBeenCalledWith(db, new Date(sweepAt));
  });

  it("[AC-T-M5-042-02] delivered twice: both runs use the same cutoff", async () => {
    const { service, sessions } = setup();
    await service.cleanupSessions(payload);
    await service.cleanupSessions(payload);
    expect(sessions.deleteExpired.mock.calls.map(([, cutoff]) => cutoff)).toEqual([
      new Date(sweepAt),
      new Date(sweepAt),
    ]);
  });
});

describe("CleanupService cutoff cap", () => {
  const future = { ...payload, sweepAt: "2027-01-01T00:00:00.000Z" as IsoUtcString };

  it("[AC-T-M5-042-06] a sweepAt in the future deletes as of now, not as of sweepAt (sessions)", async () => {
    const { service, db, sessions } = setup();
    await service.cleanupSessions(future);
    expect(sessions.deleteExpired).toHaveBeenCalledWith(db, new Date("2026-12-09T13:00:00.000Z"));
  });

  it("[AC-T-M5-042-06] a sweepAt in the future deletes as of now, not as of sweepAt (keys)", async () => {
    const { service, db, idempotencyKeys } = setup();
    await service.cleanupIdempotencyKeys(future);
    expect(idempotencyKeys.deleteExpired).toHaveBeenCalledWith(
      db,
      new Date("2026-12-09T13:00:00.000Z"),
    );
  });
});

describe("CleanupService.cleanupIdempotencyKeys", () => {
  it("[AC-T-M5-042-01] re-authorizes first, then deletes keys expired at sweepAt", async () => {
    const { service, db, permissions, idempotencyKeys } = setup();
    await expect(service.cleanupIdempotencyKeys(payload)).resolves.toBe(5);
    expect(permissions.forJob).toHaveBeenCalledWith(payload, "system.maintenance.cleanup");
    expect(idempotencyKeys.deleteExpired).toHaveBeenCalledWith(db, new Date(sweepAt));
  });

  it("[AC-T-M5-042-03] deletes nothing when the actor is refused", async () => {
    const { service, idempotencyKeys } = setup(true);
    await expect(service.cleanupIdempotencyKeys(payload)).rejects.toBeInstanceOf(
      NonRetryableJobError,
    );
    expect(idempotencyKeys.deleteExpired).not.toHaveBeenCalled();
  });
});

describe("CleanupService.payloadsFor", () => {
  it("[AC-T-M5-042-04] makes one valid system payload per live organization", async () => {
    const { service } = setup();
    const payloads = await service.payloadsFor(new Date(sweepAt));
    expect(payloads.map((p) => p.orgId)).toEqual([ORG_A, ORG_B]);
    for (const made of payloads) {
      expect(made.sweepAt).toBe(sweepAt);
      expect(made.actor).toEqual({ kind: "system", component: "platform.maintenance" });
      expect(() => QUEUE_PAYLOAD_SCHEMAS["m5.cleanup-sessions"].parse(made)).not.toThrow();
      expect(() => QUEUE_PAYLOAD_SCHEMAS["m5.cleanup-idempotency-keys"].parse(made)).not.toThrow();
    }
  });

  it("[AC-T-M5-042-04] makes no payload when there is no organization", async () => {
    const { service, organizations } = setup();
    organizations.listLiveIds.mockResolvedValueOnce([]);
    await expect(service.payloadsFor(new Date(sweepAt))).resolves.toEqual([]);
  });
});
