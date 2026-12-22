import { type m3, m5 } from "@chainops/contracts";
import { NestFactory } from "@nestjs/core";
import { describe, expect, inject, it } from "vitest";
import { AppModule } from "./app.module.js";
import { InstallationService } from "./modules/m1-pipeline/application/installation.service.js";
import { RegistryQueryService } from "./modules/m2-deployment/application/registry-query.service.js";
import { RequestDeploymentService } from "./modules/m2-deployment/application/request-deployment.service.js";
import {
  GithubInstallController,
  INSTALL_SESSION_RESOLVER,
  type InstallSessionResolver,
} from "./modules/m1-pipeline/http/github-install.controller.js";
import { WatchersQueryService } from "./modules/m3-monitoring/application/watchers-query.service.js";
import { AuditFacade } from "./modules/m5-platform/public/audit.facade.js";
import { PermissionFacade } from "./modules/m5-platform/public/permission.facade.js";

describe("AppModule cross-module wiring (T-M1-004)", () => {
  it("[AC-T-M1-004] wires real M5 permission and audit services into the install routes in AppModule", async () => {
    process.env.DATABASE_URL = inject("databaseUrl");
    process.env.CHAINOPS_PUBLIC_URL = "http://localhost:3000";

    const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
    try {
      const controller = app.get(GithubInstallController);
      const service = app.get(InstallationService);
      const sessionResolver = app.get<InstallSessionResolver>(INSTALL_SESSION_RESOLVER);
      const permissions = app.get<m5.PermissionService>(m5.PERMISSION_SERVICE);
      const audit = app.get<m5.AuditService>(m5.AUDIT_SERVICE);

      expect(controller).toBeInstanceOf(GithubInstallController);
      expect(service).toBeInstanceOf(InstallationService);
      expect(typeof sessionResolver).toBe("function");
      expect(permissions).toBeInstanceOf(PermissionFacade);
      expect(audit).toBeInstanceOf(AuditFacade);

      const wired = service as unknown as { permissions: unknown; audit: unknown };
      expect(wired.permissions).toBe(permissions);
      expect(wired.audit).toBe(audit);

      const requestDeployment = app.get(RequestDeploymentService);
      expect(requestDeployment).toBeInstanceOf(RequestDeploymentService);

      // #532: the registry must read M3's real watcher status, not a placeholder.
      const registry = app.get<RegistryQueryService, unknown>(RegistryQueryService) as {
        watchers: m3.WatcherReadService;
      };
      expect(registry.watchers).toBeInstanceOf(WatchersQueryService);
    } finally {
      await app.close();
    }
  });
});
