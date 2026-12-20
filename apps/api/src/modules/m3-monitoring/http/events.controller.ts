import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import { ApiOkResponse } from "@nestjs/swagger";
import { m5, type ProjectId } from "@chainops/contracts";
import type { z } from "zod";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { Polled } from "../../../platform/http/etag.interceptor.js";
import { EventsQueryService } from "../application/events-query.service.js";
import { eventsQuery, eventsPage, eventDetail } from "./events.schema.js";
@Controller("projects/:projectId/events")
export class EventsController {
  constructor(
    private readonly events: EventsQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}
  @Get()
  @Requires("project.view")
  @Polled()
  @ApiOkResponse({ standardSchema: eventsPage })
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Query({ schema: eventsQuery }) query: z.infer<typeof eventsQuery>,
    @Req() request: unknown,
  ): Promise<z.infer<typeof eventsPage>> {
    return this.events.list(
      await this.contexts.fromRequest(request),
      projectId,
      query.limit,
      query.cursor,
    );
  }
  @Get(":eventId")
  @Requires("project.view")
  @Polled()
  @ApiOkResponse({ standardSchema: eventDetail })
  async get(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("eventId", new ParseUUIDPipe({ version: "7" })) eventId: string,
    @Req() request: unknown,
  ): Promise<z.infer<typeof eventDetail>> {
    return this.events.get(await this.contexts.fromRequest(request), projectId, eventId);
  }
}
