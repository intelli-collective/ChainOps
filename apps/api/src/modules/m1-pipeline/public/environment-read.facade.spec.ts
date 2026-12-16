import type { Address, EnvironmentId, JobId, m1, m5, ProjectId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { ok } from "../../../platform/errors/result.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type {
  DeployerWalletRow,
  EnvironmentRow,
  EnvironmentsRepository,
  EnvironmentWithWallet,
} from "../infra/environments.repository.js";
import { BALANCE_LOW_THRESHOLD_WEI, EnvironmentReadFacade } from "./environment-read.facade.js";

const PROJECT_ID = fx.project.chainVault.id;
const OTHER_PROJECT_ID = "019ae000-0000-7000-8000-000000000399" as ProjectId;
const ENV_ID = "019ae000-0000-7000-8000-000000000401" as EnvironmentId;
const WALLET_ADDRESS = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266" as Address;

function makeRecord(overrides: Partial<EnvironmentRow> = {}): EnvironmentWithWallet {
  const now = new Date("2026-12-07T00:00:00.000Z");
  const env: EnvironmentRow = {
    id: ENV_ID,
    projectId: PROJECT_ID,
    name: "Sepolia",
    network: "sepolia",
    chainId: 11155111n,
    rpcUrlCiphertext: "v1.k1.secret-ciphertext",
    explorerUrl: "https://sepolia.etherscan.io",
    confirmations: 2,
    deployRuleSummary: "Human approval required on the run",
    isWatcherAutoStart: true,
    connectionStatus: "reachable",
    connectionCheckedAt: now,
    createdByUserId: fx.user.pm.id,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
  const wallet: DeployerWalletRow = {
    id: "019ae000-0000-7000-8000-000000000501",
    environmentId: ENV_ID,
    projectId: PROJECT_ID,
    address: WALLET_ADDRESS,
    generation: 1,
    keySource: "generated",
    privateKeyCiphertext: "v1.k1.private-key-secret",
    status: "active",
    keyDestroyedAt: null,
    balanceLowFlaggedAt: null,
    createdAt: now,
    replacedAt: null,
    updatedAt: now,
  };
  return { env, wallet };
}

function makeFacade(
  records: EnvironmentWithWallet[],
  options: { balanceWei?: () => Promise<bigint> } = {},
) {
  let inTx = false;
  const published: m5.NotificationPublishInput[] = [];
  const db = {
    withTransaction: async <T>(op: (tx: Tx) => Promise<T>): Promise<T> => {
      inTx = true;
      try {
        return await op({} as Tx);
      } finally {
        inTx = false;
      }
    },
  } as unknown as DatabaseService;

  const repo = {
    findWithActiveWalletInTx: (_tx: Tx, id: EnvironmentId) => {
      const found = records.find((r) => r.env.id === id);
      return Promise.resolve(
        found
          ? { env: found.env, wallet: found.wallet ? { ...found.wallet } : undefined }
          : undefined,
      );
    },
    listWithActiveWalletByProjectInTx: (_tx: Tx, projectId: ProjectId) =>
      Promise.resolve(records.filter((r) => r.env.projectId === projectId)),
    setBalanceLowFlagInTx: (_tx: Tx, walletId: DeployerWalletRow["id"], flaggedAt: Date) => {
      const rec = records.find((r) => r.wallet?.id === walletId);
      if (!rec?.wallet || rec.wallet.balanceLowFlaggedAt !== null) {
        return Promise.resolve(undefined);
      }
      const updated = { ...rec.wallet, balanceLowFlaggedAt: flaggedAt, updatedAt: flaggedAt };
      records[records.indexOf(rec)] = { env: rec.env, wallet: updated };
      return Promise.resolve(updated);
    },
    clearBalanceLowFlagInTx: (_tx: Tx, walletId: DeployerWalletRow["id"]) => {
      const rec = records.find((r) => r.wallet?.id === walletId);
      if (rec?.wallet) {
        records[records.indexOf(rec)] = {
          env: rec.env,
          wallet: { ...rec.wallet, balanceLowFlaggedAt: null },
        };
      }
      return Promise.resolve();
    },
  } as unknown as EnvironmentsRepository;

  const rpcFactory = {
    clientFor: (_ctx: unknown, environmentId: EnvironmentId) =>
      Promise.resolve(
        ok({
          purpose: "deploy",
          environmentId,
          getBalance: async () => {
            if (inTx) throw new Error("RPC called inside open DB transaction (BE-12)");
            return (await options.balanceWei?.()) ?? 0n;
          },
        } as unknown as m1.DeployRpcClient),
      ),
  } as unknown as m1.RpcClientFactory;

  const notifications: m5.NotificationService = {
    publishInTx: (_tx, _ctx, input) => {
      published.push(input);
      return Promise.resolve("job-1" as JobId);
    },
  };

  return { facade: new EnvironmentReadFacade(db, repo, rpcFactory, notifications), published };
}

describe("EnvironmentReadFacade (C-018)", () => {
  it("[AC-M1.T027-02] listForProject and getDescriptor omit RPC URL and key material", async () => {
    const { facade } = makeFacade([makeRecord()]);
    const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };

    const list = await facade.listForProject(ctx, PROJECT_ID);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: ENV_ID,
      network: "sepolia",
      chainId: 11155111,
      confirmations: 2,
      walletAddress: WALLET_ADDRESS,
      walletId: "019ae000-0000-7000-8000-000000000501",
      walletGeneration: 1,
    });
    expect(JSON.stringify(list).toLowerCase()).not.toMatch(/ciphertext|secret|privatekey|rpc/);

    const desc = await facade.getDescriptor(ctx, ENV_ID);
    expect(desc.ok).toBe(true);
    if (desc.ok) {
      expect(JSON.stringify(desc.value).toLowerCase()).not.toMatch(
        /ciphertext|secret|privatekey|rpc/,
      );
    }
  });

  it("[C-018] reports a null walletId while no wallet is active", async () => {
    const { env } = makeRecord();
    const { facade } = makeFacade([{ env, wallet: undefined }]);
    const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };

    expect(await facade.getDescriptor(ctx, ENV_ID)).toMatchObject({
      ok: true,
      value: { walletId: null, walletAddress: null, walletGeneration: 0 },
    });
  });

  it("[AC-M1.T027-02] returns PLATFORM_NOT_FOUND and empty list when out of project scope", async () => {
    const { facade } = makeFacade([makeRecord()]);
    const otherCtx = { ...userCtx(fx.user.developer.id), projectId: OTHER_PROJECT_ID };

    expect(await facade.getDescriptor(otherCtx, ENV_ID)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    expect(await facade.listForProject(otherCtx, PROJECT_ID)).toEqual([]);
  });

  it("[AC-M1.T027-02] fails closed with PLATFORM_NOT_FOUND and [] when ctx.projectId is undefined", async () => {
    const { facade } = makeFacade([makeRecord()]);
    const noProjectCtx = { ...userCtx(fx.user.developer.id), projectId: undefined };

    expect(await facade.getDescriptor(noProjectCtx, ENV_ID)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    expect(await facade.getBalance(noProjectCtx, ENV_ID)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    expect(await facade.listForProject(noProjectCtx, PROJECT_ID)).toEqual([]);
  });

  it("[AC-M1.T027-02] allows read-only descriptor/list queries regardless of archived project state", async () => {
    const { facade } = makeFacade([makeRecord()]);
    const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };
    const list = await facade.listForProject(ctx, PROJECT_ID);
    expect(list).toHaveLength(1);
    const desc = await facade.getDescriptor(ctx, ENV_ID);
    expect(desc.ok).toBe(true);
  });

  it("[AC-M1.T027-01] Sepolia emits one wallet.balance_low event until balance recovers, then emits again", async () => {
    let currentBalance = BALANCE_LOW_THRESHOLD_WEI - 1n;
    const records = [makeRecord()];
    const { facade, published } = makeFacade(records, {
      balanceWei: () => Promise.resolve(currentBalance),
    });
    const ctx = {
      ...userCtx(fx.user.pm.id),
      organizationId: fx.org.chainOpsTeam.id,
      projectId: PROJECT_ID,
    };

    const low1 = await facade.getBalance(ctx, ENV_ID);
    expect(low1.ok).toBe(true);
    if (low1.ok) {
      expect(typeof low1.value.balanceWei).toBe("bigint");
      expect(low1.value.lowBalanceFlagged).toBe(true);
    }
    expect(published).toHaveLength(1);
    expect(published[0]).toMatchObject({
      type: "wallet.balance_low",
      data: {
        environmentId: ENV_ID,
        environmentName: "Sepolia",
        walletAddress: WALLET_ADDRESS,
        balanceWei: (BALANCE_LOW_THRESHOLD_WEI - 1n).toString(),
        thresholdWei: BALANCE_LOW_THRESHOLD_WEI.toString(),
      },
    });
    expect(published[0]!.eventId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );

    // Low again while already flagged -> no second event.
    currentBalance = 1000n;
    const low2 = await facade.getBalance(ctx, ENV_ID);
    expect(low2).toMatchObject({ ok: true, value: { lowBalanceFlagged: true } });
    expect(published).toHaveLength(1);

    // Recovers >= 0.02 ETH -> clears flag, still 1 event.
    currentBalance = BALANCE_LOW_THRESHOLD_WEI;
    const recovered = await facade.getBalance(ctx, ENV_ID);
    expect(recovered).toMatchObject({ ok: true, value: { lowBalanceFlagged: false } });
    expect(records[0]!.wallet!.balanceLowFlaggedAt).toBeNull();
    expect(published).toHaveLength(1);

    // Drops low again -> emits 2nd event.
    currentBalance = 0n;
    const low3 = await facade.getBalance(ctx, ENV_ID);
    expect(low3).toMatchObject({ ok: true, value: { lowBalanceFlagged: true } });
    expect(published).toHaveLength(2);
  });

  it("[AC-M1.T027-01] local_hardhat never flags or publishes wallet.balance_low and missing wallet returns M1_WALLET_NOT_READY", async () => {
    const localRec = makeRecord({ network: "local_hardhat", chainId: 31337n });
    const { facade: localFacade, published } = makeFacade([localRec], {
      balanceWei: () => Promise.resolve(0n),
    });
    const ctx = {
      ...userCtx(fx.user.pm.id),
      organizationId: fx.org.chainOpsTeam.id,
      projectId: PROJECT_ID,
    };
    const res = await localFacade.getBalance(ctx, ENV_ID);
    expect(res).toMatchObject({ ok: true, value: { balanceWei: 0n, lowBalanceFlagged: false } });
    expect(published).toHaveLength(0);

    const noWallet = makeRecord();
    const { facade: pendingFacade } = makeFacade([{ env: noWallet.env, wallet: undefined }]);
    expect(await pendingFacade.getBalance(ctx, ENV_ID)).toMatchObject({
      ok: false,
      error: { code: "M1_WALLET_NOT_READY" },
    });
  });
});
