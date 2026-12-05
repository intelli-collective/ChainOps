import type { DynamicModule } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { LoggerModule } from "nestjs-pino";
import { knownSecretValues, loggerParams } from "./logger.options.js";

/** nestjs-pino for the api and worker (ADR-009 rule 7); needs PlatformConfigModule. */
export function platformLoggingModule(service: "api" | "worker"): DynamicModule {
  return LoggerModule.forRootAsync({
    inject: [ConfigService],
    useFactory: (config: ConfigService) =>
      loggerParams(
        service,
        {
          LOG_LEVEL: config.getOrThrow<string>("LOG_LEVEL"),
          CHAINOPS_LOG_FORMAT: config.get<"json" | "pretty">("CHAINOPS_LOG_FORMAT"),
        },
        knownSecretValues((name) => config.get(name)),
      ),
  });
}
