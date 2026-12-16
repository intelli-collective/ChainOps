// GET /api/v1/projects/:projectId/registry and GET /api/v1/projects/:projectId/registry/:entryId
// (M2.4.F01/F02, #244). Read-only, so archived projects still answer (ADR-024).
import { Controller, Get, Inject, Param, ParseUUIDPipe, Query, Req } from "@nestjs/common";
import {
  type CallContext,
  m5,
  type Page,
  type ProjectId,
  type RegistryEntryId,
} from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  decodeRegistryCursor,
  type RegistryEntryDetail,
  type RegistryListItem,
  RegistryQueryService,
} from "../application/registry-query.service.js";
import { type RegistryCursor } from "../infra/registry.repository.js";
import { type ListRegistryQuery, listRegistryQuery } from "./registry.schema.js";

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
    @Query({ schema: listRegistryQuery }) query: ListRegistryQuery,
    @Req() request: unknown,
  ): Promise<Page<RegistryListItem>> {
    const ctx = await this.projectContext(request, projectId);
    let cursor: RegistryCursor | undefined;
    if (query.cursor !== undefined) {
      const decoded = decodeRegistryCursor(query.cursor);
      if (!decoded) {
        throw new ValidationFailedError([
          { path: "cursor", code: "PLATFORM_VALIDATION_FAILED", message: "Invalid cursor." },
        ]);
      }
      cursor = decoded;
    }
    const result = await this.registry.listForProject(ctx, projectId, {
      limit: query.limit,
      cursor,
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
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
