import { Module, type OnModuleInit } from "@nestjs/common";
import { ClsModule, ClsService } from "nestjs-cls";
import { setCorrelationIdSource } from "../logging/correlation.js";
import { CallContextFactory } from "./call-context.factory.js";
import { CORRELATION_HEADER, correlationIdFor } from "./correlation-id.js";

/**
 * Request context (ADR-002 rules 8 and 10.1, ADR-008 rule 26): nestjs-cls middleware on every
 * route keeps the correlation ID, sends it back in `X-Request-Id`, and feeds it to every log line.
 * ASSUMPTION: a mounted middleware instead of the "CorrelationInterceptor" named in ADR-002
 * rule 10.1: it still runs first, and it also covers guards and Nest's own 404s.
 */
@Module({
  imports: [
    ClsModule.forRoot({
      global: true,
      middleware: {
        mount: true,
        generateId: true,
        idGenerator: correlationIdFor,
        setup: (
          cls: ClsService,
          _req: unknown,
          res: { setHeader(name: string, value: string): void },
        ) => {
          res.setHeader(CORRELATION_HEADER, cls.getId());
        },
      },
    }),
  ],
  providers: [CallContextFactory],
  exports: [CallContextFactory],
})
export class PlatformContextModule implements OnModuleInit {
  constructor(private readonly cls: ClsService) {}

  onModuleInit(): void {
    setCorrelationIdSource(() => (this.cls.isActive() ? this.cls.getId() : undefined));
  }
}
