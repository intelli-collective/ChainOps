// The one global CSRF guard (ADR-019 rule 3, IMP-S-031; OWASP Fetch Metadata + Origin
// fallback). Runs before authentication, so @Public routes such as sign-in are covered too.
import { Injectable, type CanActivate, type ExecutionContext } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import type { IncomingMessage } from "node:http";
import { PlatformError } from "../../../platform/errors/platform.error.js";
import { CSRF_EXEMPT_ROUTE } from "../../../platform/http/csrf-exempt.decorator.js";

/** 403 `PLATFORM_CSRF_REJECTED` (Error-Codes.md). */
export class CsrfRejectedError extends PlatformError {
  constructor() {
    super("PLATFORM_CSRF_REJECTED", "Cross-site request refused");
  }
}

/** Methods that never change state (rule 3.2). */
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Rule 3.1: allow `Sec-Fetch-Site: same-origin`; with no Sec-Fetch-Site, allow only an
 * `Origin` equal to CHAINOPS_PUBLIC_URL's origin; refuse everything else, including both
 * headers missing and `Origin: null`.
 */
export function isSameOriginRequest(
  secFetchSite: string | undefined,
  origin: string | undefined,
  publicOrigin: string,
): boolean {
  if (secFetchSite !== undefined) return secFetchSite === "same-origin";
  return origin !== undefined && origin !== "null" && origin === publicOrigin;
}

@Injectable()
export class CsrfGuard implements CanActivate {
  private readonly publicOrigin: string;

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService,
  ) {
    this.publicOrigin = new URL(config.getOrThrow<string>("CHAINOPS_PUBLIC_URL")).origin;
  }

  canActivate(context: ExecutionContext): boolean {
    if (context.getType() !== "http") return true;
    const request = context.switchToHttp().getRequest<IncomingMessage>();
    if (SAFE_METHODS.has(request.method ?? "")) return true;
    const exempt = this.reflector.getAllAndOverride<string | undefined>(CSRF_EXEMPT_ROUTE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (exempt !== undefined) return true;
    const secFetchSite: string | string[] | undefined = request.headers["sec-fetch-site"];
    const site = typeof secFetchSite === "string" ? secFetchSite : secFetchSite?.[0];
    if (isSameOriginRequest(site, request.headers.origin, this.publicOrigin)) return true;
    throw new CsrfRejectedError();
  }
}
