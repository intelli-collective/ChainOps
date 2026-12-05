import { Module, type DynamicModule } from "@nestjs/common";
import { DatabaseService } from "./db/database.service.js";

@Module({})
export class PlatformModule {
  static forRuntime(runtime: "api" | "worker"): DynamicModule {
    return {
      module: PlatformModule,
      global: true,
      providers: [{ provide: DatabaseService, useFactory: () => new DatabaseService(runtime) }],
      exports: [DatabaseService],
    };
  }
}
