// POST /api/v1/auth/sign-in, POST /api/v1/auth/sign-out, GET /api/v1/auth/me
// (M5.2.F02, ADR-019 rules 1.5, 2 and 5). The CSRF guard applies to both POSTs (rule 3.1).
import { Body, Controller, Get, HttpCode, Post, Req, Res, UseGuards } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Throttle } from "@nestjs/throttler";
import type { IncomingMessage, ServerResponse } from "node:http";
import { toProblem } from "../../../platform/errors/result.js";
import { Public } from "../../../platform/http/public.decorator.js";
import type { AuthenticatedSession } from "../application/session.service.js";
import { SignInService } from "../application/sign-in.service.js";
import type { CreatedUser } from "../infra/users.repository.js";
import { AuthThrottlerGuard, SIGN_IN_LIMIT } from "./auth-throttler.guard.js";
import {
  type CookieSecureSetting,
  readSessionToken,
  serializeClearedSessionCookie,
  serializeSessionCookie,
  type SessionCookieSettings,
  sessionCookieSettings,
} from "./session-cookie.js";
import { CurrentSession, NotAuthenticatedError } from "./session.guard.js";
import { type SignInBody, signInBody } from "./sign-in.schema.js";

/** `req.ip` comes from the Express adapter (ADR-019 rule 5.4). */
type ClientRequest = IncomingMessage & { readonly ip?: string };

/** GET /auth/me body. ASSUMPTION: no contract names this shape yet (IF-M5-003 "identity"). */
export interface MeResponse extends CreatedUser {
  /** ISO 8601 UTC, or null while the e-mail is unverified (ADR-019 rule 9.3). */
  readonly emailVerifiedAt: string | null;
}

/** ASSUMPTION: 200 characters keep the user-agent summary short (T-02 gives no limit). */
const USER_AGENT_MAX = 200;

@Controller("auth")
export class SignInController {
  private readonly cookie: SessionCookieSettings;

  constructor(
    private readonly signIns: SignInService,
    config: ConfigService,
  ) {
    this.cookie = sessionCookieSettings(
      config.getOrThrow<CookieSecureSetting>("CHAINOPS_COOKIE_SECURE"),
      config.getOrThrow<string>("CHAINOPS_PUBLIC_URL"),
    );
  }

  /**
   * 200 with the account identity and a fresh session cookie (rule 1.5: never a reused token).
   * Every refusal is 401 `M5_WRONG_CREDENTIALS` "Wrong email or password." (rule 5.3).
   */
  @Public("sign-in creates the session; the caller has none yet")
  @UseGuards(AuthThrottlerGuard)
  @Throttle(SIGN_IN_LIMIT)
  @Post("sign-in")
  @HttpCode(200)
  async signIn(
    @Body({ schema: signInBody }) body: SignInBody,
    @Req() request: ClientRequest,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<CreatedUser> {
    const userAgent = request.headers["user-agent"];
    const result = await this.signIns.signIn(body, {
      ...(userAgent ? { userAgentSummary: userAgent.slice(0, USER_AGENT_MAX) } : {}),
      ...(request.ip ? { ip: request.ip } : {}),
    });
    if (!result.ok) throw toProblem(result.error);
    const { user, session } = result.value;
    response.setHeader(
      "set-cookie",
      serializeSessionCookie(this.cookie, session.token, session.absoluteExpiresAt),
    );
    return user;
  }

  /**
   * 204 and a cleared cookie. Public (Permission-Catalogue: sign-out has no action code), so a
   * stale or missing cookie still gets a clean sign-out; a live session's row is deleted.
   */
  @Public("sign-out must also clear a cookie whose session has already expired")
  @Post("sign-out")
  @HttpCode(204)
  async signOut(
    @Req() request: ClientRequest,
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<void> {
    await this.signIns.signOut(readSessionToken(request.headers.cookie, this.cookie));
    response.setHeader("set-cookie", serializeClearedSessionCookie(this.cookie));
  }

  /**
   * The signed-in user's own identity. Needs only a live session (the global SessionGuard).
   * ASSUMPTION: no `@Requires('account.self')`: that decorator does not exist yet (T-M5-007
   * follow-up), and `account.self` needs a verified e-mail (K2), which would lock an unverified
   * user out of the one route that tells the web app who is signed in. Owner to confirm.
   */
  @Get("me")
  async me(@CurrentSession() session: AuthenticatedSession): Promise<MeResponse> {
    const profile = await this.signIns.me(session.userId);
    if (!profile) throw new NotAuthenticatedError();
    return {
      id: profile.id,
      fullName: profile.fullName,
      email: profile.email,
      emailVerifiedAt: profile.emailVerifiedAt?.toISOString() ?? null,
    };
  }
}
