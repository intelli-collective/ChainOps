import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from "@nestjs/common";
import { ApiHeader, ApiOkResponse, ApiResponse } from "@nestjs/swagger";
import { m5, type ProjectId, type RegistryEntryId, type WatcherId } from "@chainops/contracts";
import { z } from "zod";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { WatchersQueryService } from "../application/watchers-query.service.js";
import { WatcherSettingsService } from "../application/watcher-settings.service.js";
import { WatcherControlService } from "../application/watcher-control.service.js";
import { WatcherRegistrationService } from "../application/watcher-registration.service.js";
import {
  addSubscriptionBody,
  addWatcherBody,
  listWatchersQuery,
  setSubscriptionBody,
  updateWatcherSettingsBody,
  watcherDetailResponse,
  watcherWithSubscriptionsResponse,
  watcherResponse,
  watcherTargetsResponse,
  watchersPageResponse,
  type AddSubscriptionBody,
  type SetSubscriptionBody,
  type UpdateWatcherSettingsBody,
} from "./watchers.schema.js";
import type { WatcherTargetsView } from "./watchers.schema.js";
import type {
  WatchersPage,
  WatcherDetail,
  WatcherView,
  WatcherWithSubscriptions,
} from "../application/watcher-view.js";

@Controller("projects/:projectId/watchers")
export class WatchersController {
  constructor(
    private readonly watchers: WatchersQueryService,
    private readonly settings: WatcherSettingsService,
    private readonly control: WatcherControlService,
    private readonly registration: WatcherRegistrationService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}
  private requireIdempotencyKey(key: string | undefined) {
    if (!z.uuid().safeParse(key).success)
      throw new ValidationFailedError([
        {
          path: "headers.Idempotency-Key",
          code: "PLATFORM_VALIDATION_FAILED",
          message: "One UUID is required for this attempt.",
        },
      ]);
  }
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
  /** FR-M3-003 Add Contract: the picker's choices (declared before `:watcherId`, API-conventions). */
  @Requires("watcher.manage")
  @Get("targets")
  @ApiOkResponse({ standardSchema: watcherTargetsResponse })
  async targets(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Req() request: unknown,
  ): Promise<WatcherTargetsView> {
    return this.registration.targets(await this.contexts.fromRequest(request), projectId);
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
  @Requires("watcher.manage")
  @Put(":watcherId/settings")
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ standardSchema: watcherResponse })
  async updateSettings(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Body({ schema: updateWatcherSettingsBody }) body: UpdateWatcherSettingsBody,
    @Headers("idempotency-key") key: string | undefined,
    @Req() request: unknown,
  ): Promise<WatcherView> {
    this.requireIdempotencyKey(key);
    return this.settings.updateSettings(
      await this.contexts.fromRequest(request),
      projectId,
      watcherId,
      body,
    );
  }
  @Requires("watcher.manage")
  @Patch(":watcherId/subscriptions/:signature")
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ standardSchema: watcherWithSubscriptionsResponse })
  async setSubscription(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Param("signature") signature: string,
    @Body({ schema: setSubscriptionBody }) body: SetSubscriptionBody,
    @Headers("idempotency-key") key: string | undefined,
    @Req() request: unknown,
  ): Promise<WatcherWithSubscriptions> {
    this.requireIdempotencyKey(key);
    return this.settings.setSubscription(
      await this.contexts.fromRequest(request),
      projectId,
      watcherId,
      decodeURIComponent(signature),
      body,
    );
  }
  @Requires("watcher.manage")
  @Post(":watcherId/subscriptions")
  @ApiHeader({
    name: "Idempotency-Key",
    required: true,
    schema: { type: "string", format: "uuid" },
  })
  @ApiOkResponse({ standardSchema: watcherWithSubscriptionsResponse })
  async addSubscription(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Body({ schema: addSubscriptionBody }) body: AddSubscriptionBody,
    @Headers("idempotency-key") key: string | undefined,
    @Req() request: unknown,
  ): Promise<WatcherWithSubscriptions> {
    this.requireIdempotencyKey(key);
    return this.settings.addSubscription(
      await this.contexts.fromRequest(request),
      projectId,
      watcherId,
      body,
    );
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
  /** FR-M3-003 Add Contract: already watching (or re-added after Remove) returns/resumes it. */
  @Requires("watcher.manage")
  @Post()
  @ApiResponse({ status: 201, standardSchema: watcherDetailResponse })
  async add(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Body({ schema: addWatcherBody }) body: z.infer<typeof addWatcherBody>,
    @Req() request: unknown,
  ): Promise<WatcherDetail> {
    return this.registration.addContract(
      await this.contexts.fromRequest(request),
      projectId,
      body.registryEntryId as RegistryEntryId,
    );
  }
  /** LATER-M3-020: stop and hide the watcher; events and alerts are kept, never deleted. */
  @Requires("watcher.manage")
  @Delete(":watcherId")
  @HttpCode(204)
  async remove(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("watcherId", new ParseUUIDPipe({ version: "7" })) watcherId: WatcherId,
    @Req() request: unknown,
  ): Promise<void> {
    await this.registration.removeContract(
      await this.contexts.fromRequest(request),
      projectId,
      watcherId,
    );
  }
}
