// GET /api/v1/orgs/:orgId/github/repositories (M1.1.F02, Permission-Catalogue: org.view).
// ASSUMPTION: uses :orgId (UUIDv7, matching #126) instead of {slug} because M5 has no public
// org-slug lookup facade (R3). If M5 adds a slug lookup facade, add a slug-resolving route here.
import { Controller, Get, Inject, Param, ParseUUIDPipe, Req } from "@nestjs/common";
import type { OrganizationId } from "@chainops/contracts";
import type { IncomingMessage } from "node:http";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import { type ListedRepository, RepositoriesService } from "../application/repositories.service.js";
import {
  INSTALL_SESSION_RESOLVER,
  type InstallSessionResolver,
} from "./github-install.controller.js";

export interface RepositoriesListResponse {
  readonly repositories: ReadonlyArray<ListedRepository>;
}

@Controller("orgs/:orgId/github/repositories")
export class GithubRepositoriesController {
  constructor(
    private readonly repositories: RepositoriesService,
    private readonly contexts: CallContextFactory,
    @Inject(INSTALL_SESSION_RESOLVER)
    private readonly resolveSession: InstallSessionResolver,
  ) {}

  @Requires("org.view")
  @Get()
  async list(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Req() request: IncomingMessage,
  ): Promise<RepositoriesListResponse> {
    const session = this.resolveSession(request);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
    });
    const result = await this.repositories.listForOrganization(ctx, orgId);
    if (!result.ok) throw toProblem(result.error);
    return { repositories: result.value };
  }
}
