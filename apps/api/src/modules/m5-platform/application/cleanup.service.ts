// The two periodic cleanup jobs of M5 (Jobs-and-Events §2.4, T-M5-042): `m5.cleanup-sessions`
// deletes expired sessions (ADR-019 rule 1) and dead verification and reset tokens (rules 9.3 and 6.1, #165, #166), and
// `m5.cleanup-idempotency-keys` deletes idempotency rows past their 24 h window (ADR-007 rule 12, ADR-008 rule 7). Each job starts with
// `permissions.forJob(payload, "system.maintenance.cleanup")` (R2, JOB-10).
// The cutoff is the window's `sweepAt`, not the clock at run time, so a late or repeated delivery
// deletes the same rows. It is capped at the current time, so a payload with a `sweepAt` in the
// future (producer bug, clock skew, a hand-made job) can never remove a live row (R135-01).
import { randomUUID } from "node:crypto";
import { Inject, Injectable, Logger, type LoggerService, Optional } from "@nestjs/common";
import {
  m5,
  type CleanupPayload,
  type CorrelationId,
  type IsoUtcString,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { EmailVerificationTokensRepository } from "../infra/email-verification-tokens.repository.js";
import { IdempotencyKeysRepository } from "../infra/idempotency-keys.repository.js";
import { OrganizationsRepository } from "../infra/organizations.repository.js";
import { PasswordResetTokensRepository } from "../infra/password-reset-tokens.repository.js";
import { SessionsRepository } from "../infra/sessions.repository.js";

const ACTION = "system.maintenance.cleanup";

/** `sweepAt`, but never later than now. */
function cutoffOf(payload: CleanupPayload): Date {
  return new Date(Math.min(Date.parse(payload.sweepAt), Date.now()));
}

@Injectable()
export class CleanupService {
  constructor(
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    private readonly database: DatabaseService,
    private readonly sessions: SessionsRepository,
    private readonly idempotencyKeys: IdempotencyKeysRepository,
    private readonly organizations: OrganizationsRepository,
    private readonly verificationTokens: EmailVerificationTokensRepository,
    private readonly resetTokens: PasswordResetTokensRepository,
    @Optional() private readonly logger: LoggerService = new Logger(CleanupService.name),
  ) {}

  /**
   * One payload per organization for the window (C-006, Jobs-and-Events §1).
   * ASSUMPTION: sessions and idempotency keys are not organization-scoped, so each organization's
   * job runs the same time-bound delete; the repeats are harmless and the later ones remove
   * nothing. If there is no organization yet, no payload is made and nothing is swept until the
   * first one exists.
   */
  async payloadsFor(scheduledAt: Date): Promise<CleanupPayload[]> {
    const orgIds = await this.organizations.listLiveIds(this.database.db);
    return orgIds.map((orgId) => ({
      v: 1,
      correlationId: randomUUID() as CorrelationId,
      actor: { kind: "system", component: "platform.maintenance" },
      orgId,
      sweepAt: scheduledAt.toISOString() as IsoUtcString,
    }));
  }

  /** Returns how many sessions were deleted. */
  async cleanupSessions(payload: CleanupPayload): Promise<number> {
    await this.permissions.forJob(payload, ACTION);
    const deleted = await this.sessions.deleteExpired(this.database.db, cutoffOf(payload));
    const tokens = await this.verificationTokens.deleteDead(this.database.db, cutoffOf(payload));
    const resets = await this.resetTokens.deleteDead(this.database.db, cutoffOf(payload));
    this.logger.log({
      event: "cleanup.sessions",
      module: "m5",
      deleted,
      verificationTokens: tokens,
      resetTokens: resets,
      msg: "Expired sessions and dead verification and reset tokens deleted",
    });
    return deleted;
  }

  /** Returns how many idempotency rows were deleted. */
  async cleanupIdempotencyKeys(payload: CleanupPayload): Promise<number> {
    await this.permissions.forJob(payload, ACTION);
    const deleted = await this.idempotencyKeys.deleteExpired(this.database.db, cutoffOf(payload));
    this.logger.log({
      event: "cleanup.idempotency_keys",
      module: "m5",
      deleted,
      msg: "Expired idempotency keys deleted",
    });
    return deleted;
  }
}
