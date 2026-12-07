// Conditional GET for polled endpoints (ADR-003 rule 9, ADR-007, T-P-025): a route marked
// @Polled() sends a weak ETag computed from its JSON body. Express compares it with the request's
// If-None-Match and answers 304 without a body when it matches (RFC 9110 weak comparison).
//
// Opt-in: Express's own ETag on every response is turned off, so only @Polled() routes send one.
import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
  type OnApplicationBootstrap,
  SetMetadata,
} from "@nestjs/common";
import { HttpAdapterHost, Reflector } from "@nestjs/core";
import { createHash } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { map, type Observable } from "rxjs";

export const POLLED_ROUTE = "chainops.polled-route";

/** Marks a GET route the web app polls (ADR-003 rule 9): it answers 304 when nothing changed. */
export const Polled = () => SetMetadata(POLLED_ROUTE, true);

/**
 * ASSUMPTION: `private, no-cache` - the browser keeps the body and asks again every time; a shared
 * cache never stores it, because the body depends on the signed-in user.
 */
export const POLLED_CACHE_CONTROL = "private, no-cache";

/** Weak ETag of the JSON the route sends (Nest serialises the body with JSON.stringify). */
export function weakEtag(body: unknown): string {
  const hash = createHash("sha256").update(JSON.stringify(body)).digest("base64url");
  return `W/"${hash}"`;
}

@Injectable()
export class EtagInterceptor implements NestInterceptor, OnApplicationBootstrap {
  constructor(
    private readonly reflector: Reflector,
    private readonly adapterHost: HttpAdapterHost,
  ) {}

  onApplicationBootstrap(): void {
    const httpAdapter = this.adapterHost.httpAdapter as HttpAdapterHost["httpAdapter"] | undefined;
    const express = httpAdapter?.getInstance<{ set?: (name: string, value: unknown) => void }>();
    express?.set?.("etag", false);
  }

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== "http") return next.handle();
    const polled = this.reflector.get<true | undefined>(POLLED_ROUTE, context.getHandler());
    const http = context.switchToHttp();
    const method = http.getRequest<IncomingMessage>().method;
    if (!polled || (method !== "GET" && method !== "HEAD")) return next.handle();

    const request = http.getRequest<IncomingMessage>();
    const response = http.getResponse<ServerResponse>();
    return next.handle().pipe(
      map((body: unknown) => {
        // Nothing to tag: Nest sends an empty response.
        if (body === undefined || body === null) return body;
        const etag = weakEtag(body);
        response.setHeader("ETag", etag);
        response.setHeader("Cache-Control", POLLED_CACHE_CONTROL);
        if (matchesIfNoneMatch(request.headers["if-none-match"], etag)) {
          // Express's res.send answers 304 (and drops the body) when req.fresh is true. Its own
          // check also reads the request's Cache-Control, and fetch() adds `no-cache` whenever
          // the caller sets If-None-Match itself; an origin server ignores that (RFC 9110 13.1.2).
          Object.defineProperty(request, "fresh", { value: true, configurable: true });
        }
        return body;
      }),
    );
  }
}

/** RFC 9110 13.1.2: weak comparison against each listed tag; `*` matches any current body. */
export function matchesIfNoneMatch(header: string | undefined, etag: string): boolean {
  if (header === undefined) return false;
  const opaque = (tag: string) => tag.trim().replace(/^W\//, "");
  const wanted = opaque(etag);
  return header.split(",").some((tag) => tag.trim() === "*" || opaque(tag) === wanted);
}
