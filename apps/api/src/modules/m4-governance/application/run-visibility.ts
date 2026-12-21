// The route's project check: project visibility and run ownership, one answer for every refusal.
import type { CallContext, m1, m5, ProjectId, RunId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";

export async function assertRunVisible(
  {
    permissions,
    projects,
    runs,
  }: {
    readonly permissions: m5.PermissionService;
    readonly projects: m5.ProjectLifecycleService;
    readonly runs: m1.RunReadService;
  },
  ctx: CallContext,
  projectId: ProjectId,
  runId: RunId,
): Promise<void> {
  // @Requires is route metadata only; the project check happens here (same as approvals).
  const access = await permissions.can(ctx, "project.view", {
    type: "project",
    id: projectId,
    organizationId: ctx.organizationId,
    projectId,
  });
  const visible =
    ctx.projectId === projectId &&
    access.allowed &&
    (await projects.getLifecycle(ctx, projectId)) !== "deleted";
  const run = visible ? (await runs.getRunSummaries(ctx, [runId])).get(runId) : undefined;
  if (run?.projectId !== projectId) {
    throw toProblem({
      category: "notFound",
      code: "PLATFORM_NOT_FOUND",
      message: "Run not found.",
    });
  }
}
