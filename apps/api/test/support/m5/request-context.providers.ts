// Real request scope resolution for HTTP suites. Only session lookup is replaced; the real
// SessionGuard attaches the verified identity, and C-003 reads the real tenancy tables.
import type { Provider } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { APP_GUARD, Reflector } from "@nestjs/core";
import { m5, type UserId } from "@chainops/contracts";
import { CallContextService } from "../../../src/modules/m5-platform/application/call-context.service.js";
import type { SessionService } from "../../../src/modules/m5-platform/application/session.service.js";
import { SessionGuard } from "../../../src/modules/m5-platform/http/session.guard.js";
import { OrganizationsRepository } from "../../../src/modules/m5-platform/infra/organizations.repository.js";
import { ProjectsRepository } from "../../../src/modules/m5-platform/infra/projects.repository.js";
import { CallContextFactoryFacade } from "../../../src/modules/m5-platform/public/call-context-factory.facade.js";
import { CallContextFactory } from "../../../src/platform/context/call-context.factory.js";
import { DatabaseService } from "../../../src/platform/db/database.service.js";

export function requestContextProviders(userId: () => UserId): Provider[] {
  return [
    {
      provide: m5.CALL_CONTEXT_FACTORY,
      inject: [DatabaseService, CallContextFactory],
      useFactory: (database: DatabaseService, correlated: CallContextFactory) =>
        new CallContextFactoryFacade(
          new CallContextService(
            database,
            new OrganizationsRepository(),
            new ProjectsRepository(),
            correlated,
          ),
        ),
    },
    {
      provide: APP_GUARD,
      useFactory: () =>
        new SessionGuard(
          new Reflector(),
          {
            lookup: () =>
              Promise.resolve({ sessionId: "<SESSION_ID_PLACEHOLDER>", userId: userId() }),
          } as unknown as SessionService,
          new ConfigService({
            CHAINOPS_COOKIE_SECURE: "false",
            CHAINOPS_PUBLIC_URL: "http://localhost:3000",
          }),
        ),
    },
  ];
}
