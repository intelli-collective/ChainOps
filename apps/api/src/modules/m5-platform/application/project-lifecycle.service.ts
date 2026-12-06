// C-002 project lifecycle guard (ADR-020 rule 5, ADR-024). Other modules never read
// `platform.projects` (DB-23): they ask this service. A failure to read is thrown as
// UnavailableError (both methods), so a database error is never taken as "active".
import { Injectable } from "@nestjs/common";
import type { CallContext, ProjectId, ProjectLifecycle, Result } from "@chainops/contracts";
import { DatabaseService, type Tx } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { ProjectsRepository, type ProjectRow } from "../infra/projects.repository.js";

// Same text as PLATFORM_NOT_FOUND (Error-Codes.md): no hint whether the project exists.
const NOT_FOUND_MESSAGE = "Not found, or you don't have access.";
const ARCHIVED_MESSAGE = "This project is archived and read-only. Restore it to make changes.";

/**
 * ASSUMPTION: a project that is missing, belongs to another organization than `ctx`, or whose
 * organization is deleted reads as `deleted` (not found, ADR-020 rule 7, ADR-029 R-01). If
 * callers need to tell "unknown" from "deleted", the C-002 contract must add a value (ask first).
 */
function lifecycleOf(row: ProjectRow | undefined): ProjectLifecycle {
  if (row === undefined) return "deleted";
  return row.archivedAt === null ? "active" : "archived";
}

@Injectable()
export class ProjectLifecycleService {
  constructor(
    private readonly database: DatabaseService,
    private readonly projects: ProjectsRepository,
  ) {}

  /**
   * Takes `FOR SHARE` on the project row inside the caller's transaction, so archive (`FOR
   * UPDATE`) and the caller's write cannot race. Deleted or out-of-scope: M5_PROJECT_NOT_FOUND;
   * archived: M5_PROJECT_ARCHIVED.
   */
  async assertProjectActiveInTx(
    tx: Tx,
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<Result<void>> {
    let row: ProjectRow | undefined;
    try {
      row = await this.projects.findForShareInTx(tx, {
        organizationId: ctx.organizationId,
        projectId,
      });
    } catch (error) {
      // The caller's transaction is already failed by the driver error; rethrow it as a platform
      // error so a read failure is never taken as "active".
      throw new UnavailableError("database", { cause: error });
    }
    switch (lifecycleOf(row)) {
      case "deleted":
        return fail("notFound", "M5_PROJECT_NOT_FOUND", NOT_FOUND_MESSAGE);
      case "archived":
        return fail("conflict", "M5_PROJECT_ARCHIVED", ARCHIVED_MESSAGE);
      case "active":
        return ok(undefined);
    }
  }

  /** Lock-free read for ingress code (webhook push → ignored "Project archived"). */
  async getLifecycle(ctx: CallContext, projectId: ProjectId): Promise<ProjectLifecycle> {
    try {
      return await this.database.db.transaction(async (transaction) => {
        const row = await this.projects.findInTx(transaction as Tx, {
          organizationId: ctx.organizationId,
          projectId,
        });
        return lifecycleOf(row);
      });
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
  }
}
