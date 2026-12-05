// Global authentication guard (ADR-019 rule 1.3, ADR-007 rule 8): every route needs a live
// server-side session unless it is marked @Public. Permission checks (@Requires, ADR-020) are a
// separate guard; this one only answers "who is calling".
import {
  createParamDecorator,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import type { IncomingMessage } from "node:http";
import { PlatformError } from "../../../platform/errors/platform.error.js";
import { PUBLIC_ROUTE } from "../../../platform/http/public.decorator.js";
import { type AuthenticatedSession, SessionService } from "../application/session.service.js";
import {
  type CookieSecureSetting,
  readSessionToken,
  type SessionCookieSettings,
  sessionCookieSettings,
} from "./session-cookie.js";

/** 401 `PLATFORM_NOT_AUTHENTICATED`: no session, or it expired (Error-Codes.md). */
export class NotAuthenticatedError extends PlatformError {
  constructor() {
    super("PLATFORM_NOT_AUTHENTICATED", "No valid session");
  }
}

/** Where the guard leaves the session on the request. A symbol: no client input can set it. */
const SESSION_KEY = Symbol("chainops.session");

type RequestWithSession = IncomingMessage & { [SESSION_KEY]?: AuthenticatedSession };

/** The session the guard verified for this request, or undefined on a @Public route. */
export function sessionOf(request: IncomingMessage): AuthenticatedSession | undefined {
  return (request as RequestWithSession)[SESSION_KEY];
}

/**
 * Handler parameter with the verified session (user id + session id, no roles). Use it to build
 * `ctx.actor` until CallContextFactory.fromRequest (T-M5-011) does it for every route.
 * Throws when used on a route without a session, which is a programming error.
 */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedSession => {
    const session = sessionOf(context.switchToHttp().getRequest<IncomingMessage>());
    if (!session) throw new NotAuthenticatedError();
    return session;
  },
);

@Injectable()
export class SessionGuard implements CanActivate {
  private readonly cookie: SessionCookieSettings;

  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    config: ConfigService,
  ) {
    this.cookie = sessionCookieSettings(
      config.getOrThrow<CookieSecureSetting>("CHAINOPS_COOKIE_SECURE"),
      config.getOrThrow<string>("CHAINOPS_PUBLIC_URL"),
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() !== "http") return true;
    const isPublic = this.reflector.getAllAndOverride<string | undefined>(PUBLIC_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic !== undefined) return true;
    const request = context.switchToHttp().getRequest<RequestWithSession>();
    const session = await this.sessions.lookup(
      readSessionToken(request.headers.cookie, this.cookie),
    );
    if (!session) throw new NotAuthenticatedError();
    request[SESSION_KEY] = session;
    return true;
  }
}
