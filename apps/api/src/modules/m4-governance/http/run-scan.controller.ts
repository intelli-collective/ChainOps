import { m4, m5, type ProjectId, type RunId } from "@chainops/contracts";
import { Controller, Get, Inject, Param, ParseUUIDPipe, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { RunScanQueryService } from "../application/run-scan-query.service.js";
import { runScanResponse } from "./run-scan.schema.js";

@Controller("projects/:projectId/runs/:runId/scan")
export class RunScanController {
  constructor(
    private readonly scans: RunScanQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: runScanResponse })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runId", new ParseUUIDPipe({ version: "7" })) runId: RunId,
    @Req() request: unknown,
  ): Promise<{ scan: m4.ScanSummary | null }> {
    return this.scans.get(await this.contexts.fromRequest(request), projectId, runId);
  }
}
