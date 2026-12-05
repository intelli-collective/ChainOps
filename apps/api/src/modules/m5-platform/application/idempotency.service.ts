// Idempotency-Key handling (ADR-007 rule 12, API-19, SM-20). The same signed-in user sending the
// same key with the same request gets the first response back instead of a second effect.
import { createHash } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { UserId } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import {
  type IdempotencyKeyRow,
  IdempotencyKeysRepository,
} from "../infra/idempotency-keys.repository.js";

/** ADR-007 rule 12: keys are kept for 24 hours. */
export const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Largest response body stored for replay, as UTF-8 JSON.
 * ASSUMPTION: 64 KiB; T-12 says "size-capped" without a number. A larger body is not stored and
 * the key is released, so a retry runs again and only the business keys prevent a duplicate.
 */
export const IDEMPOTENCY_MAX_BODY_BYTES = 64 * 1024;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The header value as a lower-case UUID, or undefined when it is not one UUID. */
export function parseIdempotencyKey(header: string | string[] | undefined): string | undefined {
  if (typeof header !== "string") return undefined;
  const value = header.trim();
  return UUID_PATTERN.test(value) ? value.toLowerCase() : undefined;
}

/**
 * SHA-256 (hex) of method + path + body (ADR-007 rule 12).
 * ASSUMPTION: the body is the parsed JSON body serialised again, and the path has no query string.
 * A client retry sends the same body, so key order matches; if it does not, the retry gets 422.
 */
export function requestFingerprint(method: string, path: string, body: unknown): string {
  return createHash("sha256")
    .update(`${method.toUpperCase()}\n${path}\n${JSON.stringify(body ?? null)}`, "utf8")
    .digest("hex");
}

export type ExistingKeyDecision =
  | { readonly kind: "replay"; readonly status: number; readonly body: unknown }
  | { readonly kind: "in_progress" }
  | { readonly kind: "reused" };

/** What to answer when a live row already holds the key (API-19). */
export function decideExisting(row: IdempotencyKeyRow, fingerprint: string): ExistingKeyDecision {
  if (row.requestFingerprint !== fingerprint) return { kind: "reused" };
  if (row.state === "completed" && row.responseStatus !== null) {
    return { kind: "replay", status: row.responseStatus, body: row.responseBody };
  }
  return { kind: "in_progress" };
}

export type ClaimOutcome = { readonly kind: "claimed" } | ExistingKeyDecision;

export interface IdempotentRequest {
  readonly actorUserId: UserId;
  readonly key: string;
  readonly method: string;
  readonly path: string;
  readonly fingerprint: string;
}

@Injectable()
export class IdempotencyService {
  constructor(
    private readonly database: DatabaseService,
    private readonly keys: IdempotencyKeysRepository,
  ) {}

  async claim(request: IdempotentRequest, now: Date = new Date()): Promise<ClaimOutcome> {
    const db = this.database.db;
    const claimed = await this.keys.claim(db, {
      actorUserId: request.actorUserId,
      key: request.key,
      requestFingerprint: request.fingerprint,
      method: request.method,
      path: request.path,
      createdAt: now,
      expiresAt: new Date(now.getTime() + IDEMPOTENCY_TTL_MS),
    });
    if (claimed) return { kind: "claimed" };
    const existing = await this.keys.find(db, request.actorUserId, request.key);
    // The row was deleted between the two statements (cleanup job): treat it as still running;
    // the client's next retry claims the key.
    if (!existing) return { kind: "in_progress" };
    return decideExisting(existing, request.fingerprint);
  }

  /**
   * Stores the response for replay. Returns false when the body is over the cap; the key is
   * released instead.
   */
  async complete(
    actorUserId: UserId,
    key: string,
    status: number,
    body: unknown,
  ): Promise<boolean> {
    const stored = body === undefined ? null : body;
    if (Buffer.byteLength(JSON.stringify(stored), "utf8") > IDEMPOTENCY_MAX_BODY_BYTES) {
      await this.release(actorUserId, key);
      return false;
    }
    await this.keys.complete(this.database.db, actorUserId, key, status, stored);
    return true;
  }

  async release(actorUserId: UserId, key: string): Promise<void> {
    await this.keys.release(this.database.db, actorUserId, key);
  }
}
