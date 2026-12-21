import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from "@nestjs/common";
import { ApiOkResponse, ApiResponse } from "@nestjs/swagger";
import { m5, type AlertId, type ProjectId } from "@chainops/contracts";
import type { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { AlertsQueryService } from "../application/alerts-query.service.js";
import { AlertHandlingService } from "../application/alert-handling.service.js";
import type { AlertCommand } from "../domain/alert-transition.js";
import {
  alertsQuery,
  alertsPage,
  alertDetail,
  alertCommandBody,
  type AlertCommandBody,
} from "./alerts.schema.js";
@Controller("projects/:projectId/alerts")
export class AlertsController {
  constructor(
    private readonly alerts: AlertsQueryService,
    private readonly handling: AlertHandlingService,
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
  @Requires("alert.handle")
  @Post(":alertId/acknowledge")
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: alertDetail })
  acknowledge(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("alertId", new ParseUUIDPipe({ version: "7" })) alertId: AlertId,
    @Body({ schema: alertCommandBody }) body: AlertCommandBody,
    @Req() request: unknown,
  ): Promise<z.infer<typeof alertDetail>> {
    return this.command(request, projectId, alertId, "acknowledge", body);
  }
  @Requires("alert.handle")
  @Post(":alertId/resolve")
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: alertDetail })
  resolve(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("alertId", new ParseUUIDPipe({ version: "7" })) alertId: AlertId,
    @Body({ schema: alertCommandBody }) body: AlertCommandBody,
    @Req() request: unknown,
  ): Promise<z.infer<typeof alertDetail>> {
    return this.command(request, projectId, alertId, "resolve", body);
  }
  @Requires("alert.handle")
  @Post(":alertId/reopen")
  @HttpCode(200)
  @ApiResponse({ status: 200, standardSchema: alertDetail })
  reopen(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("alertId", new ParseUUIDPipe({ version: "7" })) alertId: AlertId,
    @Body({ schema: alertCommandBody }) body: AlertCommandBody,
    @Req() request: unknown,
  ): Promise<z.infer<typeof alertDetail>> {
    return this.command(request, projectId, alertId, "reopen", body);
  }
  /** API-07: state changes are POST sub-resources; the response is the fresh alert detail. */
  private async command(
    request: unknown,
    projectId: ProjectId,
    alertId: AlertId,
    command: AlertCommand,
    body: AlertCommandBody,
  ) {
    const ctx = await this.contexts.fromRequest(request);
    await this.handling.handle(ctx, projectId, alertId, command, body);
    return this.alerts.get(ctx, projectId, alertId);
  }
}
