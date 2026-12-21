import { m5, type ProjectId, type RunId } from "@chainops/contracts";
import { Controller, Get, Inject, Param, ParseUUIDPipe, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { RunPolicyQueryService } from "../application/run-policy-query.service.js";
import { runPolicyResponse, type RunPolicyResponse } from "./run-policy.schema.js";

@Controller("projects/:projectId/runs/:runId/policy")
export class RunPolicyController {
  constructor(
    private readonly policy: RunPolicyQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: runPolicyResponse })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runId", new ParseUUIDPipe({ version: "7" })) runId: RunId,
    @Req() request: unknown,
  ): Promise<RunPolicyResponse> {
    return this.policy.get(await this.contexts.fromRequest(request), projectId, runId);
  }
}
