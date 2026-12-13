// Audit event rows (Shared-Tables T-10, ADR-021 rule 1). Private to M5 (ADR-002 rule 5): every
// module writes through the C-004 AuditService only. Insert and select only: the table is
// append-only, so this repository has no update or delete.
import { Injectable } from "@nestjs/common";
import type { OrganizationId, ProjectId } from "@chainops/contracts";
import { and, desc, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Tx } from "../../../platform/db/database.service.js";
import { auditEvents } from "./tables/audit-events.table.js";

export type AuditEventsExecutor = NodePgDatabase | Tx;
export type AuditEventRow = typeof auditEvents.$inferSelect;
export type NewAuditEventRow = Omit<typeof auditEvents.$inferInsert, "id" | "occurredAt">;

@Injectable()
export class AuditEventsRepository {
  /**
   * Inserts the row and returns its ID. With an `operationKey` already stored for the same
   * action, stores nothing and returns the first row's ID (ADR-028 rule 2.1: retried jobs).
   */
  async insert(db: AuditEventsExecutor, row: NewAuditEventRow): Promise<string> {
    const [created] = await db
      .insert(auditEvents)
      .values(row)
      .onConflictDoNothing({ target: [auditEvents.action, auditEvents.operationKey] })
      .returning({ id: auditEvents.id });
    if (created) return created.id;
    if (row.operationKey === null || row.operationKey === undefined) {
      throw new Error("audit insert returned no row");
    }
    const [existing] = await db
      .select({ id: auditEvents.id })
      .from(auditEvents)
      .where(
        and(eq(auditEvents.action, row.action), eq(auditEvents.operationKey, row.operationKey)),
      );
    if (!existing) throw new Error("audit insert conflicted but no row holds the operation key");
    return existing.id;
  }

  /** Newest first. Scoped to the organization too, so another tenant's project ID finds nothing. */
  async listRecentForProject(
    db: AuditEventsExecutor,
    organizationId: OrganizationId,
    projectId: ProjectId,
    limit: number,
  ): Promise<AuditEventRow[]> {
    return db
      .select()
      .from(auditEvents)
      .where(
        and(eq(auditEvents.organizationId, organizationId), eq(auditEvents.projectId, projectId)),
      )
      .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id))
      .limit(limit);
  }

  /**
   * One page, newest first (#147). Returns up to `limit + 1` rows so the caller can tell whether
   * another page exists. The cursor is an event ID: the position is read from that row inside the
   * same organization and project, so microsecond timestamps are compared exactly and an ID from
   * another tenant is just an unknown cursor (it matches nothing and the page is empty).
   */
  async listPageForProject(
    db: AuditEventsExecutor,
    organizationId: OrganizationId,
    projectId: ProjectId,
    page: { readonly limit: number; readonly afterId?: string },
  ): Promise<AuditEventRow[]> {
    const inScope = and(
      eq(auditEvents.organizationId, organizationId),
      eq(auditEvents.projectId, projectId),
    );
    const after =
      page.afterId === undefined
        ? undefined
        : sql`(${auditEvents.occurredAt}, ${auditEvents.id}) < (
            select a.occurred_at, a.id from platform.audit_events a
            where a.id = ${page.afterId}
              and a.organization_id = ${organizationId} and a.project_id = ${projectId})`;
    return db
      .select()
      .from(auditEvents)
      .where(after ? and(inScope, after) : inScope)
      .orderBy(desc(auditEvents.occurredAt), desc(auditEvents.id))
      .limit(page.limit + 1);
  }
}
