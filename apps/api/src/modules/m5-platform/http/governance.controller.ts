// Project governance settings (ticket #414, FR-M5-089). The caller is always the session user:
// `ctx` comes from the session, never from the body (BE-20).
// ASSUMPTION: API-07 makes a state change a `POST` sub-resource with a verb, so the switch is
// `POST .../set-self-approval`; if the lead prefers `PUT`, only this file and the web client change.
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type ProjectId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { SelfApprovalService } from "../application/self-approval.service.js";
import {
  type GovernanceSettings,
  governanceSettings,
  type SelfApprovalBody,
  selfApprovalBody,
} from "./governance.schema.js";

@Controller("projects/:projectId/governance")
export class GovernanceController {
  constructor(
    private readonly selfApproval: SelfApprovalService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: governanceSettings })
  async settings(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Req() request: unknown,
  ): Promise<GovernanceSettings> {
    const result = await this.selfApproval.get(await this.contexts.fromRequest(request), projectId);
    if (!result.ok) throw toProblem(result.error);
    return { allowSelfApproval: result.value.allow };
  }

  /** PM only. Answers with the new setting, so the screen shows what the server holds. */
  @Post("set-self-approval")
  @HttpCode(200)
  @Requires("project.selfApproval.edit")
  @ApiOkResponse({ standardSchema: governanceSettings })
  async setSelfApproval(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Body({ schema: selfApprovalBody }) body: SelfApprovalBody,
    @Req() request: unknown,
  ): Promise<GovernanceSettings> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.selfApproval.setSelfApproval(ctx, { projectId, allow: body.allow });
    if (!result.ok) throw toProblem(result.error);
    return { allowSelfApproval: body.allow };
  }
}
