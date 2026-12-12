// GitHub App install start & callback routes (ADR-018 §1, Permission-Catalogue: org.github.manage).
import { Body, Controller, Inject, Param, ParseUUIDPipe, Post, Req } from "@nestjs/common";
import type { OrganizationId, UserId } from "@chainops/contracts";
import type { IncomingMessage } from "node:http";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type InstallCallbackResult,
  type InstallStartResult,
  InstallationService,
} from "../application/installation.service.js";
import { type InstallCallbackBody, installCallbackBody } from "./github-install.schema.js";

export interface InstallSessionContext {
  readonly userId: UserId;
  readonly sessionId: string;
}

export type InstallSessionResolver = (request: IncomingMessage) => InstallSessionContext;

// ASSUMPTION: provided by the composition-root CrossModuleWiringModule until T-M5-011 (#134)
// lands CallContextFactory.fromRequest and a public session accessor.
export const INSTALL_SESSION_RESOLVER: unique symbol = Symbol.for(
  "chainops.m1.INSTALL_SESSION_RESOLVER",
);

@Controller("orgs/:orgId/github/install")
export class GithubInstallController {
  constructor(
    private readonly installations: InstallationService,
    private readonly contexts: CallContextFactory,
    @Inject(INSTALL_SESSION_RESOLVER)
    private readonly resolveSession: InstallSessionResolver,
  ) {}

  @Requires("org.github.manage")
  @Post("start")
  async start(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Req() request: IncomingMessage,
  ): Promise<InstallStartResult> {
    const session = this.resolveSession(request);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
    });
    const result = await this.installations.startInstall(ctx, session.sessionId, orgId);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("org.github.manage")
  @Post("callback")
  async callback(
    @Param("orgId", new ParseUUIDPipe({ version: "7" })) orgId: OrganizationId,
    @Body({ schema: installCallbackBody }) body: InstallCallbackBody,
    @Req() request: IncomingMessage,
  ): Promise<InstallCallbackResult> {
    const session = this.resolveSession(request);
    const ctx = this.contexts.create({
      actor: { kind: "user", userId: session.userId },
      organizationId: orgId,
    });
    const result = await this.installations.handleCallback(ctx, session.sessionId, orgId, {
      code: body.code,
      ...(body.installationId === undefined
        ? {}
        : { githubInstallationId: BigInt(body.installationId) }),
      state: body.state,
    });
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }
}
