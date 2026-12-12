// GET /api/v1/orgs/:orgId/github/installation (M1.1.F01, Permission-Catalogue: org.view).
import { Controller, Get, Inject, Param, ParseUUIDPipe, Req } from "@nestjs/common";
import type { OrganizationId } from "@chainops/contracts";
import type { IncomingMessage } from "node:http";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type InstallationStatusResult,
  InstallationStatusService,
} from "../application/installation-status.service.js";
import {
  INSTALL_SESSION_RESOLVER,
  type InstallSessionResolver,
} from "./github-install.controller.js";

@Controller("orgs/:orgId/github/installation")
export class GithubInstallationController {
  constructor(
    private readonly installations: InstallationStatusService,
    private readonly contexts: CallContextFactory,
    @Inject(INSTALL_SESSION_RESOLVER)
    private readonly resolveSession: InstallSessionResolver,
  ) {}

  @Requires("org.view")
  @Get()
  get(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Req() request: IncomingMessage,
  ): Promise<InstallationStatusResult> {
    const session = this.resolveSession(request);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
    });
    return this.installations.getForOrganization(ctx, orgId);
  }
}
