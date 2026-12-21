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
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { ApiHeader, ApiResponse } from "@nestjs/swagger";
import { m5, type AlertRuleId, type ProjectId } from "@chainops/contracts";
import { z } from "zod";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { AlertRulesService } from "../application/alert-rules.service.js";
import {
  alertRuleDetailResponse,
  alertRuleResponse,
  alertRulesResponse,
  alertRuleTargetsResponse,
  alertRuleStatusBody,
  type AlertRuleStatusBody,
  createAlertRuleBody,
  listAlertRulesQuery,
  type AlertRuleDetailView,
  type AlertRuleView,
  type AlertRulesView,
  type AlertRuleTargetsView,
  type CreateAlertRuleBody,
  type ListAlertRulesQuery,
  updateAlertRuleBody,
  type UpdateAlertRuleBody,
} from "./alert-rules.schema.js";

@Controller("projects/:projectId/alert-rules")
export class AlertRulesController {
  constructor(
    private readonly rules: AlertRulesService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  @ApiResponse({ status: 200, standardSchema: alertRulesResponse })
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: listAlertRulesQuery }) query: ListAlertRulesQuery,
    @Req() request: unknown,
  ): Promise<AlertRulesView> {
    return this.rules.list(await this.context(request, projectId), projectId, query);
  }
  @Requires("alertRule.manage")
  @Get("targets")
  @ApiResponse({ status: 200, standardSchema: alertRuleTargetsResponse })
  async targets(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Req() request: unknown,
  ): Promise<AlertRuleTargetsView> {
    return this.rules.targets(await this.context(request, projectId), projectId);
  }
  @Requires("project.view")
  @Get(":ruleId")
  @ApiResponse({ status: 200, standardSchema: alertRuleDetailResponse })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("ruleId", new ParseUUIDPipe({ version: "7" })) ruleId: AlertRuleId,
    @Req() request: unknown,
  ): Promise<AlertRuleDetailView> {
    return this.rules.get(await this.context(request, projectId), projectId, ruleId);
  }
  @Requires("alertRule.manage")
  @Post()
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiResponse({ status: 201, standardSchema: alertRuleResponse })
  async create(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Body({ schema: createAlertRuleBody }) body: CreateAlertRuleBody,
    @Headers("idempotency-key") key: string | undefined,
    @Req() request: unknown,
  ): Promise<AlertRuleView> {
    const ctx = await this.context(request, projectId);
    if (!z.uuid().safeParse(key).success)
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "One UUID is required for this create attempt.",
        },
      ]);
    return this.rules.create(ctx, projectId, body);
  }
  private async context(request: unknown, projectId: ProjectId) {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId)
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Not found, or you don't have access.",
      });
    return ctx;
  }
  @Requires("alertRule.manage")
  @Put(":ruleId")
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiResponse({ status: 200, standardSchema: alertRuleResponse })
  async update(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("ruleId", new ParseUUIDPipe({ version: "7" })) ruleId: AlertRuleId,
    @Body({ schema: updateAlertRuleBody }) body: UpdateAlertRuleBody,
    @Headers("idempotency-key") key: string | undefined,
    @Req() request: unknown,
  ): Promise<AlertRuleView> {
    const ctx = await this.context(request, projectId);
    if (!z.uuid().safeParse(key).success)
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "One UUID is required for this edit attempt.",
        },
      ]);
    return this.rules.update(ctx, projectId, ruleId, body);
  }
  @Requires("alertRule.manage")
  @Post(":ruleId/status")
  @HttpCode(200)
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiResponse({ status: 200, standardSchema: alertRuleResponse })
  async status(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("ruleId", new ParseUUIDPipe({ version: "7" })) ruleId: AlertRuleId,
    @Body({ schema: alertRuleStatusBody }) body: AlertRuleStatusBody,
    @Headers("idempotency-key") key: string | undefined,
    @Req() request: unknown,
  ): Promise<AlertRuleView> {
    const ctx = await this.context(request, projectId);
    if (!z.uuid().safeParse(key).success)
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "One UUID is required.",
        },
      ]);
    return this.rules.setEnabled(ctx, projectId, ruleId, body.enabled);
  }
}
