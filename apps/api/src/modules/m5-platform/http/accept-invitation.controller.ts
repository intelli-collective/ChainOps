// POST /api/v1/invitations/preview and /accept (M5.5.F02, ADR-019 rule 9.4, #187). Preview is
// public and shows the inviter and the organization only (Permission-Catalogue §1). Accept needs
// a session; `invitation.accept` is checked by the service. Both are throttled per IP (ADR-019
// rule 5.5) and behind the CSRF guard.
import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { toProblem } from "../../../platform/errors/result.js";
import { Public } from "../../../platform/http/public.decorator.js";
import { Requires } from "../../../platform/http/requires.decorator.js";
import {
  type AcceptedInvitation,
  AcceptInvitationService,
  type InvitationPreview,
} from "../application/accept-invitation.service.js";
import type { AuthenticatedSession } from "../application/session.service.js";
import { type InvitationTokenBody, invitationTokenBody } from "./accept-invitation.schema.js";
import { AuthThrottlerGuard, INVITATION_LIMIT } from "./auth-throttler.guard.js";
import { CurrentSession } from "./session.guard.js";

@Controller("invitations")
export class AcceptInvitationController {
  constructor(private readonly acceptances: AcceptInvitationService) {}

  @Public("invitation preview: the link token is the credential and the person may have no account")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(INVITATION_LIMIT)
  @Post("preview")
  @HttpCode(200)
  async preview(
    @Body({ schema: invitationTokenBody }) body: InvitationTokenBody,
  ): Promise<InvitationPreview> {
    const result = await this.acceptances.preview(body.token);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }

  @Requires("invitation.accept")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(INVITATION_LIMIT)
  @Post("accept")
  @HttpCode(200)
  async accept(
    @CurrentSession() session: AuthenticatedSession,
    @Body({ schema: invitationTokenBody }) body: InvitationTokenBody,
  ): Promise<AcceptedInvitation> {
    const result = await this.acceptances.accept(session.userId, body.token);
    if (!result.ok) throw toProblem(result.error);
    return result.value;
  }
}
