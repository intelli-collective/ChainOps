import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { EMAIL_SENDER } from "./application/email-sender.js";
import { SendEmailService } from "./application/send-email.service.js";
import { createEmailSender } from "./infra/email-sender.factory.js";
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
  ],
})
export class PlatformAccessJobsModule {}
