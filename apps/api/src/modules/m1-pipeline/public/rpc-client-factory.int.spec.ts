// C-019 contract suite: RPC client factory (ADR-016 rule 5.2, TST-11, TST-12).
// Runs against the in-memory stand-in, and against hardhat-node when CHAINOPS_LOCAL_RPC_URL is set.
import type { m1 } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { defineContractSuite } from "../../../../test/support/contract-suite.js";
import { fx } from "../../../../test/support/fixtures/index.js";
import {
  hardhatAccount0Address,
  m1Ids,
  RpcClientFactoryStandIn,
} from "../../../../test/support/stand-ins/m1/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";

type RpcClientFactory = m1.RpcClientFactory;

const ctx = { ...userCtx(fx.user.developer.id), projectId: fx.project.chainVault.id };

const rpcContract = defineContractSuite<RpcClientFactory>("RpcClientFactory", (rpc) => {
  it("[C-019] gives a deploy client bound to the environment and its chain", async () => {
    const result = await rpc().clientFor(ctx, m1Ids.localEnvironment, "deploy");
    if (!result.ok) throw new Error("expected a client");
    expect(result.value).toMatchObject({
      purpose: "deploy",
      environmentId: m1Ids.localEnvironment,
    });
    expect(await result.value.getChainId()).toBe(31337);
  });

  it("[C-019] a monitor client has no send method", async () => {
    const result = await rpc().clientFor(ctx, m1Ids.localEnvironment, "monitor");
    if (!result.ok) throw new Error("expected a client");
    expect(result.value.purpose).toBe("monitor");
    expect("sendRawTransaction" in result.value).toBe(false);
  });

  it("[C-019] never exposes the RPC URL", async () => {
    const result = await rpc().clientFor(ctx, m1Ids.localEnvironment, "deploy");
    if (!result.ok) throw new Error("expected a client");
    expect(
      Object.values(result.value).some((v) => typeof v === "string" && /^https?:/.test(v)),
    ).toBe(false);
  });

  it("[C-019] an environment not in scope is not found", async () => {
    expect(await rpc().clientFor(ctx, m1Ids.unknownEnvironment, "deploy")).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
  });
});

rpcContract("stand-in", () => new RpcClientFactoryStandIn());

it("[C-019] stand-in records raw transactions and returns their hash", async () => {
  const rpc = new RpcClientFactoryStandIn();
  const result = await rpc.clientFor(ctx, m1Ids.localEnvironment, "deploy");
  if (!result.ok) throw new Error("expected a client");
  const hash = await result.value.sendRawTransaction("0x02c0");
  expect(hash).toMatch(/^0x[0-9a-f]{64}$/);
  expect(rpc.chains.get(m1Ids.localEnvironment)?.sentRawTransactions).toEqual(["0x02c0"]);
});

// TST-12: hardhat-node only, never Sepolia. Skipped when the test env has no hardhat-node.
describe.skipIf(!process.env.CHAINOPS_LOCAL_RPC_URL)("hardhat-node", () => {
  it("[C-019] reads chain 31337 and account #0's balance", async () => {
    const result = await RpcClientFactoryStandIn.fromTestEnv().clientFor(
      ctx,
      m1Ids.localEnvironment,
      "deploy",
    );
    if (!result.ok) throw new Error("expected a client");
    expect(await result.value.getChainId()).toBe(31337);
    expect(await result.value.getBalance(hardhatAccount0Address)).toBeGreaterThan(0n);
  });
});
