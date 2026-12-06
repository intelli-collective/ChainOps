import { Module } from "@nestjs/common";
import { DeliverNotificationHandler } from "./jobs/deliver-notification.handler.js";
import { PlatformAccessModule } from "./platform-access.module.js";

@Module({ imports: [PlatformAccessModule], providers: [DeliverNotificationHandler] })
export class PlatformAccessJobsModule {}
