import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type ProjectId } from "@chainops/contracts";
import type { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { OverviewQueryService } from "../application/overview-query.service.js";
import { overviewQuery, overviewSummary } from "./overview.schema.js";
@Controller("projects/:projectId/overview")
export class OverviewController {
  constructor(
    private readonly overview: OverviewQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}
  @Get()
  @Requires("project.view")
  @Polled()
  @ApiOkResponse({ standardSchema: overviewSummary })
  async summary(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: overviewQuery }) query: z.infer<typeof overviewQuery>,
    @Req() request: unknown,
  ): Promise<z.infer<typeof overviewSummary>> {
    return this.overview.summary(
      await this.contexts.fromRequest(request),
      projectId,
      query.chainId,
    );
  }
}
