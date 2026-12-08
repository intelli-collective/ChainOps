// GET /api/v1/projects/:projectId/deployments and GET /api/v1/projects/:projectId/deployments/:deploymentId
// (M2.3.F01, T-M2-003). Read-only, so an archived project still answers (ADR-024).
import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import {
  type CallContext,
  type DeploymentAttemptId,
  m5,
  type Page,
  type ProjectId,
} from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  decodeDeploymentCursor,
  type DeploymentCursor,
  type DeploymentDetail,
  DeploymentsQueryService,
  type DeploymentSummary,
} from "../application/deployments-query.service.js";
import { type ListDeploymentsQuery, listDeploymentsQuery } from "./deployments.schema.js";

const notFoundProblem = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Deployment not found." });

@Controller("projects/:projectId/deployments")
export class DeploymentsController {
  constructor(
    private readonly deployments: DeploymentsQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: listDeploymentsQuery }) query: ListDeploymentsQuery,
    @Req() request: unknown,
  ): Promise<Page<DeploymentSummary>> {
    const ctx = await this.projectContext(request, projectId);
    let cursor: DeploymentCursor | undefined;
    if (query.cursor !== undefined) {
      const decoded = decodeDeploymentCursor(query.cursor);
      if (!decoded) {
        throw new ValidationFailedError([
          { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid cursor." },
        ]);
      }
      cursor = decoded;
    }
    const result = await this.deployments.listDeployments(ctx, projectId, {
      limit: query.limit,
      ...(cursor ? { cursor } : {}),
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("project.view")
  @Get(":deploymentId")
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("deploymentId", new ParseUUIDPipe({ version: "7" })) deploymentId: DeploymentAttemptId,
    @Req() request: unknown,
  ): Promise<DeploymentDetail> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.deployments.getDeployment(ctx, projectId, deploymentId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  private async projectContext(request: unknown, projectId: ProjectId): Promise<CallContext> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) {
      throw notFoundProblem();
    }
    return ctx;
  }
}
