import { m5, type ProjectId, type ScanId } from "@chainops/contracts";
import {
  Controller,
  Get,
  Inject,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  Req,
} from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { ProjectScansQueryService } from "../application/project-scans-query.service.js";
import { ScanComparisonQueryService } from "../application/scan-comparison-query.service.js";
import { ScanPolicyQueryService } from "../application/scan-policy-query.service.js";
import {
  listProjectScansQuery,
  listScanFindingsBySeverityQuery,
  projectFindingsPage,
  projectScanResponse,
  projectScansPage,
  scanComparisonResponse,
  scanFindingResponse,
  scanPolicyResponse,
  type ListProjectScansQuery,
  type ListScanFindingsBySeverityQuery,
  type ProjectFindingsPage,
  type ProjectScansPage,
  type ScanComparisonResponse,
  type ScanFindingResponse,
  type ScanPolicyResponse,
} from "./project-scans.schema.js";

const uuid = () => new ParseUUIDPipe({ version: "7" });

@Controller("projects/:projectId/security/scans")
export class ProjectScansController {
  constructor(
    private readonly scans: ProjectScansQueryService,
    private readonly policies: ScanPolicyQueryService,
    private readonly comparisons: ScanComparisonQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: projectScansPage })
  async list(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Query({ schema: listProjectScansQuery }) query: ListProjectScansQuery,
    @Req() request: unknown,
  ): Promise<ProjectScansPage> {
    return this.scans.list(await this.contexts.fromRequest(request), projectId, query);
  }

  @Get(":scanId")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: projectScanResponse })
  async get(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Param("scanId", uuid()) scanId: ScanId,
    @Req() request: unknown,
  ) {
    return {
      scan: await this.scans.get(await this.contexts.fromRequest(request), projectId, scanId),
    };
  }

  @Get(":scanId/policy")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: scanPolicyResponse })
  async policy(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Param("scanId", uuid()) scanId: ScanId,
    @Req() request: unknown,
  ): Promise<ScanPolicyResponse> {
    return this.policies.get(await this.contexts.fromRequest(request), projectId, scanId);
  }

  @Get(":scanId/comparison")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: scanComparisonResponse })
  async comparison(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Param("scanId", uuid()) scanId: ScanId,
    @Req() request: unknown,
  ): Promise<ScanComparisonResponse> {
    return this.comparisons.get(await this.contexts.fromRequest(request), projectId, scanId);
  }

  @Get(":scanId/findings")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: projectFindingsPage })
  async findings(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Param("scanId", uuid()) scanId: ScanId,
    @Query({ schema: listScanFindingsBySeverityQuery }) query: ListScanFindingsBySeverityQuery,
    @Req() request: unknown,
  ): Promise<ProjectFindingsPage> {
    return this.scans.findings(await this.contexts.fromRequest(request), projectId, scanId, query);
  }

  @Get(":scanId/findings/:ordinal")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: scanFindingResponse })
  async finding(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Param("scanId", uuid()) scanId: ScanId,
    @Param("ordinal", ParseIntPipe) ordinal: number,
    @Req() request: unknown,
  ): Promise<ScanFindingResponse> {
    return this.scans.finding(await this.contexts.fromRequest(request), projectId, scanId, ordinal);
  }
}
