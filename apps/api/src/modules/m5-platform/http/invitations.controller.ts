// POST/GET /api/v1/orgs/{slug}/invitations, POST .../{id}/resend, DELETE .../{id} (M5.5.F02,
// ADR-027 rule 2, #167). The organization and the caller come from the session and the route
// (BE-20): `:slug` is declared with @Param so OpenAPI documents it, and read from the request by
// the call-context factory, never from here. `org.manage` is checked by the service (`@Requires`
// is the route marker, ADR-020 rule 1.4): Owner and Admin pass; a PM, Member or Developer gets
// 403 M5_FORBIDDEN.
// The copyable link is in the create and resend answers only, never in the list (ADR-027 r2.3).
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { type InvitationId, m5 } from "@chainops/contracts";
import { ValidationFailedError } from "../../../platform/errors/platform.error.js";
import { fail, toProblem } from "../../../platform/errors/result.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type InvitationItem,
  InvitationsService,
  type IssuedInvitation,
} from "../application/invitations.service.js";
import { type CreateInvitationBody, createInvitationBody } from "./invitations.schema.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller("orgs/:slug/invitations")
export class InvitationsController {
  constructor(
    private readonly invitations: InvitationsService,
    @Inject(m5.CALL_CONTEXT_FACTORY) private readonly contexts: m5.CallContextFactory,
  ) {}

  @Requires("org.manage")
  @Get()
  async list(
    @Param("slug") _slug: string,
    @Req() request: unknown,
  ): Promise<{ readonly items: ReadonlyArray<InvitationItem> }> {
    // An unknown slug, a deleted organization and a non-member are the same 404 (API-06).
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.invitations.list(ctx);
    if (!result.ok) throw toProblem(result.error);
    return { items: result.value };
  }

  @Requires("org.manage")
  @Post()
  @HttpCode(201)
  async create(
    @Param("slug") _slug: string,
    @Body({ schema: createInvitationBody }) body: CreateInvitationBody,
    @Req() request: unknown,
  ): Promise<IssuedInvitation> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.invitations.create(ctx, body);
    if (!result.ok) {
      // Every refusal here is about the e-mail: show it on that field (API-11).
      throw new ValidationFailedError([
        { path: "email", code: result.error.code, message: result.error.message },
      ]);
    }
    return result.value;
  }

  @Requires("org.manage")
  @Post(":invitationId/resend")
  @HttpCode(200)
  async resend(
    @Param("slug") _slug: string,
    @Param("invitationId") invitationId: string,
    @Req() request: unknown,
  ): Promise<IssuedInvitation> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.invitations.resend(ctx, idOf(invitationId));
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("org.manage")
  @Delete(":invitationId")
  @HttpCode(204)
  async revoke(
    @Param("slug") _slug: string,
    @Param("invitationId") invitationId: string,
    @Req() request: unknown,
  ): Promise<void> {
    const ctx = await this.contexts.fromRequest(request);
    const result = await this.invitations.revoke(ctx, idOf(invitationId));
    if (!result.ok) throw toProblem(result.error);
  }
}

/** A malformed ID is the same 404 as an unknown one (API-06); it never reaches the database. */
function idOf(value: string): InvitationId {
  if (!UUID.test(value)) {
    const failure = fail("notFound", "M5_INVITATION_NOT_FOUND", "Invitation not found.");
    if (!failure.ok) throw toProblem(failure.error);
  }
  return value.toLowerCase() as InvitationId;
}
