import { APPROVAL_FILTER_VALUES, m5, type ProjectId, type RunId } from "@chainops/contracts";
import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { ApiOkResponse, ApiQuery } from "@nestjs/swagger";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { ApprovalsQueryService } from "../application/approvals-query.service.js";
import {
  approvalReview,
  approvalsPage,
  type ApprovalReview,
  listApprovalsQuery,
  type ApprovalsPage,
  type ListApprovalsQuery,
} from "./approvals.schema.js";

@Controller("projects/:projectId/approvals")
export class ApprovalsController {
  constructor(
    private readonly approvals: ApprovalsQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: approvalsPage })
  @ApiQuery({ name: "filter", enum: [...APPROVAL_FILTER_VALUES], required: false })
  @ApiQuery({ name: "cursor", type: String, required: false })
  @ApiQuery({ name: "limit", type: Number, required: false })
  @ApiQuery({ name: "search", type: String, required: false })
  @ApiQuery({ name: "reviewer", type: String, required: false })
  @ApiQuery({ name: "decidedFrom", type: String, required: false })
  @ApiQuery({ name: "decidedThrough", type: String, required: false })
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: listApprovalsQuery }) query: ListApprovalsQuery,
    @Req() request: unknown,
  ): Promise<ApprovalsPage> {
    return this.approvals.list(await this.contexts.fromRequest(request), projectId, query);
  }

  @Get(":runId")
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: approvalReview })
  async review(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runId", new ParseUUIDPipe({ version: "7" })) runId: RunId,
    @Req() request: unknown,
  ): Promise<ApprovalReview> {
    return this.approvals.review(await this.contexts.fromRequest(request), projectId, runId);
  }
}
