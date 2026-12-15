// TEMP-STAND-IN bindings (#113) must fail closed (R1) and resolve for every M4 token in the ticket.
import { m4 } from "@chainops/contracts";
import type { INestApplicationContext } from "@nestjs/common";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApi } from "../../../main.js";
import { DeploymentGateService } from "./deployment-gate.service.js";
import { PolicyService } from "./policy.service.js";
import { tempStandInTokens } from "./temp-stand-in.providers.js";

describe("M4 TEMP-STAND-IN bindings", () => {
  let app: INestApplicationContext;
  beforeAll(async () => {
    app = await createApi();
  });
  afterAll(async () => {
    await app.close();
  });

  it("resolves every M4 facade token from GovernanceModule", () => {
    for (const token of tempStandInTokens) expect(app.get(token)).toBeDefined();
    expect(app.get(m4.POLICY_SERVICE)).toBeInstanceOf(PolicyService);
  });

  it("binds the real deployment gate, not a stand-in (R1)", () => {
    expect(app.get(m4.DEPLOYMENT_GATE)).toBeInstanceOf(DeploymentGateService);
  });
});
