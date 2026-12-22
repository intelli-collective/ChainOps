// "Test connection" for a saved environment (LATER-M1-013).
import { Inject, Injectable, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type CallContext,
  type EnvironmentId,
  m5,
  type OrganizationId,
  type ProjectId,
  type Result,
} from "@chainops/contracts";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { NETWORK_DEFAULTS } from "../domain/network-defaults.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { type EnvironmentRow, EnvironmentsRepository } from "../infra/environments.repository.js";
import {
  CHAIN_ID_PROBE,
  type ChainIdProbe,
  FetchChainIdProbe,
  FetchRpcInspector,
  RPC_INSPECTOR,
  type RpcInspector,
} from "../infra/rpc/rpc-probes.js";
import {
  DNS_LOOKUP,
  type DnsLookup,
  isAllowedSepoliaRpcUrl,
  rpcPolicyFor,
  systemDnsLookup,
} from "../infra/rpc/rpc-url-policy.js";

const TABLE_NAME = "pipeline.environments";

export type CheckName = "chainId" | "latestBlock" | "walletBalance";

export interface ConnectionCheck {
  readonly ok: boolean;
  /** False when an earlier check failed, so this one was not tried. */
  readonly ran: boolean;
  /** Decimal string (chain ID, block number or wei). Never an RPC URL. */
  readonly value: string | null;
  /** M1_RPC_* or M1_ENVIRONMENT_* code only. */
  readonly errorCode: string | null;
}

export interface ConnectionTestResult {
  readonly environmentId: EnvironmentId;
  readonly status: EnvironmentRow["connectionStatus"];
  readonly checkedAt: string;
  readonly expectedChainId: string;
  readonly checks: Readonly<Record<CheckName, ConnectionCheck>>;
}

/** LATER-M1-013 recommended option: 5 s per call. ASSUMPTION: two sequential steps, so worst case ~10 s. */
const TEST_CONNECTION_TIMEOUT_MS = 5_000;

@Injectable()
export class EnvironmentConnectionService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: EnvironmentsRepository,
    private readonly crypto: DataEncryptionService,
    private readonly config: ConfigService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Optional()
    @Inject(CHAIN_ID_PROBE)
    private readonly chainIdProbe: ChainIdProbe = new FetchChainIdProbe(),
    @Optional()
    @Inject(DNS_LOOKUP)
    private readonly dnsLookup: DnsLookup = systemDnsLookup,
    @Optional()
    @Inject(RPC_INSPECTOR)
    private readonly inspector: RpcInspector = new FetchRpcInspector(),
  ) {}

  /** Resolve the URL to call. Sepolia re-checks the SSRF rules because DNS can change after save. */
  private async resolveRpcUrl(
    env: EnvironmentRow,
    allowPrivate: boolean,
  ): Promise<string | undefined> {
    if (env.network === "local_hardhat") {
      return this.config.getOrThrow<string>("CHAINOPS_LOCAL_RPC_URL");
    }
    if (!env.rpcUrlCiphertext) return undefined;
    const url = this.crypto.decrypt(
      "rpc-url",
      { table: TABLE_NAME, column: "rpc_url_ciphertext", rowId: env.id },
      env.rpcUrlCiphertext,
    );
    try {
      return (await isAllowedSepoliaRpcUrl(url, allowPrivate, this.dnsLookup)) ? url : undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Test connection (LATER-M1-013): chain ID, latest block, wallet balance, each reported on its own.
   * An unreachable endpoint is a result, not an error, so the screen can show each line.
   */
  async testConnection(
    ctx: CallContext,
    organizationId: OrganizationId,
    projectId: ProjectId,
    environmentId: EnvironmentId,
  ): Promise<Result<ConnectionTestResult>> {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
    await this.permissions.assertCan(ctx, "environment.edit", {
      type: "environment",
      id: environmentId,
      organizationId,
      projectId,
    });
    const current = await this.db.withTransaction((tx) =>
      this.repo.findWithActiveWalletInTx(tx, environmentId),
    );
    if (!current || current.env.projectId !== projectId) {
      return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
    }
    const { env, wallet } = current;
    const expected = NETWORK_DEFAULTS[env.network].chainId;

    const skipped: ConnectionCheck = { ok: false, ran: false, value: null, errorCode: null };
    const codeOf = (error: unknown): string =>
      error instanceof UnavailableError ? String(error.code) : "M1_RPC_ERROR";
    const attempt = async (read: () => Promise<bigint>): Promise<ConnectionCheck> => {
      try {
        return { ok: true, ran: true, value: (await read()).toString(), errorCode: null };
      } catch (error) {
        return { ok: false, ran: true, value: null, errorCode: codeOf(error) };
      }
    };

    // All network calls run outside any DB transaction (BE-12).
    const allowPrivate = this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false;
    const policy = rpcPolicyFor(env.network, allowPrivate);
    const rpcUrl = await this.resolveRpcUrl(env, allowPrivate);
    let chainId: ConnectionCheck;
    let latestBlock = skipped;
    let walletBalance = skipped;
    let status: EnvironmentRow["connectionStatus"] = "unreachable";
    if (rpcUrl === undefined) {
      chainId = { ok: false, ran: true, value: null, errorCode: "M1_RPC_UNREACHABLE" };
    } else {
      chainId = await attempt(() =>
        this.chainIdProbe.readChainId(rpcUrl, TEST_CONNECTION_TIMEOUT_MS, policy),
      );
      if (chainId.ok && BigInt(chainId.value!) !== expected) {
        chainId = {
          ok: false,
          ran: true,
          value: chainId.value,
          errorCode: "M1_ENVIRONMENT_WRONG_CHAIN",
        };
        status = "wrong_chain";
      } else if (chainId.ok) {
        status = "reachable";
        [latestBlock, walletBalance] = await Promise.all([
          attempt(() => this.inspector.readBlockNumber(rpcUrl, TEST_CONNECTION_TIMEOUT_MS, policy)),
          wallet
            ? attempt(() =>
                this.inspector.readBalance(
                  rpcUrl,
                  wallet.address,
                  TEST_CONNECTION_TIMEOUT_MS,
                  policy,
                ),
              )
            : Promise.resolve(skipped),
        ]);
      }
    }

    const checkedAt = new Date();
    await this.db.withTransaction((tx) =>
      this.repo.updateInTx(tx, projectId, environmentId, {
        connectionStatus: status,
        connectionCheckedAt: checkedAt,
      }),
    );
    return ok({
      environmentId,
      status,
      checkedAt: checkedAt.toISOString(),
      expectedChainId: expected.toString(),
      checks: { chainId, latestBlock, walletBalance },
    });
  }
}
