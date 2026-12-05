// CallContext plumbing (C-003 types, ADR-002 rule 8, BE-19..23).
import { Injectable } from "@nestjs/common";
import type { CallContext, CorrelationId } from "@chainops/contracts";
import { CLS_ID, ClsService } from "nestjs-cls";

/** What the caller supplies; the correlation ID always comes from request or job context. */
export type CallContextParts = Omit<CallContext, "correlationId">;

/**
 * Builds `ctx` with the current correlation ID. The actor and scope come from the server-side
 * session (M5 PermissionGuard, later ticket) or the job envelope, never from client input (BE-20).
 * Async-local storage holds only the correlation ID, never the actor (BE-23).
 */
@Injectable()
export class CallContextFactory {
  constructor(private readonly cls: ClsService) {}

  /** The current correlation ID, or undefined outside a request or job context. */
  currentCorrelationId(): CorrelationId | undefined {
    return this.cls.isActive() ? (this.cls.getId() as CorrelationId | undefined) : undefined;
  }

  create(parts: CallContextParts): CallContext {
    const correlationId = this.currentCorrelationId();
    if (!correlationId) {
      // A bug: ctx was built outside a request or `runWithCorrelationId` (BE-15).
      throw new Error("CallContext built outside a correlation context");
    }
    return { ...parts, correlationId };
  }

  /**
   * Runs `fn` with `correlationId` as the current ID, e.g. a job handler restoring the ID from
   * its envelope (ADR-008 rule 26). Log lines inside carry it.
   */
  runWithCorrelationId<T>(correlationId: CorrelationId, fn: () => T): T {
    return this.cls.run({ ifNested: "override" }, () => {
      this.cls.set(CLS_ID, correlationId);
      return fn();
    });
  }
}
