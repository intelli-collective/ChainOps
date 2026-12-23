// C-034 project dashboard (ADR-027 rule 6, #294 / P-50): M5 asks each module for its own summary
// in parallel and puts the answers side by side. No module's table is read here (rule 6.1).
// `project.view` is checked once, here at the top (rule 6.2): `@Requires` on the route is only a
// marker until T-M5-007. A section that fails answers "unavailable" on its own; the page never
// fails as a whole (rule 6.3).
import { Inject, Injectable, Logger, type LoggerService, Optional } from "@nestjs/common";
import {
  type CallContext,
  type ErrorCode,
  type IsoUtcString,
  m1,
  m2,
  m3,
  m4,
  m5,
  type ProjectId,
} from "@chainops/contracts";
import { ForbiddenError, PlatformError } from "../../../platform/errors/platform.error.js";
import { type AuditLogItem, AuditLogService } from "./audit-log.service.js";

/** The dashboard shows a handful of events (the audit screen has the full log). */
export const RECENT_ACTIVITY_LIMIT = 5;

/**
 * ASSUMPTION: `recentActivity` carries the audit screen's `AuditLogItem` (no `details`, ADR-021
 * rule 2), not the contract's `AuditEvent` (which has `details`). The contract type would hand
 * `details` to every member who can open the dashboard. If the lead wants the contract type, only
 * this type and the activity reader below change.
 */
export interface ProjectDashboardView extends Omit<
  m5.ProjectDashboard,
  "recentActivity" | "deployments"
> {
  readonly deployments: m5.DashboardSection<DeploymentDashboardView>;
  readonly recentActivity: m5.DashboardSection<ReadonlyArray<AuditLogItem>>;
}

/**
 * Money and chain numbers are decimal strings in JSON (R10, API-09): `deployBlockNumber` is a
 * `bigint` in the contract type, and Nest's JSON serializer throws on a `bigint`, which would fail
 * the whole page and not just this section. Everything else is passed through as M2 gave it.
 */
export type ReleaseEvidenceView = Omit<m2.ReleaseEvidence, "deployBlockNumber"> & {
  readonly deployBlockNumber: string;
};
export interface DeploymentDashboardView {
  readonly latestDeploymentPerEnvironment: m2.DeploymentDashboardSummary["latestDeploymentPerEnvironment"];
  readonly latestReleases: ReadonlyArray<{
    readonly environmentId: m2.LatestRelease["environmentId"];
    readonly release: ReleaseEvidenceView | null;
  }>;
}

export function toDeploymentDashboardView(
  summary: m2.DeploymentDashboardSummary,
): DeploymentDashboardView {
  return {
    latestDeploymentPerEnvironment: summary.latestDeploymentPerEnvironment,
    latestReleases: summary.latestReleases.map(({ environmentId, release }) => ({
      environmentId,
      release: release && { ...release, deployBlockNumber: release.deployBlockNumber.toString() },
    })),
  };
}

/** Thrown inside a section reader when a facade answers a failed `Result`. */
class SectionFailed extends PlatformError {}

@Injectable()
export class DashboardService {
  constructor(
    @Inject(m1.PIPELINE_DASHBOARD) private readonly pipeline: m1.PipelineDashboardProvider,
    private readonly auditLog: AuditLogService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    // ASSUMPTION: M3 and M4 (P-51) bind their provider later, and a test module that boots this
    // service may leave any of them out. An absent token makes that section answer "unavailable";
    // the screen hides that card. If a module should be required, drop `@Optional()` and the boot
    // fails.
    @Optional()
    @Inject(m2.DEPLOYMENT_DASHBOARD)
    private readonly deployments?: m2.DeploymentDashboardProvider,
    @Optional()
    @Inject(m4.GOVERNANCE_DASHBOARD)
    private readonly governance?: m4.GovernanceDashboardProvider,
    @Optional()
    @Inject(m3.MONITORING_DASHBOARD)
    private readonly monitoring?: m3.MonitoringDashboardProvider,
    @Optional() private readonly logger: LoggerService = new Logger(DashboardService.name),
  ) {}

  /**
   * `ctx` comes from the session and the route (BE-20); `projectId` is `ctx.projectId`. A caller
   * without `project.view` gets the permission error, not a dashboard with empty sections.
   */
  async getDashboard(ctx: CallContext, projectId: ProjectId): Promise<ProjectDashboardView> {
    await this.permissions.assertCan(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
    const { governance, deployments, monitoring } = this;
    const [pipelineSection, governanceSection, deploymentsSection, monitoringSection, activity] =
      await Promise.all([
        this.section(ctx, "pipeline", () => this.pipeline.getDashboardSummary(ctx, projectId)),
        this.section(
          ctx,
          "governance",
          governance && (() => governance.getDashboardSummary(ctx, projectId)),
        ),
        this.section(
          ctx,
          "deployments",
          deployments &&
            (async () =>
              toDeploymentDashboardView(await deployments.getDashboardSummary(ctx, projectId))),
        ),
        this.section(
          ctx,
          "monitoring",
          monitoring && (() => monitoring.getDashboardSummary(ctx, projectId)),
        ),
        this.section(ctx, "recentActivity", () => this.recentActivity(ctx, projectId)),
      ]);
    return {
      projectId,
      generatedAt: new Date().toISOString() as IsoUtcString,
      pipeline: pipelineSection,
      governance: governanceSection,
      deployments: deploymentsSection,
      monitoring: monitoringSection,
      recentActivity: activity,
    };
  }

  /** `audit.view` is checked inside: a member without it gets this one section "unavailable". */
  private async recentActivity(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<AuditLogItem>> {
    const page = await this.auditLog.listForProject(ctx, projectId, {
      limit: RECENT_ACTIVITY_LIMIT,
    });
    if (!page.ok) throw new SectionFailed(page.error.code);
    return page.value.items;
  }

  /** `read` is absent when the owning module has not bound its provider yet. */
  private async section<S>(
    ctx: CallContext,
    name: string,
    read: (() => Promise<S>) | undefined,
  ): Promise<m5.DashboardSection<S>> {
    if (read === undefined) return this.unavailable(ctx, "PLATFORM_UNAVAILABLE");
    try {
      return { status: "ok", data: await read() };
    } catch (error) {
      const code: ErrorCode =
        error instanceof PlatformError ? error.code : "PLATFORM_INTERNAL_ERROR";
      // A refusal is expected (a Developer has no `audit.view`); anything else is worth a look.
      const message = `Dashboard section "${name}" unavailable: ${code} (correlation ${ctx.correlationId})`;
      if (error instanceof ForbiddenError) this.logger.debug?.(message);
      else this.logger.warn(message, error instanceof Error ? error.stack : undefined);
      return this.unavailable(ctx, code);
    }
  }

  private unavailable(
    ctx: CallContext,
    code: ErrorCode,
  ): { status: "unavailable"; code: ErrorCode; correlationId: CallContext["correlationId"] } {
    return { status: "unavailable", code, correlationId: ctx.correlationId };
  }
}
