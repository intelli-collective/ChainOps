// TEMP-STAND-IN bindings (#109) must fail closed (R1) and resolve for every M1 token in the ticket.
import { type INestApplicationContext, Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  m1,
  type OrganizationId,
  type ProjectId,
  type Tx,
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

  it("rejects remaining stand-in facades, so nothing mutates or reads through a fake (R1)", async () => {
    const hooks = app.get<m1.PipelineLifecycleHooks>(m1.PIPELINE_LIFECYCLE_HOOKS);
    await expect(
      hooks.destroyKeysForProjectInTx(
        {} as Tx,
        ctx,
        "019ae000-0000-7000-8000-000000000301" as ProjectId,
      ),
    ).rejects.toThrow(/TEMP-STAND-IN/);
  });
});
