// TEMP-STAND-IN bindings (#114) must fail closed (R1) and resolve for every M5 token.
import { NestFactory } from "@nestjs/core";
import { m1, m5 } from "@chainops/contracts";
import { Global, type INestApplicationContext, Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CallContextFactory } from "../../../platform/context/call-context.factory.js";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { PlatformAccessModule } from "../platform-access.module.js";
import { MembershipCommandsFacade } from "../public/membership-commands.facade.js";

/**
 * Hosts PlatformAccessModule with the globals it needs. The real permission service (#131) is
 * built but never called here: its database and config are inert stand-ins (unit test, no I/O).
 */
@Global()
@Module({
  providers: [
    { provide: DatabaseService, useValue: {} },
    { provide: CallContextFactory, useValue: {} },
    { provide: m1.QUEUE_SERVICE, useValue: {} },
    { provide: ConfigService, useValue: new ConfigService({ CHAINOPS_EMAIL_VERIFICATION: "off" }) },
  ],
  exports: [DatabaseService, ConfigService, CallContextFactory, m1.QUEUE_SERVICE],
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
    ]) {
      expect(app.get(token)).toBeDefined();
    }
  });

  it("fails closed from the membership command that is still temporary", async () => {
    const membership = new MembershipCommandsFacade(
      {} as ConstructorParameters<typeof MembershipCommandsFacade>[0],
      {} as ConstructorParameters<typeof MembershipCommandsFacade>[1],
    );
    await expect(
      membership.setRunApprovers(
        {} as Parameters<typeof membership.setRunApprovers>[0],
        {} as Parameters<typeof membership.setRunApprovers>[1],
      ),
    ).rejects.toThrow(/TEMP-STAND-IN/);
  });
});
