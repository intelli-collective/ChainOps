// Test support for the real M5 members directory and call context factory (#134, TST-11): the
// services wired to a transaction that is always rolled back (see permission-real.ts).
import { ConfigService } from "@nestjs/config";
import { Reflector } from "@nestjs/core";
import type { ExecutionContext } from "@nestjs/common";
import type { CallContext, CorrelationId, m5, UserId } from "@chainops/contracts";
import { CallContextService } from "../../../src/modules/m5-platform/application/call-context.service.js";
import { MembersDirectoryService } from "../../../src/modules/m5-platform/application/members-directory.service.js";
import type { SessionService } from "../../../src/modules/m5-platform/application/session.service.js";
import { SessionGuard } from "../../../src/modules/m5-platform/http/session.guard.js";
import { MembersRepository } from "../../../src/modules/m5-platform/infra/members.repository.js";
import { OrganizationsRepository } from "../../../src/modules/m5-platform/infra/organizations.repository.js";
import { ProjectsRepository } from "../../../src/modules/m5-platform/infra/projects.repository.js";
import { CallContextFactoryFacade } from "../../../src/modules/m5-platform/public/call-context-factory.facade.js";
import { MembersDirectoryFacade } from "../../../src/modules/m5-platform/public/members-directory.facade.js";
import type { CallContextFactory as CorrelatedContextFactory } from "../../../src/platform/context/call-context.factory.js";
import type { DatabaseService, Tx } from "../../../src/platform/db/database.service.js";

/** The correlation ID the fake request context hands out. */
export const REAL_CORRELATION_ID = "019ae000-0000-7000-8000-000000000c11" as CorrelationId;

function databaseOver(tx: Tx | undefined): DatabaseService {
  if (!tx) throw new Error("real M5 services: no transaction open");
  return { db: tx } as unknown as DatabaseService;
}

/** The real C-003 members directory reading through `tx` (a savepoint per read). */
export function realMembersDirectory(tx: Tx | undefined): m5.MembersDirectory {
  return new MembersDirectoryFacade(
    new MembersDirectoryService(databaseOver(tx), new MembersRepository()),
  );
}

/**
 * The real C-003 call context factory reading through `tx`. The correlation ID is fixed: there
 * is no nestjs-cls request here.
 */
export function realCallContextFactory(tx: Tx | undefined): m5.CallContextFactory {
  const correlated = {
    create: (parts: Omit<CallContext, "correlationId">): CallContext => ({
      ...parts,
      correlationId: REAL_CORRELATION_ID,
    }),
  } as unknown as CorrelatedContextFactory;
  return new CallContextFactoryFacade(
    new CallContextService(
      databaseOver(tx),
      new OrganizationsRepository(),
      new ProjectsRepository(),
      correlated,
    ),
  );
}

/**
 * A request as it looks after the real SessionGuard accepted it: the guard itself leaves the
 * session on it (the key is private), so a test cannot forge a different shape. `params` are
 * the route's path parameters.
 */
export async function authenticatedRequest(
  userId: UserId,
  params: Record<string, string> = {},
): Promise<object> {
  const request = { headers: {}, params };
  const sessions = {
    lookup: () => Promise.resolve({ sessionId: "<SESSION_ID_PLACEHOLDER>", userId }),
  } as unknown as SessionService;
  const config = new ConfigService({
    CHAINOPS_COOKIE_SECURE: "false",
    CHAINOPS_PUBLIC_URL: "http://localhost:3000",
  });
  const guard = new SessionGuard(new Reflector(), sessions, config);
  const context = {
    getType: () => "http",
    getHandler: () => () => undefined,
    getClass: () => class Probe {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  await guard.canActivate(context);
  return request;
}
