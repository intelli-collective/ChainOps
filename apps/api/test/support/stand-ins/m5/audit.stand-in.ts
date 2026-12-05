// Stand-in for M5's C-004 audit service (TST-10, TST-11; ADR-021, ADR-028).
// In memory only: it keeps every recorded event so another module's test can assert
// "audit X recorded". The real `recordInTx` joins the caller's transaction; the stand-in ignores `tx`.
import type {
  AuditAction,
  AuditEventId,
  CallContext,
  IsoUtcString,
  m5,
  ProjectId,
  Tx,
} from "@chainops/contracts";

type AuditService = m5.AuditService;
type AuditEvent<A extends AuditAction = AuditAction> = m5.AuditEvent<A>;
type AuditEventInput<A extends AuditAction = AuditAction> = m5.AuditEventInput<A>;
type StandaloneAction =
  "m4.run.approval_refused" | "m1.signer.signing_refused" | "m1.signer.transaction_signed";

/** Fixed clock start: no real clock in stand-ins. Each event is one second later. */
const CLOCK_START_MS = Date.UTC(2026, 11, 1);

export class AuditStandIn implements AuditService {
  /** Every stored event, oldest first. */
  readonly events: AuditEvent[] = [];
  private failure: Error | undefined;

  /**
   * Test helper: make the next writes throw, to check that the caller's change rolls back
   * (C-004: an insert failure fails the business change).
   */
  failWith(error: Error | undefined): this {
    this.failure = error;
    return this;
  }

  recordInTx<A extends AuditAction>(
    _tx: Tx,
    ctx: CallContext,
    event: AuditEventInput<A>,
  ): Promise<AuditEventId> {
    return this.record(ctx, event);
  }

  recordStandalone<A extends StandaloneAction>(
    ctx: CallContext,
    event: AuditEventInput<A>,
  ): Promise<AuditEventId> {
    return this.record(ctx, event);
  }

  /** Newest first, at most `limit`. */
  listRecentForProject(
    _ctx: CallContext,
    projectId: ProjectId,
    limit: number,
  ): Promise<ReadonlyArray<AuditEvent>> {
    const recent = this.events.filter((e) => e.projectId === projectId).reverse();
    return Promise.resolve(recent.slice(0, Math.max(0, limit)));
  }

  /** Test helper: the events with this action, oldest first, typed by action. */
  recorded<A extends AuditAction>(action: A): ReadonlyArray<AuditEvent<A>> {
    return this.events.filter((e): e is AuditEvent<A> => e.action === action);
  }

  /** Test helper: the actions recorded so far, oldest first. */
  actions(): ReadonlyArray<AuditAction> {
    return this.events.map((e) => e.action);
  }

  private record<A extends AuditAction>(
    ctx: CallContext,
    input: AuditEventInput<A>,
  ): Promise<AuditEventId> {
    if (this.failure) return Promise.reject(this.failure);
    // ASSUMPTION: a repeated (action, operationKey) returns the first event's ID and stores
    // nothing (C-004: "a retried job cannot write twice"). The real service may differ in how it
    // reports the duplicate; the C-004 suite does not pin it yet (OPEN for M5).
    if (input.operationKey !== undefined) {
      const existing = this.events.find(
        (e) => e.action === input.action && e.operationKey === input.operationKey,
      );
      if (existing) return Promise.resolve(existing.id);
    }
    const n = this.events.length + 1;
    const event: AuditEvent<A> = {
      ...input,
      id: `019ae000-0000-7000-8000-${n.toString(16).padStart(12, "a")}` as AuditEventId,
      occurredAt: new Date(CLOCK_START_MS + n * 1000).toISOString() as IsoUtcString,
      actor: ctx.actor,
      correlationId: ctx.correlationId,
    };
    this.events.push(event);
    return Promise.resolve(event.id);
  }
}
