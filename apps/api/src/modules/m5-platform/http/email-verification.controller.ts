// POST /api/v1/auth/verify-email and POST /api/v1/auth/resend-verification (M5.2.F01, ADR-019
// rules 5.5 and 9.3, #165). Both are POSTs, so opening the link changes nothing until the page
// posts the token (rule 3.2), and the CSRF guard applies.
import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { toProblem } from "../../../platform/errors/result.js";
import { Public } from "../../../platform/http/public.decorator.js";
import {
  EmailVerificationService,
  type ResendOutcome,
} from "../application/email-verification.service.js";
import type { AuthenticatedSession } from "../application/session.service.js";
import { AuthThrottlerGuard, VERIFICATION_LIMIT } from "./auth-throttler.guard.js";
import { type VerifyEmailBody, verifyEmailBody } from "./email-verification.schema.js";
import { CurrentSession } from "./session.guard.js";

@Controller("auth")
export class EmailVerificationController {
  constructor(private readonly verification: EmailVerificationService) {}

  /** 204 once; the same link again is 400 `M5_VERIFICATION_TOKEN_INVALID`. */
  @Public("the link's token is the proof; it may be opened without a session")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(VERIFICATION_LIMIT)
  @Post("verify-email")
  @HttpCode(204)
  async verify(@Body({ schema: verifyEmailBody }) body: VerifyEmailBody): Promise<void> {
    const result = await this.verification.verify(body.token);
    if (!result.ok) throw toProblem(result.error);
  }

  /**
   * Sends a new link to the signed-in account's own address.
   * ASSUMPTION: no `@Requires('account.self')`, as for `GET /auth/me`: that action needs a
   * verified e-mail (K2), and this route exists for the people who do not have one.
   */
  @UseGuards(AuthThrottlerGuard)
  @Throttle(VERIFICATION_LIMIT)
  @Post("resend-verification")
  @HttpCode(200)
  resend(@CurrentSession() session: AuthenticatedSession): Promise<ResendOutcome> {
    return this.verification.resend(session.userId);
  }
}
