import { Module, type DynamicModule } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { loadConfig } from "./load-config.js";

/**
 * The process's typed ConfigService (ADR-009 rules 3-4), built from the validated values only:
 * skipProcessEnv stops ConfigService from falling back to raw process.env strings.
 */
@Module({})
export class PlatformConfigModule {
  static forRuntime(runtime: "api" | "worker"): DynamicModule {
    return {
      module: PlatformConfigModule,
      global: true,
      providers: [
        {
          provide: ConfigService,
          useFactory: () => {
            const config = new ConfigService(loadConfig(runtime));
            // The setter is private in the types; ConfigModule.forRoot sets it the same way
            // (@nestjs/config 12.1.1 dist/config.module.js). ConfigModule itself is not used
            // because it writes validated values back into process.env.
            (config as unknown as { skipProcessEnv: boolean }).skipProcessEnv = true;
            return config;
          },
        },
      ],
      exports: [ConfigService],
    };
  }
}
