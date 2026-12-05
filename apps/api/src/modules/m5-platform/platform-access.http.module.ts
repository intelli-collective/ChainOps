import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { SessionService } from "./application/session.service.js";
import { CsrfGuard } from "./http/csrf.guard.js";
import { SessionGuard } from "./http/session.guard.js";
import { SessionsRepository } from "./infra/sessions.repository.js";
import { PlatformAccessModule } from "./platform-access.module.js";

/**
 * API-only wiring (the worker never loads this module). Global guards run in this order:
 * CSRF first (also on @Public routes, ADR-019 rule 3), then the session (ADR-019 rule 1).
 * Session classes stay inside M5: provided here, never exported (ADR-002 rule 5).
 */
@Module({
  imports: [PlatformAccessModule],
  providers: [
    SessionsRepository,
    SessionService,
    { provide: APP_GUARD, useClass: CsrfGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
})
export class PlatformAccessHttpModule {}
