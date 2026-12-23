// C-034 dashboard composition (ADR-027 rule 6; #294). Every module answer is a fake: this
// suite checks how M5 puts them together and how one failing section stays alone (rule 6.3).
import type { m1, m2, m3, m4, m5 } from "@chainops/contracts";
import { describe, expect, it, vi } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import type { AuditLogItem, AuditLogService } from "./audit-log.service.js";
import { DashboardService, RECENT_ACTIVITY_LIMIT } from "./dashboard.service.js";

const ctx = userCtx(fx.user.pm.id);
const projectId = fx.project.chainVault.id;

const pipelineSummary: m1.PipelineDashboardSummary = { latestRuns: [], source: null };
const governanceSummary = { pendingApprovalCount: 2 } as unknown as m4.GovernanceDashboardSummary;
const deploymentSummary = {
  latestDeploymentPerEnvironment: [],
  latestReleases: [],
} satisfies m2.DeploymentDashboardSummary;
const release = {
  registryEntryId: "entry-1",
  environmentId: "env-sepolia",
  network: "sepolia",
  contractName: "Escrow",
  version: 3,
  lifecycle: "active",
  deployBlockNumber: 9_007_199_254_740_993n,
} as unknown as m2.ReleaseEvidence;
const monitoringSummary = { openAlertCount: 1 } as unknown as m3.MonitoringDashboardSummary;
const activityItem = { id: "event-1", action: "m5.member.removed" } as unknown as AuditLogItem;

const provider = <S>(summary: S) => ({ getDashboardSummary: vi.fn().mockResolvedValue(summary) });
const failingProvider = (error: unknown) => ({
  getDashboardSummary: vi.fn().mockRejectedValue(error),
});

function build(
  overrides: {
    pipeline?: m1.PipelineDashboardProvider;
    governance?: m4.GovernanceDashboardProvider | undefined;
    deployments?: m2.DeploymentDashboardProvider | undefined;
    monitoring?: m3.MonitoringDashboardProvider | undefined;
    audit?: ReturnType<typeof vi.fn>;
    assertCan?: ReturnType<typeof vi.fn>;
  } = {},
) {
  const logger = { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() };
  const listForProject =
    overrides.audit ?? vi.fn().mockResolvedValue(ok({ items: [activityItem], nextCursor: null }));
  const assertCan = overrides.assertCan ?? vi.fn().mockResolvedValue(undefined);
  const has = (key: keyof typeof overrides) => key in overrides;
  const service = new DashboardService(
    overrides.pipeline ?? provider(pipelineSummary),
    { listForProject } as unknown as AuditLogService,
    { assertCan } as unknown as m5.PermissionService,
    has("deployments") ? overrides.deployments : provider(deploymentSummary),
    has("governance") ? overrides.governance : provider(governanceSummary),
    has("monitoring") ? overrides.monitoring : provider(monitoringSummary),
    logger,
  );
  return { service, logger, listForProject, assertCan };
}

describe("DashboardService", () => {
  it("[AC-P-50] [C-034] puts every module's answer in its own section", async () => {
    const { service, listForProject } = build();
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(dashboard).toMatchObject({
      projectId,
      pipeline: { status: "ok", data: pipelineSummary },
      governance: { status: "ok", data: governanceSummary },
      deployments: { status: "ok", data: deploymentSummary },
      monitoring: { status: "ok", data: monitoringSummary },
      recentActivity: { status: "ok", data: [activityItem] },
    });
    expect(listForProject).toHaveBeenCalledWith(ctx, projectId, { limit: RECENT_ACTIVITY_LIMIT });
  });

  it("[AC-P-50] [C-034] the block number leaves as a decimal string, so the page can be serialized", async () => {
    const { service } = build({
      deployments: provider({
        latestDeploymentPerEnvironment: [],
        latestReleases: [
          { environmentId: release.environmentId, release },
          { environmentId: "env-local" as m2.LatestRelease["environmentId"], release: null },
        ],
      } satisfies m2.DeploymentDashboardSummary),
    });
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(() => JSON.stringify(dashboard)).not.toThrow();
    expect(dashboard.deployments).toMatchObject({
      status: "ok",
      data: {
        latestReleases: [
          {
            release: { contractName: "Escrow", version: 3, deployBlockNumber: "9007199254740993" },
          },
          { release: null },
        ],
      },
    });
  });

  it("[AC-#294] a failing deployments summary makes only that section unavailable", async () => {
    const { service } = build({ deployments: failingProvider(new Error("registry store down")) });
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(dashboard.deployments).toEqual({
      status: "unavailable",
      code: "PLATFORM_INTERNAL_ERROR",
      correlationId: ctx.correlationId,
    });
    expect(dashboard.pipeline.status).toBe("ok");
    expect(dashboard.recentActivity.status).toBe("ok");
    expect(JSON.stringify(dashboard)).not.toContain("registry store down");
  });

  it("[AC-P-50] checks project.view once, on this project, before reading anything", async () => {
    const { service, assertCan } = build();
    await service.getDashboard(ctx, projectId);
    expect(assertCan).toHaveBeenCalledTimes(1);
    expect(assertCan).toHaveBeenCalledWith(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId: ctx.organizationId,
      projectId,
    });
  });

  it("[AC-P-50] a caller without project.view gets the denial and no module is read", async () => {
    const denial = new ForbiddenError("NOT_PROJECT_MEMBER");
    const pipeline = provider(pipelineSummary);
    const governance = provider(governanceSummary);
    const { service, listForProject } = build({
      assertCan: vi.fn().mockRejectedValue(denial),
      pipeline,
      governance,
    });
    await expect(service.getDashboard(ctx, projectId)).rejects.toBe(denial);
    expect(pipeline.getDashboardSummary).not.toHaveBeenCalled();
    expect(governance.getDashboardSummary).not.toHaveBeenCalled();
    expect(listForProject).not.toHaveBeenCalled();
  });

  it("[AC-#294] one failing summary shows a partial error, not a blank page", async () => {
    const { service, logger } = build({
      pipeline: failingProvider(new Error("connection reset by 10.0.0.7")),
    });
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(dashboard.pipeline).toEqual({
      status: "unavailable",
      code: "PLATFORM_INTERNAL_ERROR",
      correlationId: ctx.correlationId,
    });
    expect(dashboard.governance.status).toBe("ok");
    expect(dashboard.deployments.status).toBe("ok");
    expect(dashboard.recentActivity.status).toBe("ok");
    expect(logger.warn).toHaveBeenCalledTimes(1);
  });

  it("[AC-#294] the answer never carries the failure's message", async () => {
    const { service } = build({
      pipeline: failingProvider(new Error("connection reset by 10.0.0.7")),
    });
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(JSON.stringify(dashboard)).not.toContain("10.0.0.7");
  });

  it("[AC-#294] a module that has not bound its provider is unavailable on its own", async () => {
    const { service } = build({
      governance: undefined,
      deployments: undefined,
      monitoring: undefined,
    });
    const dashboard = await service.getDashboard(ctx, projectId);
    for (const section of [dashboard.governance, dashboard.deployments, dashboard.monitoring]) {
      expect(section).toEqual({
        status: "unavailable",
        code: "PLATFORM_UNAVAILABLE",
        correlationId: ctx.correlationId,
      });
    }
    expect(dashboard.pipeline.status).toBe("ok");
  });

  it("[AC-#294] a member without audit.view loses only the activity section", async () => {
    const { service, logger } = build({
      audit: vi.fn().mockRejectedValue(new ForbiddenError("ROLE_INSUFFICIENT")),
    });
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(dashboard.recentActivity).toMatchObject({ status: "unavailable", code: "M5_FORBIDDEN" });
    expect(dashboard.pipeline.status).toBe("ok");
    // A refusal is expected, so it is not a warning.
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("[AC-#294] a failed audit read keeps its error code", async () => {
    const { service } = build({
      audit: vi
        .fn()
        .mockResolvedValue(fail("notFound", "PLATFORM_NOT_FOUND", "Project not found.")),
    });
    const dashboard = await service.getDashboard(ctx, projectId);
    expect(dashboard.recentActivity).toMatchObject({
      status: "unavailable",
      code: "PLATFORM_NOT_FOUND",
    });
  });

  it("[AC-#294] a section that throws does not stop the others from being read", async () => {
    const monitoring = provider(monitoringSummary);
    const { service } = build({ pipeline: failingProvider(new Error("boom")), monitoring });
    await service.getDashboard(ctx, projectId);
    expect(monitoring.getDashboardSummary).toHaveBeenCalledWith(ctx, projectId);
  });
});
