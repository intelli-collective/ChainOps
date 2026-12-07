import type { Address, EnvironmentId, ProjectId } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { fx } from "../../../../test/support/fixtures/index.js";
import { userCtx } from "../../../../test/support/stand-ins/m5/index.js";
import type { DatabaseService, Tx } from "../../../platform/db/database.service.js";
import type {
  DeployerWalletRow,
  EnvironmentRow,
  EnvironmentsRepository,
  EnvironmentWithWallet,
} from "../infra/environments.repository.js";
import { EnvironmentReadFacade } from "./environment-read.facade.js";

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

function makeFacade(records: ReadonlyArray<EnvironmentWithWallet>) {
  const db = {
    withTransaction: <T>(op: (tx: Tx) => Promise<T>) => op({} as Tx),
  } as unknown as DatabaseService;
  const repo = {
    findWithActiveWalletInTx: (_tx: Tx, id: EnvironmentId) =>
      Promise.resolve(records.find((r) => r.env.id === id)),
    listWithActiveWalletByProjectInTx: (_tx: Tx, projectId: ProjectId) =>
      Promise.resolve(records.filter((r) => r.env.projectId === projectId)),
  } as unknown as EnvironmentsRepository;
  return new EnvironmentReadFacade(db, repo);
}

describe("EnvironmentReadFacade (C-018)", () => {
  it("[AC-M1.T027-02] listForProject and getDescriptor omit RPC URL and key material", async () => {
    const facade = makeFacade([makeRecord()]);
    const ctx = { ...userCtx(fx.user.developer.id), projectId: PROJECT_ID };

    const list = await facade.listForProject(ctx, PROJECT_ID);
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: ENV_ID,
      network: "sepolia",
      chainId: 11155111,
      confirmations: 2,
      walletAddress: WALLET_ADDRESS,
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

  it("[AC-M1.T027-02] returns PLATFORM_NOT_FOUND and empty list when out of project scope", async () => {
    const facade = makeFacade([makeRecord()]);
    const otherCtx = { ...userCtx(fx.user.developer.id), projectId: OTHER_PROJECT_ID };

    expect(await facade.getDescriptor(otherCtx, ENV_ID)).toMatchObject({
      ok: false,
      error: { code: "PLATFORM_NOT_FOUND" },
    });
    expect(await facade.listForProject(otherCtx, PROJECT_ID)).toEqual([]);
  });

  it("[AC-M1.T027-02] allows read-only descriptor/list queries regardless of archived project state", async () => {
    const facade = makeFacade([makeRecord()]);
    const ctx = userCtx(fx.user.developer.id);
    const list = await facade.listForProject(ctx, PROJECT_ID);
    expect(list).toHaveLength(1);
    const desc = await facade.getDescriptor(ctx, ENV_ID);
    expect(desc.ok).toBe(true);
  });
});
