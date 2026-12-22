// The project-level reads' check: project visibility, one answer for every refusal (ADR-021).
import type { CallContext, m5, ProjectId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";

export function scanNotFound(message = "Scan not found.") {
  return toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message });
}

export async function assertProjectVisible(
  {
    permissions,
    projects,
  }: {
    readonly permissions: m5.PermissionService;
    readonly projects: m5.ProjectLifecycleService;
  },
  ctx: CallContext,
  projectId: ProjectId,
): Promise<void> {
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
  if (!visible) throw scanNotFound("Project not found.");
}
