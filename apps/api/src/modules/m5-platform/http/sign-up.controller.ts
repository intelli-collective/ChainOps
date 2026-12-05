// POST /api/v1/auth/sign-up (M5.2.F01, ADR-019 rules 4 and 8). Public: no session exists yet.
// The CSRF guard still applies (ADR-019 rule 3.1); per-IP throttling per rule 5.5.
import { Body, Controller, HttpCode, Post, UseGuards } from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { toProblem } from "../../../platform/errors/result.js";
import { Public } from "../../../platform/http/public.decorator.js";
import { SignUpService } from "../application/sign-up.service.js";
import type { CreatedUser } from "../infra/users.repository.js";
import { AuthThrottlerGuard, SIGN_UP_LIMIT } from "./auth-throttler.guard.js";
import { type SignUpBody, signUpBody } from "./sign-up.schema.js";

@Controller("auth")
export class SignUpController {
  constructor(private readonly signUps: SignUpService) {}

  /** 201 with the account identity only: never the password or its hash (FR-M5-002). */
  @Public("sign-up creates the account; the caller has no session yet")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(SIGN_UP_LIMIT)
  @Post("sign-up")
  @HttpCode(201)
  async signUp(@Body({ schema: signUpBody }) body: SignUpBody): Promise<CreatedUser> {
    const result = await this.signUps.signUp(body);
    if (!result.ok) throw toProblem(result.error);
    return { id: result.value.id, fullName: result.value.fullName, email: result.value.email };
  }
}
