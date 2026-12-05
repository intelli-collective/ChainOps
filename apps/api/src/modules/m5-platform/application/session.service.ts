// Server-side sessions (ADR-019 rule 1, IMP-S-029). The cookie carries a random token; the
// database keeps only its SHA-256 hash. Roles are never stored in a session (rule 1.4).
import { createHash, randomBytes } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { SessionsRepository } from "../infra/sessions.repository.js";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

/** ADR-019 rule 1.1: idle expiry 7 days, absolute expiry 30 days. */
export const SESSION_IDLE_MS = 7 * DAY_MS;
export const SESSION_ABSOLUTE_MS = 30 * DAY_MS;
/** ADR-019 rule 1.3: `last_seen_at` is written at most every 10 minutes. */
export const SESSION_TOUCH_INTERVAL_MS = 10 * MINUTE_MS;

/** 32 random bytes in base64url without padding (ADR-019 rule 1.2). */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** The signed-in user behind a request. Carries no roles (ADR-019 rule 1.4, BE-22). */
export interface AuthenticatedSession {
  readonly sessionId: string;
  readonly userId: UserId;
}

export interface NewSession extends AuthenticatedSession {
  /** Goes into the cookie only. Never log or store it (ADR-019 security notes). */
  readonly token: string;
  readonly absoluteExpiresAt: Date;
}

export interface SessionOrigin {
  readonly userAgentSummary?: string;
  readonly ip?: string;
}

/** ASSUMPTION: the hash is stored as lowercase hex; T-02 names only "SHA-256 of the token". */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

@Injectable()
export class SessionService {
  constructor(
    private readonly database: DatabaseService,
    private readonly sessions: SessionsRepository,
  ) {}

  /** A new session at sign-in: always a fresh token, never a reused one (rule 1.5). */
  async createInTx(tx: Tx, userId: UserId, origin: SessionOrigin = {}): Promise<NewSession> {
    const token = randomBytes(32).toString("base64url");
    const now = new Date();
    const absoluteExpiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_MS);
    const row = await this.sessions.insert(tx, {
      tokenHash: hashSessionToken(token),
      userId,
      createdAt: now,
      lastSeenAt: now,
      idleExpiresAt: new Date(now.getTime() + SESSION_IDLE_MS),
      absoluteExpiresAt,
      userAgentSummary: origin.userAgentSummary ?? null,
      createdIp: origin.ip ?? null,
    });
    return { sessionId: row.id, userId, token, absoluteExpiresAt };
  }

  /**
   * The session for a cookie token, or null when the token is malformed, unknown or expired
   * (rule 1.3). Slides the idle expiry, never past the absolute expiry.
   * ASSUMPTION: an expired row is left for `m5.cleanup-sessions`; deleting it here would add a
   * write to a request that is refused anyway.
   */
  async lookup(token: string | undefined): Promise<AuthenticatedSession | null> {
    if (token === undefined || !TOKEN_PATTERN.test(token)) return null;
    const db = this.database.db;
    const row = await this.sessions.findByTokenHash(db, hashSessionToken(token));
    if (!row) return null;
    const now = Date.now();
    if (now >= row.idleExpiresAt.getTime() || now >= row.absoluteExpiresAt.getTime()) return null;
    if (now - row.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS) {
      const idle = Math.min(now + SESSION_IDLE_MS, row.absoluteExpiresAt.getTime());
      await this.sessions.touch(db, row.id, new Date(now), new Date(idle));
    }
    return { sessionId: row.id, userId: row.userId as UserId };
  }

  /** Sign-out deletes the row (rule 1.5). */
  async revokeInTx(tx: Tx, sessionId: string): Promise<void> {
    await this.sessions.deleteById(tx, sessionId);
  }

  /**
   * Sign-out by the cookie token: deletes its row if there is one (rule 1.5). A malformed,
   * unknown or already expired token is a no-op, so sign-out always succeeds.
   */
  async revokeByToken(token: string | undefined): Promise<void> {
    if (token === undefined || !TOKEN_PATTERN.test(token)) return;
    await this.sessions.deleteByTokenHash(this.database.db, hashSessionToken(token));
  }

  /** Password reset revokes all; password change keeps the current one (rule 9.1). */
  async revokeAllForUserInTx(tx: Tx, userId: UserId, keepSessionId?: string): Promise<void> {
    await this.sessions.deleteByUser(tx, userId, keepSessionId);
  }
}
