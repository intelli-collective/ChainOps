// GET /api/v1/projects/{projectId}/audit — the project audit log, newest first (M5.8.F01,
// M5.8.F02, #147). The organization and the caller come from the session and the route (BE-20),
// never from the query. Read-only, so an archived project still answers (ADR-024).
import { Controller, Get, Inject, Param, Query, Req } from "@nestjs/common";
import { m5, type ProjectId } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type AuditLogPage,
  AuditLogService,
  decodeAuditCursor,
} from "../application/audit-log.service.js";
import { type ListAuditQuery, listAuditQuery } from "./audit.schema.js";

@Controller("projects/:projectId/audit")
export class AuditController {
  constructor(
    private readonly auditLog: AuditLogService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  /**
   * `audit.view` is checked by the service (`@Requires` is the route marker, ADR-020 rule 1.4):
   * Owner, Admin and that project's PM pass; a Developer gets 403 ROLE_INSUFFICIENT.
   */
  @Requires("audit.view")
  @Get()
  async list(
    @Param("projectId") projectId: string,
    @Query({ schema: listAuditQuery }) query: ListAuditQuery,
    @Req() request: unknown,
  ): Promise<AuditLogPage> {
    if (query.cursor !== undefined && decodeAuditCursor(query.cursor) === null) {
      throw new ValidationFailedError([
        { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid cursor." },
      ]);
    }
    // Resolves the project through the caller's own memberships: an unknown, deleted, malformed
    // or another tenant's ID is the same 404 (API-06).
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.auditLog.listForProject(ctx, ctx.projectId as ProjectId, {
      limit: query.limit,
      ...(query.cursor === undefined ? {} : { cursor: query.cursor }),
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }
}
