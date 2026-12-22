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
import {
  listProjectScansQuery,
  listScanFindingsBySeverityQuery,
  projectScanResponse,
  projectScansPage,
  scanFindingResponse,
  type ListProjectScansQuery,
  type ListScanFindingsBySeverityQuery,
  type ProjectScansPage,
  type ScanFindingResponse,
} from "./project-scans.schema.js";
import { scanFindingsPage, type ScanFindingsPage } from "./run-scan.schema.js";

const uuid = () => new ParseUUIDPipe({ version: "7" });

@Controller("projects/:projectId/security/scans")
export class ProjectScansController {
  constructor(
    private readonly scans: ProjectScansQueryService,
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

  @Get(":scanId/findings")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: scanFindingsPage })
  async findings(
    @Param("projectId", uuid()) projectId: ProjectId,
    @Param("scanId", uuid()) scanId: ScanId,
    @Query({ schema: listScanFindingsBySeverityQuery }) query: ListScanFindingsBySeverityQuery,
    @Req() request: unknown,
  ): Promise<ScanFindingsPage> {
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
