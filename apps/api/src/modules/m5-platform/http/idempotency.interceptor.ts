// Global Idempotency-Key interceptor (ADR-007 rule 12, API-19, Shared-Tables T-12). Runs after the
// session guard, so the actor is the verified session user, never client input (BE-20).
//
// Applies to every signed-in POST that sends `Idempotency-Key` (ADR-007 r12: "any POST"; developer
// decision for #117: no opt-in decorator). Other methods, @Public routes and requests without the
// header pass through unchanged.
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  Logger,
  type NestInterceptor,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { UserId } from "@chainops/contracts";
import type { IncomingMessage } from "node:http";
import { catchError, from, mergeMap, type Observable, of, throwError } from "rxjs";
import { IDEMPOTENCY_DELEGATED } from "../../../platform/http/idempotency-delegated.decorator.js";
import { PlatformError, ValidationFailedError } from "../../../platform/errors/platform.error.js";
import {
  IdempotencyService,
  parseIdempotencyKey,
  requestFingerprint,
} from "../application/idempotency.service.js";
import { sessionOf } from "./session.guard.js";

const HEADER = "idempotency-key";

/**
 * Nest's `@HttpCode` metadata key (`HTTP_CODE_METADATA`, not exported from the package root).
 * ASSUMPTION: a route sets its success status with `@HttpCode` or uses the POST default 201.
 * A replay goes through the same route, so Nest answers with the same status either way.
 */
const HTTP_CODE_METADATA = "__httpCode__";
const POST_DEFAULT_STATUS = 201;

/** 409 `PLATFORM_IDEMPOTENCY_IN_PROGRESS`: same key + same body, first request still running. */
export class IdempotencyInProgressError extends PlatformError {
  constructor() {
    super("PLATFORM_IDEMPOTENCY_IN_PROGRESS", "Still working on your previous request.");
  }
}

/** 422 `PLATFORM_IDEMPOTENCY_KEY_REUSED`: same key, different request. */
export class IdempotencyKeyReusedError extends PlatformError {
  constructor() {
    super("PLATFORM_IDEMPOTENCY_KEY_REUSED", "Idempotency-Key was used for a different request");
  }
}

type IdempotentHttpRequest = IncomingMessage & {
  readonly originalUrl?: string;
  readonly body?: unknown;
};

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger("m5.idempotency");

  constructor(
    private readonly reflector: Reflector,
    private readonly idempotency: IdempotencyService,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (context.getType() !== "http") return next.handle();
    const request = context.switchToHttp().getRequest<IdempotentHttpRequest>();
    if (request.method !== "POST") return next.handle();
    // The route's command claims the key itself in its own transaction (C-039, `@IdempotencyDelegated`).
    if (this.reflector.get<boolean | undefined>(IDEMPOTENCY_DELEGATED, context.getHandler())) {
      return next.handle();
    }
    const header = request.headers[HEADER];
    if (header === undefined) return next.handle();
    const session = sessionOf(request);
    // ASSUMPTION: no signed-in user (@Public route) → no key row; T-12 keys rows by actor_user_id.
    if (!session) return next.handle();

    const key = parseIdempotencyKey(header);
    if (!key) {
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Must be one UUID.",
        },
      ]);
    }
    const path = (request.originalUrl ?? request.url ?? "/").split("?")[0] ?? "/";
    const actorUserId = session.userId;
    const outcome = await this.idempotency.claim({
      actorUserId,
      key,
      method: "POST",
      path,
      fingerprint: requestFingerprint("POST", path, request.body),
    });
    if (outcome.kind === "reused") throw new IdempotencyKeyReusedError();
    if (outcome.kind === "in_progress") throw new IdempotencyInProgressError();
    // Same route, so Nest applies the same success status as the first response.
    if (outcome.kind === "replay") return of(outcome.body);

    const status =
      this.reflector.get<number | undefined>(HTTP_CODE_METADATA, context.getHandler()) ??
      POST_DEFAULT_STATUS;
    return next.handle().pipe(
      mergeMap((body) => from(this.store(actorUserId, key, status, body))),
      // ASSUMPTION: an error response is not stored; the key is released so a retry runs again.
      // A failed command has rolled back (R11), so the retry still makes at most one effect.
      catchError((error: unknown) =>
        from(this.releaseQuietly(actorUserId, key)).pipe(mergeMap(() => throwError(() => error))),
      ),
    );
  }

  /** Stores the first response. A storage failure keeps the key in progress (409 on retry). */
  private async store(
    actorUserId: UserId,
    key: string,
    status: number,
    body: unknown,
  ): Promise<unknown> {
    try {
      await this.idempotency.complete(actorUserId, key, status, body);
    } catch (err) {
      this.logger.warn({ err, event: "idempotency.store_failed" }, "Idempotency key not stored");
    }
    return body;
  }

  private async releaseQuietly(actorUserId: UserId, key: string): Promise<void> {
    try {
      await this.idempotency.release(actorUserId, key);
    } catch (err) {
      this.logger.warn(
        { err, event: "idempotency.release_failed" },
        "Idempotency key not released",
      );
    }
  }
}
