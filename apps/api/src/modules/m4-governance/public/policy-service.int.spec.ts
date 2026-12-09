// C-014 policy save contract (ADR-022 rules 5, 7, TST-11). The real provider fails closed.
import type { m4, PolicyVersionId, RequestKey, Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  defaultReleasePolicy,
  m4Runs,
  PolicyServiceStandIn,
} from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type PolicyService = m4.PolicyService;
type PolicySaveInput = m4.PolicySaveInput;

const ctx = userCtx(fx.user.pm.id);
const projectId = fx.project.chainVault.id;
// The real hook receives M5's createProject transaction; the stand-in does not use it.
const tx = {} as Tx;

const saveInput = (
  basePolicyVersionId: PolicyVersionId,
  overrides: Partial<PolicySaveInput> = {},
): PolicySaveInput => ({
  projectId,
  basePolicyVersionId,
  policy: { ...defaultReleasePolicy, reviewOnSeverities: ["medium", "low"] },
  reevaluatePending: false,
  requestKey: "019ae000-0000-7000-8000-000000470001" as RequestKey,
  ...overrides,
});

const policyContract = defineContractSuite<PolicyService>(
  "C-014 PolicyService.save",
  (policies) => {
    it("[C-014] saving on the current version creates the next version", async () => {
      const service = policies();
      const { policyVersionId } = await service.createDefaultInTx(tx, ctx, projectId);
      const result = await service.save(ctx, saveInput(policyVersionId));
      expect(result).toMatchObject({ ok: true, value: { policyVersion: 2 } });
      if (result.ok) expect(result.value.policyVersionId).not.toBe(policyVersionId);
    });

    it("[C-014] saving on an old version conflicts (M4_POLICY_VERSION_CONFLICT)", async () => {
      const service = policies();
      const { policyVersionId: v1 } = await service.createDefaultInTx(tx, ctx, projectId);
      await service.save(ctx, saveInput(v1));
      const stale = await service.save(ctx, saveInput(v1));
      expect(stale).toMatchObject({ ok: false, error: { code: "M4_POLICY_VERSION_CONFLICT" } });
    });

    it("[C-014] without reevaluation no pending run is touched", async () => {
      const service = policies();
      const { policyVersionId } = await service.createDefaultInTx(tx, ctx, projectId);
      const result = await service.save(ctx, saveInput(policyVersionId));
      expect(result).toMatchObject({
        ok: true,
        value: { reevaluatedRunIds: [], newlyBlockedRunIds: [] },
      });
    });
  },
);

policyContract("stand-in", () => new PolicyServiceStandIn());

it("[C-014] stand-in reports the configured reevaluation", async () => {
  const policies = new PolicyServiceStandIn({
    pendingRunIds: [m4Runs.r128, m4Runs.r129],
    newlyBlockedRunIds: [m4Runs.r129],
  });
  const { policyVersionId } = await policies.createDefaultInTx(tx, ctx, projectId);
  const result = await policies.save(ctx, saveInput(policyVersionId, { reevaluatePending: true }));
  expect(result).toMatchObject({
    ok: true,
    value: { reevaluatedRunIds: [m4Runs.r128, m4Runs.r129], newlyBlockedRunIds: [m4Runs.r129] },
  });
});
