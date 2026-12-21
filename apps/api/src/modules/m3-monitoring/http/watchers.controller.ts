import {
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
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type ProjectId, type WatcherId } from "@chainops/contracts";
import type { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { WatchersQueryService } from "../application/watchers-query.service.js";
import { WatcherControlService } from "../application/watcher-control.service.js";
import {
  listWatchersQuery,
  watcherDetailResponse,
  watchersPageResponse,
} from "./watchers.schema.js";
import type { WatchersPage, WatcherDetail } from "../application/watcher-view.js";

@Controller("projects/:projectId/watchers")
export class WatchersController {
  constructor(
    private readonly watchers: WatchersQueryService,
    private readonly control: WatcherControlService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}
  @Requires("project.view")
  @Get()
  @Polled()
  @ApiOkResponse({ standardSchema: watchersPageResponse })
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: listWatchersQuery }) query: z.infer<typeof listWatchersQuery>,
    @Req() request: unknown,
  ): Promise<WatchersPage> {
    return this.watchers.list(
      await this.contexts.fromRequest(request),
      projectId,
      query.limit,
      (query.cursor as WatcherId | undefined) ?? null,
    );
  }
  @Requires("project.view")
  @Get(":watcherId")
  @Polled()
  @ApiOkResponse({ standardSchema: watcherDetailResponse })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Req() request: unknown,
  ): Promise<WatcherDetail> {
    return this.watchers.get(await this.contexts.fromRequest(request), projectId, watcherId);
  }
  /** FR-M3-007 Disconnect: pausing a Paused watcher returns it unchanged. */
  @Requires("watcher.manage")
  @Post(":watcherId/pause")
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: watcherDetailResponse })
  async pause(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Req() request: unknown,
  ): Promise<WatcherDetail> {
    return this.control.pause(await this.contexts.fromRequest(request), projectId, watcherId);
  }
  /** FR-M3-007 Resume Monitoring: resuming a running watcher returns it unchanged. */
  @Requires("watcher.manage")
  @Post(":watcherId/resume")
  @HttpCode(200)
  @ApiOkResponse({ standardSchema: watcherDetailResponse })
  async resume(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Req() request: unknown,
  ): Promise<WatcherDetail> {
    return this.control.resume(await this.contexts.fromRequest(request), projectId, watcherId);
  }
}
