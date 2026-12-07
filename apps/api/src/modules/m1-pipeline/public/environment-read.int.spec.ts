// C-018 contract suite: environment and wallet reads (ADR-016 rule 5.1, TST-11).
// Runs against the stand-in now; the real side is added by the M1 environment tickets.
import type { m1 } from "@chainops/contracts";
import { expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  EnvironmentReadServiceStandIn,
  m1Ids,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type EnvironmentReadService = m1.EnvironmentReadService;

const ctx = { ...userCtx(fx.user.developer.id), projectId: fx.project.chainVault.id };

const environmentContract = defineContractSuite<EnvironmentReadService>(
  "EnvironmentReadService",
  (environments) => {
    it("[C-018] lists Local Hardhat and Sepolia with their chain and confirmations", async () => {
      const list = await environments().listForProject(ctx, fx.project.chainVault.id);
      expect(list.map((e) => [e.network, e.chainId, e.confirmations])).toEqual([
        ["local_hardhat", 31337, 1],
        ["sepolia", 11155111, 2],
      ]);
    });

    it("[C-018] the descriptor never contains an RPC URL or key", async () => {
      const result = await environments().getDescriptor(ctx, m1Ids.sepoliaEnvironment);
      if (!result.ok) throw new Error("expected a descriptor");
      const text = JSON.stringify(result.value).toLowerCase();
      expect(text).not.toMatch(/rpc|privatekey|secret/);
    });

    it("[C-018] an environment not in scope is not found", async () => {
      expect(await environments().getDescriptor(ctx, m1Ids.unknownEnvironment)).toMatchObject({
        ok: false,
        error: { code: "PLATFORM_NOT_FOUND" },
      });
    });

    it("[C-018] reads the wallet balance in wei as a bigint", async () => {
      const result = await environments().getBalance(ctx, m1Ids.localEnvironment);
      expect(result.ok).toBe(true);
      if (result.ok) expect(typeof result.value.balanceWei).toBe("bigint");
    });
  },
);

environmentContract("stand-in", () => new EnvironmentReadServiceStandIn());

it("[C-018] stand-in flags a Sepolia wallet below 0.02 ETH", async () => {
  const environments = new EnvironmentReadServiceStandIn({
    balancesWei: { [m1Ids.sepoliaEnvironment]: 10n ** 16n },
  });
  expect(await environments.getBalance(ctx, m1Ids.sepoliaEnvironment)).toMatchObject({
    ok: true,
    value: { lowBalanceFlagged: true },
  });
});
