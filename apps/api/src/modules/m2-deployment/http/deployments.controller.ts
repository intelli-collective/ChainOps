// GET /api/v1/projects/:projectId/deployments and GET /api/v1/projects/:projectId/deployments/:deploymentId
// (M2.3.F01, T-M2-003). Read-only, so an archived project still answers (ADR-024).
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { ApiHeader } from "@nestjs/swagger";
import {
  type Address,
  type ArtifactId,
  type CallContext,
  type DeploymentAttemptId,
  type DeploymentStage,
  type DeploymentStatus,
  type EnvironmentId,
  m5,
  type Network,
  type Page,
  type ProjectId,
  type RunId,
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
import { RequestDeploymentService } from "../application/request-deployment.service.js";
import {
  type ConstructorInputsResponse,
  type DeploymentEligibilityResponse,
  type DeploymentOptionsResponse,
  WizardQueryService,
} from "../application/wizard-query.service.js";
import {
  type ConstructorQuery,
  constructorQuery,
  type EligibilityQuery,
  eligibilityQuery,
  idempotencyKeyHeaderSchema,
  type ListDeploymentsQuery,
  listDeploymentsQuery,
  type OptionsQuery,
  optionsQuery,
  type RequestDeploymentBody,
  requestDeploymentBody,
} from "./deployments.schema.js";

const notFoundProblem = () =>
  toProblem({ category: "notFound", code: "PLATFORM_NOT_FOUND", message: "Deployment not found." });

export interface DeploymentRequestResponse {
  readonly id: DeploymentAttemptId;
  readonly projectId: ProjectId;
  readonly runId: RunId;
  readonly artifactId: ArtifactId;
  readonly environmentId: EnvironmentId;
  readonly network: Network;
  readonly chainId: string;
  readonly walletAddress: Address;
  readonly walletGeneration: number;
  readonly contractName: string;
  readonly valueWei: string;
  readonly gasLimit: string;
  readonly maxFeePerGasWei: string;
  readonly maxPriorityFeePerGasWei: string;
  readonly maxCostWei: string;
  readonly status: DeploymentStatus;
  readonly stage: DeploymentStage | null;
  readonly createdAt: string;
}

@Controller("projects/:projectId/deployments")
export class DeploymentsController {
  constructor(
    private readonly deployments: DeploymentsQueryService,
    private readonly requestService: RequestDeploymentService,
    private readonly wizardQuery: WizardQueryService,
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
      sort: query.sort,
      ...(query.status ? { status: query.status } : {}),
      ...(query.network ? { network: query.network } : {}),
      ...(cursor ? { cursor } : {}),
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("deployment.request")
  @Get("eligibility")
  async eligibility(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: eligibilityQuery }) query: EligibilityQuery,
    @Req() request: unknown,
  ): Promise<DeploymentEligibilityResponse> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.wizardQuery.getEligibility(ctx, projectId, query.runIds as RunId[]);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("deployment.request")
  @Get("options")
  async options(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: optionsQuery }) query: OptionsQuery,
    @Req() request: unknown,
  ): Promise<DeploymentOptionsResponse> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.wizardQuery.getOptions(ctx, projectId, query.runId as RunId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("deployment.request")
  @Get("constructor")
  async constructorInputs(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: constructorQuery }) query: ConstructorQuery,
    @Req() request: unknown,
  ): Promise<ConstructorInputsResponse> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.wizardQuery.getConstructorInputs(
      ctx,
      projectId,
      query.artifactId as ArtifactId,
    );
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

  @Requires("deployment.request")
  @Post("preflight")
  @HttpCode(200)
  async preflight(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Body({ schema: requestDeploymentBody }) body: RequestDeploymentBody,
    @Req() request: unknown,
  ) {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.requestService.preflight(ctx, {
      projectId,
      runId: body.runId as RunId,
      artifactId: body.artifactId as ArtifactId,
      environmentId: body.environmentId as EnvironmentId,
      constructorArgs: body.constructorArgs,
      valueWei: BigInt(body.valueWei),
    });
    if (!result.ok) throw toProblem(result.error);
    return {
      gasLimit: result.value.gasLimit.toString(),
      maxFeePerGasWei: result.value.maxFeePerGasWei.toString(),
      maxCostWei: result.value.maxCostWei.toString(),
      balanceWei: result.value.balanceWei.toString(),
      balanceAfterWei: result.value.balanceAfterWei.toString(),
    };
  }

  @Requires("deployment.request")
  @Post()
  @HttpCode(201)
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    description: "One UUID per review; a retry with the same key replays the answer.",
    schema: { type: "string", format: "uuid" },
  })
  async requestDeployment(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Body({ schema: requestDeploymentBody }) body: RequestDeploymentBody,
    @Headers("idempotency-key") idempotencyKey: unknown,
    @Req() request: unknown,
  ): Promise<DeploymentRequestResponse> {
    const parsedKey = idempotencyKeyHeaderSchema.safeParse(idempotencyKey);
    if (!parsedKey.success) {
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Idempotency-Key header must be a valid UUID.",
        },
      ]);
    }

    const ctx = await this.projectContext(request, projectId);
    const result = await this.requestService.requestDeployment(ctx, {
      projectId,
      runId: body.runId as RunId,
      artifactId: body.artifactId as ArtifactId,
      environmentId: body.environmentId as EnvironmentId,
      constructorArgs: body.constructorArgs,
      valueWei: BigInt(body.valueWei),
    });
    if (!result.ok) throw toProblem(result.error);
    const row = result.value;
    return {
      id: row.id,
      projectId: row.projectId,
      runId: row.runId,
      artifactId: row.artifactId,
      environmentId: row.environmentId,
      network: row.network,
      chainId: row.chainId.toString(),
      walletAddress: row.walletAddress,
      walletGeneration: row.walletGeneration,
      contractName: row.contractName,
      valueWei: row.valueWei.toString(),
      gasLimit: row.gasLimit.toString(),
      maxFeePerGasWei: row.maxFeePerGasWei.toString(),
      maxPriorityFeePerGasWei: row.maxPriorityFeePerGasWei.toString(),
      maxCostWei: row.maxCostWei.toString(),
      status: row.status,
      stage: row.stage,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async projectContext(request: unknown, projectId: ProjectId): Promise<CallContext> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) {
      throw notFoundProblem();
    }
    return ctx;
  }
}
