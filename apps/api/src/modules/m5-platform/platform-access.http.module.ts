import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { IdempotencyService } from "./application/idempotency.service.js";
import { SessionService } from "./application/session.service.js";
import { CsrfGuard } from "./http/csrf.guard.js";
import { IdempotencyInterceptor } from "./http/idempotency.interceptor.js";
import { SessionGuard } from "./http/session.guard.js";
import { IdempotencyKeysRepository } from "./infra/idempotency-keys.repository.js";
import { SessionsRepository } from "./infra/sessions.repository.js";
import { PlatformAccessModule } from "./platform-access.module.js";

/**
 * API-only wiring (the worker never loads this module). Global guards run in this order:
 * CSRF first (also on @Public routes, ADR-019 rule 3), then the session (ADR-019 rule 1).
 * The Idempotency-Key interceptor runs after both guards (ADR-007 rule 12).
 * Session and idempotency classes stay inside M5: provided here, never exported (ADR-002 rule 5).
 */
@Module({
  imports: [PlatformAccessModule],
  providers: [
    SessionsRepository,
    SessionService,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    IdempotencyKeysRepository,
    IdempotencyService,
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
  ],
})
export class PlatformAccessHttpModule {}
