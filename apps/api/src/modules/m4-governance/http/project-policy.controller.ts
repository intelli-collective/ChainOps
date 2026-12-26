import { m4, m5, type ProjectId, type RequestKey } from "@chainops/contracts";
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
  Req,
} from "@nestjs/common";
import { ApiHeader, ApiOkResponse } from "@nestjs/swagger";
import { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { IdempotencyDelegated } from "../../../platform/http/idempotency-delegated.decorator.js";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { ProjectPolicyQueryService } from "../application/project-policy-query.service.js";
import { policySaveBody, policySaveResult, projectPolicy } from "./project-policy.schema.js";

@Controller("projects/:projectId/security/policy")
export class ProjectPolicyController {
  constructor(
    private readonly query: ProjectPolicyQueryService,
    @Inject(m4.POLICY_SERVICE) private readonly policies: m4.PolicyService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Get()
  @Requires("project.view")
  @ApiOkResponse({ standardSchema: projectPolicy })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Req() request: unknown,
  ) {
    return this.query.get(await this.contexts.fromRequest(request), projectId);
  }

  @Post()
  @Requires("policy.edit")
  @IdempotencyDelegated()
  @HttpCode(200)
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ standardSchema: policySaveResult })
  async save(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Headers("idempotency-key") header: string | string[] | undefined,
    @Body({ schema: policySaveBody }) body: z.output<typeof policySaveBody>,
    @Req() request: unknown,
  ): Promise<m4.PolicySaveResult> {
    const key = z.guid().safeParse(typeof header === "string" ? header.trim() : header);
    if (!key.success)
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Must be one UUID.",
        },
      ]);
    const result = await this.policies.save(await this.contexts.fromRequest(request), {
      ...body,
      projectId,
      basePolicyVersionId: body.basePolicyVersionId as m4.PolicySaveInput["basePolicyVersionId"],
      requestKey: key.data.toLowerCase() as RequestKey,
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }
}
