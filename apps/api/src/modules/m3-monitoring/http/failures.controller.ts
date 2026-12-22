import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type ProjectId, type WatcherFailureId } from "@chainops/contracts";
import type { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { WatcherFailuresQueryService } from "../application/watcher-failures-query.service.js";
import { failuresQuery, failuresPage, failureDetail } from "./failures.schema.js";
@Controller("projects/:projectId/failures")
export class FailuresController {
  constructor(
    private readonly failures: WatcherFailuresQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}
  @Requires("project.view")
  @Get()
  @Polled()
  @ApiOkResponse({ standardSchema: failuresPage })
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: failuresQuery }) query: z.infer<typeof failuresQuery>,
    @Req() request: unknown,
  ): Promise<z.infer<typeof failuresPage>> {
    return this.failures.list(
      await this.contexts.fromRequest(request),
      projectId,
      query.limit,
      query.cursor as WatcherFailureId | undefined,
    );
  }
  @Requires("project.view")
  @Get(":failureId")
  @Polled()
  @ApiOkResponse({ standardSchema: failureDetail })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("failureId", new ParseUUIDPipe({ version: "7" })) failureId: WatcherFailureId,
    @Req() request: unknown,
  ): Promise<z.infer<typeof failureDetail>> {
    return this.failures.get(await this.contexts.fromRequest(request), projectId, failureId);
  }
}
