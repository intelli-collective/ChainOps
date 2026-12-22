// POST /api/v1/auth/forgot-password and POST /api/v1/auth/reset-password (M5.2.F03, ADR-019 rule 6,
// #166). Both are public POSTs: the CSRF guard applies and the per-IP throttle runs (rule 5.5).
import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { toProblem } from "../../../platform/errors/result.js";
import { Public } from "../../../platform/http/public.decorator.js";
import { PasswordResetService } from "../application/password-reset.service.js";
import { AuthThrottlerGuard, RESET_LIMIT } from "./auth-throttler.guard.js";
import {
  type ForgotPasswordBody,
  forgotPasswordBody,
  type ResetPasswordBody,
  resetPasswordBody,
} from "./password-reset.schema.js";

@Controller("auth")
export class PasswordResetController {
  constructor(private readonly reset: PasswordResetService) {}

  /** 204 whether or not the e-mail has an account (rule 6.3). */
  @Public("a person who forgot the password has no session")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(RESET_LIMIT)
  @Post("forgot-password")
  @HttpCode(204)
  async forgot(@Body({ schema: forgotPasswordBody }) body: ForgotPasswordBody): Promise<void> {
    await this.reset.request(body.email);
  }

  /** 204 once; the same link again is 400 `M5_RESET_TOKEN_INVALID`. */
  @Public("the link's token is the proof; it may be opened without a session")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(RESET_LIMIT)
  @Post("reset-password")
  @HttpCode(204)
  async confirm(@Body({ schema: resetPasswordBody }) body: ResetPasswordBody): Promise<void> {
    const result = await this.reset.confirm(body.token, body.password);
    if (!result.ok) throw toProblem(result.error);
  }
}
