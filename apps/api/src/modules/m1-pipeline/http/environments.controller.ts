// GET + POST /api/v1/orgs/:orgId/projects/:projectId/environments (M1.6.F01, Permission-Catalogue: environment.edit).
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
} from "@nestjs/common";
import type { EnvironmentId, OrganizationId, ProjectId } from "@chainops/contracts";
import type { IncomingMessage } from "node:http";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type BalanceView,
  EnvironmentBalanceService,
} from "../application/environment-balance.service.js";
import {
  type ConnectionTestResult,
  EnvironmentConnectionService,
} from "../application/environment-connection.service.js";
import {
  EnvironmentsService,
  type SafeEnvironmentView,
} from "../application/environments.service.js";
import {
  type CreateEnvironmentBody,
  createEnvironmentBody,
  type UpdateEnvironmentBody,
  updateEnvironmentBody,
} from "./environments.schema.js";
import {
  INSTALL_SESSION_RESOLVER,
  type InstallSessionResolver,
} from "./github-install.controller.js";

@Controller("orgs/:orgId/projects/:projectId/environments")
// environmentId is not pinned to v7: createEnvironment makes the id with randomUUID() so the RPC URL AAD is known before insert.
export class EnvironmentsController {
  constructor(
    private readonly environments: EnvironmentsService,
    private readonly connections: EnvironmentConnectionService,
    private readonly balances: EnvironmentBalanceService,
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

  @Requires("environment.edit")
  @Patch(":environmentId")
  async update(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("environmentId", new ParseUUIDPipe()) environmentId: EnvironmentId,
    @Body({ schema: updateEnvironmentBody }) body: UpdateEnvironmentBody,
    @Req() request: IncomingMessage,
  ): Promise<SafeEnvironmentView> {
    const ctx = this.contextFor(request, orgId, projectId);
    const result = await this.environments.updateEnvironment(
      ctx,
      orgId,
      projectId,
      environmentId,
      body,
    );
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  // POST because it calls the network and records the outcome; the result lists each check.
  @Requires("environment.edit")
  @Post(":environmentId/test-connection")
  @HttpCode(200)
  async testConnection(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("environmentId", new ParseUUIDPipe()) environmentId: EnvironmentId,
    @Req() request: IncomingMessage,
  ): Promise<ConnectionTestResult> {
    const ctx = this.contextFor(request, orgId, projectId);
    const result = await this.connections.testConnection(ctx, orgId, projectId, environmentId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  // LATER-M1-014: read on page view and on demand, no timer. Low-balance flag is set inside getBalance.
  @Requires("project.view")
  @Get(":environmentId/balance")
  async balance(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Param("projectId", new ParseUUIDPipe({ version: "7" })) projectId: ProjectId,
    @Param("environmentId", new ParseUUIDPipe()) environmentId: EnvironmentId,
    @Req() request: IncomingMessage,
  ): Promise<BalanceView> {
    const ctx = this.contextFor(request, orgId, projectId);
    const result = await this.balances.readBalance(ctx, orgId, projectId, environmentId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  private contextFor(request: IncomingMessage, orgId: OrganizationId, projectId: ProjectId) {
    const session = this.resolveSession(request);
    return this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
      projectId,
    });
  }
}
