import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EMAIL_SENDER } from "./application/email-sender.js";
import { CleanupService } from "./application/cleanup.service.js";
import { SendEmailService } from "./application/send-email.service.js";
import { createEmailSender } from "./infra/email-sender.factory.js";
import { EmailVerificationTokensRepository } from "./infra/email-verification-tokens.repository.js";
import { PasswordResetTokensRepository } from "./infra/password-reset-tokens.repository.js";
import { IdempotencyKeysRepository } from "./infra/idempotency-keys.repository.js";
import { OrganizationsRepository } from "./infra/organizations.repository.js";
import { SessionsRepository } from "./infra/sessions.repository.js";
import { CleanupIdempotencyKeysHandler } from "./jobs/cleanup-idempotency-keys.handler.js";
import { CleanupSessionsHandler } from "./jobs/cleanup-sessions.handler.js";
import { DeliverNotificationHandler } from "./jobs/deliver-notification.handler.js";
import { SendEmailHandler } from "./jobs/send-email.handler.js";
import { PlatformAccessModule } from "./platform-access.module.js";

@Module({
  imports: [PlatformAccessModule],
  providers: [
    DeliverNotificationHandler,
    // Only the worker sends e-mail (Configuration-List §7: SMTP credentials are worker-only).
    { provide: EMAIL_SENDER, useFactory: createEmailSender, inject: [ConfigService] },
    SendEmailService,
    SendEmailHandler,
    // `m5.cleanup-sessions` and `m5.cleanup-idempotency-keys` (#135). The repositories are
    // private to M5 (ADR-002 rule 5): provided here again, never exported.
    SessionsRepository,
    IdempotencyKeysRepository,
    OrganizationsRepository,
    EmailVerificationTokensRepository,
    PasswordResetTokensRepository,
    CleanupService,
    CleanupSessionsHandler,
    CleanupIdempotencyKeysHandler,
  ],
})
export class PlatformAccessJobsModule {}
