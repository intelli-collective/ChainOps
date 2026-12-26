import { randomUUID } from "node:crypto";
import type { m4, PolicyVersionId, RequestKey } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../contract-suite.js";
import { fx } from "../fixtures/index.js";
import { defaultReleasePolicy } from "../stand-ins/m4/index.js";
import { userCtx } from "../stand-ins/m5/index.js";

export const policySaveInput = (
  basePolicyVersionId: PolicyVersionId,
  overrides: Partial<m4.PolicySaveInput> = {},
): m4.PolicySaveInput => ({
  projectId: fx.project.chainVault.id,
  basePolicyVersionId,
  policy: { ...defaultReleasePolicy, reviewOnSeverities: ["medium", "low"] },
  reevaluatePending: false,
  requestKey: randomUUID() as RequestKey,
  ...overrides,
});

export const policySaveContract = defineContractSuite<{
  service: m4.PolicyService;
  policyVersionId: PolicyVersionId;
  policyVersion: number;
}>("C-014 PolicyService.save", (subject) => {
  const ctx = userCtx(fx.user.pm.id);
  it("[C-014] saving on the current version creates the next version", async () => {
    const { service, policyVersionId, policyVersion } = subject();
    const result = await service.save(ctx, policySaveInput(policyVersionId));
    expect(result).toMatchObject({ ok: true, value: { policyVersion: policyVersion + 1 } });
    if (result.ok) expect(result.value.policyVersionId).not.toBe(policyVersionId);
  });
  it("[C-014] saving on an old version conflicts (M4_POLICY_VERSION_CONFLICT)", async () => {
    const { service, policyVersionId } = subject();
    expect(await service.save(ctx, policySaveInput(policyVersionId))).toMatchObject({ ok: true });
    // A new command based on stale evidence; same-key retries must instead replay success.
    expect(await service.save(ctx, policySaveInput(policyVersionId))).toMatchObject({
      ok: false,
      error: { code: "M4_POLICY_VERSION_CONFLICT" },
    });
  });
  it("[C-014] without reevaluation no pending run is touched", async () => {
    const { service, policyVersionId } = subject();
    expect(await service.save(ctx, policySaveInput(policyVersionId))).toMatchObject({
      ok: true,
      value: { reevaluatedRunIds: [], newlyBlockedRunIds: [] },
    });
  });
});
