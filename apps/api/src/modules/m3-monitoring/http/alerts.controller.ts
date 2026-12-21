import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type AlertId, type ProjectId } from "@chainops/contracts";
import type { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { AlertsQueryService } from "../application/alerts-query.service.js";
import { alertsQuery, alertsPage, alertDetail } from "./alerts.schema.js";
@Controller("projects/:projectId/alerts")
export class AlertsController {
  constructor(
    private readonly alerts: AlertsQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}
  @Requires("project.view")
  @Get()
  @Polled()
  @ApiOkResponse({ standardSchema: alertsPage })
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: alertsQuery }) query: z.infer<typeof alertsQuery>,
    @Req() request: unknown,
  ): Promise<z.infer<typeof alertsPage>> {
    return this.alerts.list(
      await this.contexts.fromRequest(request),
      projectId,
      query.limit,
      query.cursor as AlertId | undefined,
      query.state,
    );
  }
  @Requires("project.view")
  @Get(":alertId")
  @Polled()
  @ApiOkResponse({ standardSchema: alertDetail })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("alertId", new ParseUUIDPipe({ version: "7" })) alertId: AlertId,
    @Req() request: unknown,
  ): Promise<z.infer<typeof alertDetail>> {
    return this.alerts.get(await this.contexts.fromRequest(request), projectId, alertId);
  }
}
