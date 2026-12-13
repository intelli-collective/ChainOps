// GET + POST /api/v1/orgs/:orgId/projects/:projectId/environments (M1.6.F01, Permission-Catalogue: environment.edit).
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
import type { OrganizationId, ProjectId } from "@chainops/contracts";
import type { IncomingMessage } from "node:http";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  EnvironmentsService,
  type SafeEnvironmentView,
} from "../application/environments.service.js";
import { type CreateEnvironmentBody, createEnvironmentBody } from "./environments.schema.js";
import {
  INSTALL_SESSION_RESOLVER,
  type InstallSessionResolver,
} from "./github-install.controller.js";

@Controller("orgs/:orgId/projects/:projectId/environments")
export class EnvironmentsController {
  constructor(
    private readonly environments: EnvironmentsService,
    private readonly contexts: CallContextFactory,
    @Inject(INSTALL_SESSION_RESOLVER)
    private readonly resolveSession: InstallSessionResolver,
  ) {}

  @Requires("project.view")
  @Get()
  async list(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Req() request: IncomingMessage,
  ): Promise<{ readonly items: ReadonlyArray<SafeEnvironmentView> }> {
    const session = this.resolveSession(request);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
      projectId,
    });
    return { items: await this.environments.listEnvironments(ctx, orgId, projectId) };
  }

  @Requires("environment.edit")
  @Post()
  @HttpCode(201)
  async create(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Body({ schema: createEnvironmentBody }) body: CreateEnvironmentBody,
    @Req() request: IncomingMessage,
  ): Promise<SafeEnvironmentView> {
    const session = this.resolveSession(request);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
      projectId,
    });
    const result = await this.environments.createEnvironment(ctx, orgId, projectId, body);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }
}
