import { m4, m5, type ProjectId, type RequestKey, type RunId } from "@chainops/contracts";
import {
  Body,
  Controller,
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
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { IdempotencyDelegated } from "../../../platform/http/idempotency-delegated.decorator.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  approvalDecisionBody,
  approvalDecisionRecord,
  type ApprovalDecisionBody,
} from "./approvals.schema.js";

class RejectionReasonRequiredError extends ValidationFailedError {
  override readonly code = "M4_REASON_REQUIRED";
}

@Controller("projects/:projectId/runs/:runId/approvals")
export class ApprovalDecisionController {
  constructor(
    @Inject(m4.APPROVAL_SERVICE) private readonly approvals: m4.ApprovalService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Post()
  @Requires("run.approve")
  @IdempotencyDelegated()
  @HttpCode(200)
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ standardSchema: approvalDecisionRecord })
  async decide(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("runId", new ParseUUIDPipe({ version: "7" })) runId: RunId,
    @Headers("idempotency-key") key: string | string[] | undefined,
    @Body({ schema: approvalDecisionBody }) body: ApprovalDecisionBody,
    @Req() request: unknown,
  ): Promise<m4.ApprovalDecisionRecord> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) {
      throw toProblem({
        category: "notFound",
        code: "PLATFORM_NOT_FOUND",
        message: "Run not found.",
      });
    }
    const requestKey = z.guid().safeParse(typeof key === "string" ? key.trim() : key);
    if (!requestKey.success) {
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "Must be one UUID.",
        },
      ]);
    }
    const result = await this.approvals.decideRun(ctx, {
      ...body,
      runId,
      requestKey: requestKey.data.toLowerCase() as RequestKey,
    });
    if (!result.ok) {
      if (result.error.code === "M4_REASON_REQUIRED") {
        throw new RejectionReasonRequiredError([
          {
            path: "reason",
            code: result.error.code,
            message: result.error.message,
          },
        ]);
      }
      throw toProblem(result.error);
    }
    return result.value;
  }
}
