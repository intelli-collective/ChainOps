// What CallContextFactory.fromRequest reads from a request (ADR-002 rule 8, BE-20): the session
// the SessionGuard verified, and the organization and project named in the route path. Never the
// body, the query or a header, so a client cannot choose its own tenant or user.
import type { IncomingMessage } from "node:http";
import type { RequestScope } from "../application/call-context.service.js";
import { NotAuthenticatedError, sessionOf } from "./session.guard.js";

type RequestWithParams = IncomingMessage & { params?: Record<string, unknown> };

function paramOf(request: RequestWithParams, name: string): string | undefined {
  const value = request.params?.[name];
  return typeof value === "string" ? value : undefined;
}

/**
 * ASSUMPTION: organizations are addressed by `:slug` and projects by `:projectId`, as in
 * `orgs/:slug/projects/:projectId/...` (orgs.controller.ts). If another path shape is decided,
 * only these two names change.
 * @throws NotAuthenticatedError when the route has no verified session (a @Public route).
 */
export function requestScopeOf(request: unknown): RequestScope {
  const incoming = request as RequestWithParams;
  const session = sessionOf(incoming);
  if (!session) throw new NotAuthenticatedError();
  const organizationSlug = paramOf(incoming, "slug");
  const projectId = paramOf(incoming, "projectId");
  return {
    session,
    ...(organizationSlug === undefined ? {} : { organizationSlug }),
    ...(projectId === undefined ? {} : { projectId }),
  };
}
