// The project audit log, newest first, paged (M5.8.F01, M5.8.F02, FR-M5-080..084, #147).
// Read-only, so an archived project still answers (ADR-024). Filters, search and export are
// T-M5-040. The caller needs `audit.view` on the project: Owner, Admin, or that project's PM
// (Permission-Catalogue #9). Anyone else gets ROLE_INSUFFICIENT; a project outside the caller's
// organization is the same 404 as an unknown one (API-06, resolved by the call context).
import { Inject, Injectable } from "@nestjs/common";
import {
  type AuditAction,
  type AuditResourceType,
  type CallContext,
  type CorrelationId,
  m5,
  type ProjectId,
  type Result,
  type SystemComponent,
  type UserId,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ok } from "../../../platform/errors/result.js";
import { type AuditEventRow, AuditEventsRepository } from "../infra/audit-events.repository.js";

/** ASSUMPTION: M5-internal response shape until the web ticket needs it in contracts (R4). */
export type AuditLogActor =
  | { readonly kind: "user"; readonly userId: UserId; readonly displayName: string | null }
  | {
      readonly kind: "system";
      readonly component: SystemComponent;
      /** The user a system action ran for, when there was one. */
      readonly onBehalfOf: { readonly userId: UserId; readonly displayName: string | null } | null;
    };

/**
 * One row of the log. `details` is left out on purpose: the list shows who did what and when;
 * a detail view comes with T-M5-040 and must go through the central redaction (ADR-021 rule 2).
 */
export interface AuditLogItem {
  readonly id: string;
  readonly occurredAt: string;
  readonly actor: AuditLogActor;
  readonly action: AuditAction;
  readonly resource: { readonly type: AuditResourceType; readonly id: string };
  readonly correlationId: CorrelationId;
}

export interface AuditLogPage {
  readonly items: ReadonlyArray<AuditLogItem>;
  /** API-15: opaque; null on the last page. */
  readonly nextCursor: string | null;
}

export interface AuditLogRequest {
  readonly limit: number;
  /** An opaque value from a previous `nextCursor`. */
  readonly cursor?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const encodeAuditCursor = (eventId: string): string =>
  Buffer.from(JSON.stringify({ id: eventId })).toString("base64url");

/** `null` when the value is not one this service issued. */
export function decodeAuditCursor(cursor: string): string | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
      id?: unknown;
    } | null;
    return typeof parsed?.id === "string" && UUID.test(parsed.id) ? parsed.id : null;
  } catch {
    return null;
  }
}

@Injectable()
export class AuditLogService {
  constructor(
    private readonly database: DatabaseService,
    private readonly events: AuditEventsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.MEMBERS_DIRECTORY) private readonly directory: m5.MembersDirectory,
  ) {}

  /**
   * `ctx` comes from the session and the route (BE-20), and carries this project. A malformed
   * cursor is the controller's validation error; one that points at no row of this project
   * gives an empty page, never another tenant's data.
   */
  async listForProject(
    ctx: CallContext,
    projectId: ProjectId,
    request: AuditLogRequest,
  ): Promise<Result<AuditLogPage>> {
    await this.permissions.assertCan(ctx, "audit.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    const afterId = request.cursor === undefined ? undefined : decodeAuditCursor(request.cursor);
    if (request.cursor !== undefined && afterId === null) {
      return ok({ items: [], nextCursor: null });
    }
    const rows = await this.events.listPageForProject(
      this.database.db,
      ctx.organizationId,
      projectId,
      { limit: request.limit, ...(afterId ? { afterId } : {}) },
    );
    const pageRows = rows.slice(0, request.limit);
    const last = pageRows.at(-1);
    const names = await this.directory.getUserSummaries(ctx, userIdsOf(pageRows));
    const nameOf = (userId: UserId): string | null => names.get(userId)?.displayName ?? null;
    return ok({
      items: pageRows.map((row) => toItem(row, nameOf)),
      nextCursor: rows.length > request.limit && last ? encodeAuditCursor(last.id) : null,
    });
  }
}

function userIdsOf(rows: ReadonlyArray<AuditEventRow>): UserId[] {
  const ids = new Set<UserId>();
  for (const row of rows) {
    if (row.actorUserId) ids.add(row.actorUserId as UserId);
    if (row.onBehalfOfUserId) ids.add(row.onBehalfOfUserId as UserId);
  }
  return [...ids];
}

function toItem(row: AuditEventRow, nameOf: (userId: UserId) => string | null): AuditLogItem {
  const onBehalfOf = row.onBehalfOfUserId
    ? {
        userId: row.onBehalfOfUserId as UserId,
        displayName: nameOf(row.onBehalfOfUserId as UserId),
      }
    : null;
  const actor: AuditLogActor =
    row.actorType === "user"
      ? {
          kind: "user",
          userId: row.actorUserId as UserId,
          displayName: nameOf(row.actorUserId as UserId),
        }
      : { kind: "system", component: row.actorComponent as SystemComponent, onBehalfOf };
  return {
    id: row.id,
    occurredAt: row.occurredAt.toISOString(),
    actor,
    action: row.action,
    resource: { type: row.resourceType, id: row.resourceId },
    correlationId: row.correlationId as CorrelationId,
  };
}
