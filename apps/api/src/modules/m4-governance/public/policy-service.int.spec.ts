// C-014 shared save contract. The real provider runs the same suite in project-policy.int.spec.ts.
import type { Tx } from "@chainops/contracts";
import { expect, it } from "vitest";
import {
  policySaveContract,
  policySaveInput as saveInput,
} from "../../../../test/support/m4/policy-service-contract.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import { m4Runs, PolicyServiceStandIn } from "../../../../test/support/stand-ins/m4/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

const ctx = userCtx(fx.user.pm.id);
const projectId = fx.project.chainVault.id;
const tx = {} as Tx;

policySaveContract("stand-in", async () => {
  const service = new PolicyServiceStandIn();
  const { policyVersionId } = await service.createDefaultInTx(tx, ctx, projectId);
  return { service, policyVersionId, policyVersion: 1 };
});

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
