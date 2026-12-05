// TEMP-STAND-IN bindings (#114) must fail closed (R1) and resolve for every M5 token.
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  m5,
  type OrganizationId,
  type Tx,
} from "@chainops/contracts";
import { Global, type INestApplicationContext, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformAccessModule } from "../platform-access.module.js";

const orgId = "019ae000-0000-7000-8000-000000000201" as OrganizationId;
const ctx: CallContext = {
  actor: { kind: "system", component: "platform.maintenance" },
  organizationId: orgId,
  correlationId: "019ae000-0000-7000-8000-000000000c09" as CorrelationId,
};

/**
 * Hosts PlatformAccessModule with the globals it needs. The real permission service (#131) is
 * built but never called here: its database and config are inert stand-ins (unit test, no I/O).
 */
@Global()
@Module({
  providers: [
    { provide: DatabaseService, useValue: {} },
    { provide: ConfigService, useValue: new ConfigService({ CHAINOPS_EMAIL_VERIFICATION: "off" }) },
  ],
  exports: [DatabaseService, ConfigService],
})
class InertPlatformModule {}

@Module({ imports: [InertPlatformModule, PlatformAccessModule] })
class StandInHostModule {}

describe("M5 TEMP-STAND-IN bindings", () => {
  let app: INestApplicationContext;
  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(StandInHostModule, { logger: false });
  });
  afterAll(async () => {
    await app.close();
  });

  it("resolves every M5 facade token from PlatformAccessModule", () => {
    for (const token of [
      m5.PERMISSION_SERVICE,
      m5.PROJECT_LIFECYCLE_SERVICE,
      m5.MEMBERS_DIRECTORY,
      m5.CALL_CONTEXT_FACTORY,
      m5.AUDIT_SERVICE,
      m5.NOTIFICATION_SERVICE,
      m5.PROJECT_LIFECYCLE_COMMANDS,
      m5.MEMBERSHIP_COMMANDS,
    ]) {
      expect(app.get(token)).toBeDefined();
    }
  });

  it("rejects notification publishes, so no change commits without them (C-005)", async () => {
    const notifications = app.get<m5.NotificationService>(m5.NOTIFICATION_SERVICE);
    await expect(notifications.publishInTx({} as Tx, ctx, {} as never)).rejects.toThrow(
      /TEMP-STAND-IN/,
    );
  });

  it("throws synchronously from the synchronous forSystem", () => {
    const factory = app.get<m5.CallContextFactory>(m5.CALL_CONTEXT_FACTORY);
    expect(() =>
      factory.forSystem("m3.watcher", { organizationId: orgId }, ctx.correlationId),
    ).toThrow(/TEMP-STAND-IN/);
  });
});
