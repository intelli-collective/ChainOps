// C-016 scan reads (#207, ADR-027 rule 3.6), replacing the TEMP-STAND-IN. Read-only, in-process.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, type IsoUtcString, m4, m5, type RunId } from "@chainops/contracts";
import { and, eq } from "drizzle-orm";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { UnavailableError } from "../../../platform/errors/platform.error.js";
import { securityScans } from "../infra/tables/security-scans.table.js";

@Injectable()
export class ScanReadService implements m4.ScanReadService {
  constructor(
    private readonly database: DatabaseService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
  ) {}

  /**
   * `null` when the run has no scan in the caller's project. A caller without `project.view` gets
   * the same answer, so nothing about another tenant's run can be learned.
   */
  async getForRun(ctx: CallContext, runId: RunId): Promise<m4.ScanSummary | null> {
    const { projectId, organizationId } = ctx;
    if (projectId === undefined) return null;
    const decision = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId,
      projectId,
    });
    if (!decision.allowed) return null;

    let row: typeof securityScans.$inferSelect | undefined;
    try {
      [row] = await this.database.db
        .select()
        .from(securityScans)
        .where(and(eq(securityScans.runId, runId), eq(securityScans.projectId, projectId)));
    } catch (error) {
      throw new UnavailableError("database", { cause: error });
    }
    if (!row) return null;
    return {
      scanId: row.id,
      runId: row.runId,
      status: row.status,
      failureReason: row.failureReason,
      findingCounts: row.findingCounts,
      slitherVersion: row.toolVersion,
      finishedAt: (row.finishedAt?.toISOString() as IsoUtcString | undefined) ?? null,
    };
  }
}
