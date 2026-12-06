// C-004 audit service (ADR-028 rules 1-3, ADR-021 rule 1). `recordInTx` writes inside the
// caller's business transaction, so a rolled-back change leaves no audit row and a failed audit
// insert fails the change. `recordStandalone` uses its own short transaction, only for the
// three refusal/signer actions of ADR-028 rules 3.1-3.3. Actor and correlation ID come from
// `ctx`, never from the input.
import { Injectable } from "@nestjs/common";
import {
  AUDIT_ACTION_VALUES,
  type AuditAction,
  type AuditEventId,
  type CallContext,
  type CorrelationId,
  type IsoUtcString,
  type m5,
  type OrganizationId,
  type ProjectId,
  type SystemComponent,
  type UserId,
} from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { PlatformError } from "../../../platform/errors/platform.error.js";
import {
  type AuditEventRow,
  AuditEventsRepository,
  type AuditEventsExecutor,
  type NewAuditEventRow,
} from "../infra/audit-events.repository.js";

type StandaloneAction =
  "m4.run.approval_refused" | "m1.signer.signing_refused" | "m1.signer.transaction_signed";

/** ADR-028 rules 3.1-3.3: the only actions written outside the business transaction. */
export const STANDALONE_AUDIT_ACTIONS: ReadonlySet<AuditAction> = new Set<StandaloneAction>([
  "m4.run.approval_refused",
  "m1.signer.signing_refused",
  "m1.signer.transaction_signed",
]);

/** ASSUMPTION: the dashboard shows a handful of events; 100 caps one read. Raise if a screen needs more. */
export const MAX_RECENT_AUDIT_EVENTS = 100;

const KNOWN_ACTIONS: ReadonlySet<string> = new Set(AUDIT_ACTION_VALUES);

/** The audit insert failed; the caller's whole change rolls back (Error-Codes M5_AUDIT_WRITE_FAILED). */
export class AuditWriteFailedError extends PlatformError {
  constructor(options?: ErrorOptions) {
    super("M5_AUDIT_WRITE_FAILED", "audit write failed", options);
  }
}

@Injectable()
export class AuditService {
  constructor(
    private readonly database: DatabaseService,
    private readonly events: AuditEventsRepository,
  ) {}

  recordInTx<A extends AuditAction>(
    tx: Tx,
    ctx: CallContext,
    event: m5.AuditEventInput<A>,
  ): Promise<AuditEventId> {
    return this.write(tx, ctx, event);
  }

  recordStandalone<A extends StandaloneAction>(
    ctx: CallContext,
    event: m5.AuditEventInput<A>,
  ): Promise<AuditEventId> {
    // The type already limits the action; this guards callers that cast around it.
    if (!STANDALONE_AUDIT_ACTIONS.has(event.action)) {
      return Promise.reject(
        new AuditWriteFailedError({
          cause: new Error(`${event.action} must be written with recordInTx (ADR-028 rule 3.2)`),
        }),
      );
    }
    return this.database.withTransaction((tx) => this.write(tx, ctx, event));
  }

  async listRecentForProject(
    ctx: CallContext,
    projectId: ProjectId,
    limit: number,
  ): Promise<ReadonlyArray<m5.AuditEvent>> {
    const capped = Math.min(Math.max(0, Math.trunc(limit)), MAX_RECENT_AUDIT_EVENTS);
    if (capped === 0 || Number.isNaN(capped)) return [];
    const rows = await this.events.listRecentForProject(
      this.database.db,
      ctx.organizationId,
      projectId,
      capped,
    );
    return rows.map(toAuditEvent);
  }

  private async write(
    db: AuditEventsExecutor,
    ctx: CallContext,
    event: m5.AuditEventInput,
  ): Promise<AuditEventId> {
    // Second guard behind the AuditAction type (and the table's CHECK): an unknown name never
    // reaches SQL (ADR-028 rule 4).
    if (!KNOWN_ACTIONS.has(event.action)) {
      throw new AuditWriteFailedError({
        cause: new Error(`unknown audit action "${String(event.action)}"`),
      });
    }
    try {
      return (await this.events.insert(db, toRow(ctx, event))) as AuditEventId;
    } catch (error) {
      throw new AuditWriteFailedError({ cause: error });
    }
  }
}

/** Envelope from ADR-028 rule 2.1. Only the typed input fields are stored: no request body. */
export function toRow(ctx: CallContext, event: m5.AuditEventInput): NewAuditEventRow {
  const { actor } = ctx;
  return {
    actorType: actor.kind,
    actorUserId: actor.kind === "user" ? actor.userId : null,
    actorComponent: actor.kind === "system" ? actor.component : null,
    onBehalfOfUserId: actor.kind === "system" ? (actor.onBehalfOfUserId ?? null) : null,
    action: event.action,
    resourceType: event.resource.type,
    resourceId: event.resource.id,
    organizationId: event.organizationId,
    projectId: event.projectId ?? null,
    details: event.details,
    detailsSchemaVersion: event.detailsSchemaVersion,
    correlationId: ctx.correlationId,
    operationKey: event.operationKey ?? null,
  };
}

export function toAuditEvent(row: AuditEventRow): m5.AuditEvent {
  const actor: m5.AuditActor =
    row.actorType === "user"
      ? { kind: "user", userId: row.actorUserId as UserId }
      : {
          kind: "system",
          component: row.actorComponent as SystemComponent,
          ...(row.onBehalfOfUserId ? { onBehalfOfUserId: row.onBehalfOfUserId as UserId } : {}),
        };
  return {
    id: row.id as AuditEventId,
    occurredAt: row.occurredAt.toISOString() as IsoUtcString,
    actor,
    action: row.action,
    resource: { type: row.resourceType, id: row.resourceId },
    organizationId: row.organizationId as OrganizationId,
    ...(row.projectId ? { projectId: row.projectId as ProjectId } : {}),
    details: row.details as m5.AuditEvent["details"],
    detailsSchemaVersion: row.detailsSchemaVersion,
    correlationId: row.correlationId as CorrelationId,
    ...(row.operationKey ? { operationKey: row.operationKey } : {}),
  };
}
