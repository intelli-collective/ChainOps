// The project self-approval switch (C-030 `setSelfApproval`, FR-M5-089, ticket #414): the PM
// decides whether a run's initiator may approve their own run. One transaction changes T-07
// `allow_self_approval` and records `m5.project.self_approval_changed`, so neither exists alone.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m5, type ProjectId, type Result } from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { ProjectsRepository } from "../infra/projects.repository.js";

/** Error-Codes.md `PLATFORM_NOT_FOUND`: never says which of "missing" or "not yours". */
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";
const ARCHIVED_MESSAGE = "This project is archived and read-only. Restore it to make changes.";

@Injectable()
export class SelfApprovalService implements Pick<m5.MembershipCommands, "setSelfApproval"> {
  constructor(
    private readonly database: DatabaseService,
    private readonly projects: ProjectsRepository,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
  ) {}

  /**
   * `GET`: the current setting. Needs `project.view` (Owner/Admin, or a project PM/Developer):
   * `@Requires` is only a marker today, so the service enforces it (R2, ADR-020).
   */
  async get(ctx: CallContext, projectId: ProjectId): Promise<Result<{ readonly allow: boolean }>> {
    await this.permissions.assertCan(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    const allow = await this.database.withTransaction((tx) =>
      this.projects.findSelfApprovalInTx(tx, { organizationId: ctx.organizationId, projectId }),
    );
    if (allow === undefined) return fail("notFound", "PLATFORM_NOT_FOUND", NOT_FOUND_MESSAGE);
    return ok({ allow });
  }

  /**
   * PM only (`project.selfApproval.edit`, ADR-020 rule 3.1; an Owner or Admin who is not the PM
   * is refused). Setting the value it already has succeeds and writes no audit event, so a
   * double click leaves one event. ASSUMPTION: the audit `from`/`to` come from the locked row,
   * not from the client.
   */
  async setSelfApproval(
    ctx: CallContext,
    input: { readonly projectId: ProjectId; readonly allow: boolean },
  ): Promise<Result<void>> {
    await this.permissions.assertCan(ctx, "project.selfApproval.edit", {
      type: "project",
      id: input.projectId,
      organizationId: ctx.organizationId,
      projectId: input.projectId,
    });
    const projectCtx: CallContext = { ...ctx, projectId: input.projectId };
    return this.database.withTransaction(async (tx): Promise<Result<void>> => {
      const previous = await this.projects.setSelfApprovalInTx(
        tx,
        { organizationId: ctx.organizationId, projectId: input.projectId },
        input.allow,
      );
      if (previous === undefined)
        return fail("notFound", "M5_PROJECT_NOT_FOUND", NOT_FOUND_MESSAGE);
      if (previous === "archived") return fail("conflict", "M5_PROJECT_ARCHIVED", ARCHIVED_MESSAGE);
      if (previous !== input.allow) {
        await this.audit.recordInTx(tx, projectCtx, {
          action: "m5.project.self_approval_changed",
          resource: { type: "project", id: input.projectId },
          organizationId: ctx.organizationId,
          projectId: input.projectId,
          details: { from: previous, to: input.allow },
          detailsSchemaVersion: 1,
        });
      }
      return ok(undefined);
    });
  }
}
