// TEMP-STAND-IN bindings (#113) must fail closed (R1) and resolve for every M4 token in the ticket.
import { NestFactory } from "@nestjs/core";
import {
  type CallContext,
  type CorrelationId,
  m4,
  type OrganizationId,
  type RunId,
} from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GovernanceModule } from "../governance.module.js";
import { PolicyService } from "./policy.service.js";
import { tempStandInTokens } from "./temp-stand-in.providers.js";

const ctx: CallContext = {
  actor: { kind: "system", component: "platform.maintenance" },
  organizationId: "019ae000-0000-7000-8000-000000000201" as OrganizationId,
  correlationId: "019ae000-0000-7000-8000-000000000c13" as CorrelationId,
};

describe("M4 TEMP-STAND-IN bindings", () => {
  let app: INestApplicationContext;
  beforeAll(async () => {
    app = await NestFactory.createApplicationContext(GovernanceModule, { logger: false });
  });
  afterAll(async () => {
    await app.close();
  });

  it("resolves every M4 facade token from GovernanceModule", () => {
    for (const token of tempStandInTokens) expect(app.get(token)).toBeDefined();
    expect(app.get(m4.POLICY_SERVICE)).toBeInstanceOf(PolicyService);
  });

  it("rejects the deployment gate, so nothing deploys without M4 (R1)", async () => {
    const gate = app.get<m4.DeploymentGate>(m4.DEPLOYMENT_GATE);
    await expect(
      gate.checkRunForTarget(ctx, {
        runId: "019ae000-0000-7000-8000-000000040128" as RunId,
        targetNetwork: "sepolia",
      }),
    ).rejects.toThrow(/TEMP-STAND-IN/);
  });
});
