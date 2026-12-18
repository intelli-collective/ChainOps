// The run page's scan read (#207): project visibility and run ownership are checked before C-016.
import { Inject, Injectable } from "@nestjs/common";
import { type CallContext, m1, m4, m5, type ProjectId, type RunId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";

@Injectable()
export class RunScanQueryService {
  constructor(
    @Inject(m4.SCAN_READ_SERVICE) private readonly scans: m4.ScanReadService,
    @Inject(m1.RUN_READ_SERVICE) private readonly runs: m1.RunReadService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.PROJECT_LIFECYCLE_SERVICE) private readonly projects: m5.ProjectLifecycleService,
  ) {}

  async get(
    ctx: CallContext,
    projectId: ProjectId,
    runId: RunId,
  ): Promise<{ scan: m4.ScanSummary | null }> {
    // @Requires is route metadata only; the project check happens here (same as approvals).
    const access = await this.permissions.can(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    const visible =
      ctx.projectId === projectId &&
      access.allowed &&
      (await this.projects.getLifecycle(ctx, projectId)) !== "deleted";
    const run = visible ? (await this.runs.getRunSummaries(ctx, [runId])).get(runId) : undefined;
    if (run?.projectId !== projectId) {
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Run not found.",
      });
    }
    return { scan: await this.scans.getForRun(ctx, runId) };
  }
}
