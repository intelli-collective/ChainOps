import { Module } from "@nestjs/common";
import { PlatformAccessModule } from "./platform-access.module.js";

@Module({ imports: [PlatformAccessModule] })
export class PlatformAccessJobsModule {}
