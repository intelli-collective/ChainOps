// TEMP-STAND-IN bindings (#109) must fail closed (R1) and resolve for every M1 token in the ticket.
import { type INestApplicationContext, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  type EnvironmentId,
  m1,
  type OrganizationId,
} from "@chainops/contracts";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { tempStandInProviders, tempStandInTokens } from "./temp-stand-in.providers.js";

const ctx: CallContext = {
  actor: { kind: "system", component: "platform.maintenance" },
  organizationId: "019ae000-0000-7000-8000-000000000201" as OrganizationId,
  correlationId: "019ae000-0000-7000-8000-000000000c09" as CorrelationId,
};

// Only the bindings: PipelineModule's real providers need a database.
@Module({ providers: tempStandInProviders, exports: [...tempStandInTokens] })
class TempBindingsModule {}

describe("M1 TEMP-STAND-IN bindings", () => {
  let app: INestApplicationContext;
  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(TempBindingsModule, { logger: false });
  });
  afterAll(async () => {
    await app.close();
  });

  it("resolves every M1 facade token in the ticket", () => {
    for (const token of tempStandInTokens) expect(app.get(token)).toBeDefined();
  });

  it("rejects RPC clients, so nothing reaches a chain without M1 (R1)", async () => {
    const rpc = app.get<m1.RpcClientFactory>(m1.RPC_CLIENT_FACTORY);
    await expect(
      rpc.clientFor(ctx, "019ae000-0000-7000-8000-000000060001" as EnvironmentId, "deploy"),
    ).rejects.toThrow(/TEMP-STAND-IN/);
  });
});
