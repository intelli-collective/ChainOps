// Stand-in for M1's C-018 environment and wallet reads (TST-10, TST-11; ADR-016 rule 5.1).
// In memory only: Local Hardhat (account #0) and Sepolia for ChainVault by default. No RPC URL.
import type {
  Address,
  CallContext,
  EnvironmentId,
  IsoUtcString,
  m1,
  ProjectId,
  Result,
  WalletId,
} from "@chainops/contracts";
import { fail, ok } from "../../../../src/platform/errors/result.js";
import { fx } from "../../fixtures/index.js";
import { m1Ids } from "./ids.js";

type EnvironmentDescriptor = m1.EnvironmentDescriptor;
type EnvironmentReadService = m1.EnvironmentReadService;
type WalletBalance = m1.WalletBalance;

/** Hardhat's well-known account #0 address (public test account, TST-07). */
export const hardhatAccount0Address = "0xf39fd6e51aad88f6f4ce6ab8827279cfffb92266" as Address;
/** Placeholder Sepolia deployer address (not a real wallet). */
export const sepoliaWalletAddress = "0x00000000000000000000000000000000000c4a1e" as Address;

/** Wallet row IDs differ from environment IDs, as in the real tables. */
export const localWalletId = "019ae000-0000-7000-8000-000000320001" as WalletId;
export const sepoliaWalletId = "019ae000-0000-7000-8000-000000320002" as WalletId;

export const localEnvironment: EnvironmentDescriptor = {
  id: m1Ids.localEnvironment,
  projectId: fx.project.chainVault.id,
  name: "Local Hardhat",
  network: "local_hardhat",
  chainId: 31337,
  confirmations: 1,
  explorerUrl: null,
  watcherAutoStart: true,
  walletAddress: hardhatAccount0Address,
  walletId: localWalletId,
  walletGeneration: 1,
  connectionStatus: "reachable",
  deploymentRulesSummary: "System approval allowed",
};

export const sepoliaEnvironment: EnvironmentDescriptor = {
  id: m1Ids.sepoliaEnvironment,
  projectId: fx.project.chainVault.id,
  name: "Sepolia",
  network: "sepolia",
  chainId: 11155111,
  confirmations: 2,
  explorerUrl: "https://sepolia.etherscan.io",
  watcherAutoStart: true,
  walletAddress: sepoliaWalletAddress,
  walletId: sepoliaWalletId,
  walletGeneration: 1,
  connectionStatus: "reachable",
  deploymentRulesSummary: "Human approval required",
};

export interface EnvironmentReadOptions {
  readonly environments?: ReadonlyArray<EnvironmentDescriptor>;
  /** Balance per environment in wei; default 10 ETH. */
  readonly balancesWei?: Readonly<Record<EnvironmentId, bigint>>;
  readonly readAt?: IsoUtcString;
}

const TEN_ETH = 10n * 10n ** 18n;
/** ADR-028 rule 7: Sepolia wallets below 0.02 ETH are flagged. */
const LOW_BALANCE_WEI = 2n * 10n ** 16n;

export class EnvironmentReadServiceStandIn implements EnvironmentReadService {
  private readonly environments: ReadonlyMap<EnvironmentId, EnvironmentDescriptor>;

  constructor(private readonly options: EnvironmentReadOptions = {}) {
    const environments = options.environments ?? [localEnvironment, sepoliaEnvironment];
    this.environments = new Map(environments.map((e) => [e.id, e]));
  }

  getDescriptor(
    _ctx: CallContext,
    environmentId: EnvironmentId,
  ): Promise<Result<EnvironmentDescriptor>> {
    const environment = this.environments.get(environmentId);
    return Promise.resolve(environment ? ok(environment) : notFound());
  }

  listForProject(
    _ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<EnvironmentDescriptor>> {
    return Promise.resolve(
      [...this.environments.values()].filter((e) => e.projectId === projectId),
    );
  }

  getBalance(_ctx: CallContext, environmentId: EnvironmentId): Promise<Result<WalletBalance>> {
    const environment = this.environments.get(environmentId);
    if (!environment) return Promise.resolve(notFound());
    if (!environment.walletAddress) {
      return Promise.resolve(
        fail(
          "ineligible",
          "M1_WALLET_NOT_READY",
          "The deployer wallet is being created. Try again in a moment.",
        ),
      );
    }
    const balanceWei = this.options.balancesWei?.[environmentId] ?? TEN_ETH;
    return Promise.resolve(
      ok({
        environmentId,
        address: environment.walletAddress,
        balanceWei,
        readAt: this.options.readAt ?? ("2026-12-05T10:05:00.000Z" as IsoUtcString),
        lowBalanceFlagged: environment.network === "sepolia" && balanceWei < LOW_BALANCE_WEI,
      }),
    );
  }
}

function notFound(): Result<never> {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
}
