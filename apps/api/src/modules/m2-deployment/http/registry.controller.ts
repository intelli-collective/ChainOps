// GET /api/v1/projects/:projectId/registry and GET /api/v1/projects/:projectId/registry/:entryId
// (M2.4.F01/F02, #244). Read-only, so archived projects still answer (ADR-024).
import { Controller, Get, Inject, Param, ParseUUIDPipe, Req } from "@nestjs/common";
import { type CallContext, m5, type ProjectId, type RegistryEntryId } from "@chainops/contracts";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type RegistryEntryDetail,
  type RegistryListItem,
  RegistryQueryService,
} from "../application/registry-query.service.js";

const notFoundProblem = () =>
  toProblem({
    category: "notFound",
    code: "PLATFORM_NOT_FOUND",
    message: "Registry entry not found.",
  });

@Controller("projects/:projectId/registry")
export class RegistryController {
  constructor(
    private readonly registry: RegistryQueryService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Req() request: unknown,
  ): Promise<{ readonly items: ReadonlyArray<RegistryListItem> }> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.registry.listForProject(ctx, projectId);
    if (!result.ok) throw toProblem(result.error);
    return { items: result.value };
  }

  @Requires("project.view")
  @Get(":entryId")
  async getOne(
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("entryId", new ParseUUIDPipe({ version: "7" })) entryId: RegistryEntryId,
    @Req() request: unknown,
  ): Promise<RegistryEntryDetail> {
    const ctx = await this.projectContext(request, projectId);
    const result = await this.registry.getById(ctx, projectId, entryId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  private async projectContext(request: unknown, projectId: ProjectId): Promise<CallContext> {
    const ctx = await this.contexts.fromRequest(request);
    if (ctx.projectId !== projectId) throw notFoundProblem();
    return ctx;
  }
}
