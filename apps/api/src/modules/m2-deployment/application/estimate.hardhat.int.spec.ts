// TST-12 (#212): a real gas estimate on hardhat-node, never Sepolia. Skipped when the test
// environment has no hardhat-node (CHAINOPS_LOCAL_RPC_URL unset), like the C-019 suite.
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  hardhatAccount0Address,
  m1Ids,
  RpcClientFactoryStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import { DEFAULT_GAS_CAP, exceedsGasCap, withGasBuffer } from "../domain/gas-cap.js";

const ctx = { ...userCtx(fx.user.developer.id), projectId: fx.project.chainVault.id };

// An empty contract: init code copies 0x0a bytes of runtime code (STOP, STOP...) and returns it.
const EMPTY_CONTRACT = "0x600a600c600039600a6000f3fefefefefefefefefefe" as const;
// Init code that reverts straight away.
const REVERTING_CONTRACT = "0x60006000fd" as const;

describe.skipIf(!process.env.CHAINOPS_LOCAL_RPC_URL)("hardhat-node estimate", () => {
  async function client() {
    const result = await RpcClientFactoryStandIn.fromTestEnv().clientFor(
      ctx,
      m1Ids.localEnvironment,
      "deploy",
    );
    if (!result.ok) throw new Error("expected a deploy client");
    return result.value;
  }

  it("[AC-#212-02] a deployment estimate is positive and sits under the gas cap with the 1.2 buffer", async () => {
    const rpc = await client();
    const estimate = await rpc.estimateGas({
      from: hardhatAccount0Address,
      data: EMPTY_CONTRACT,
      valueWei: 0n,
    });
    expect(estimate).toBeGreaterThan(21_000n);
    expect(withGasBuffer(estimate)).toBeGreaterThan(estimate);
    expect(exceedsGasCap(estimate)).toBe(false);
    expect(withGasBuffer(estimate)).toBeLessThanOrEqual(DEFAULT_GAS_CAP);
  });

  it("[AC-#212-03] a deployment that reverts cannot be estimated", async () => {
    const rpc = await client();
    await expect(
      rpc.estimateGas({ from: hardhatAccount0Address, data: REVERTING_CONTRACT, valueWei: 0n }),
    ).rejects.toThrow();
  });
});
