// C-018 — Environment and wallet reads (ADR-016 rule 5.1, ADR-028 rule 7).
import { Inject, Injectable } from "@nestjs/common";
import {
  type Address,
  type CallContext,
  type ChainId,
  type EnvironmentId,
  type IsoUtcString,
  links,
  m1,
  m5,
  type NotificationEventId,
  type ProjectId,
  type Result,
  type WalletId,
  type WeiString,
} from "@chainops/contracts";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { fail, ok } from "../../../platform/errors/result.js";
import {
  EnvironmentsRepository,
  type EnvironmentWithWallet,
} from "../infra/environments.repository.js";

/** ADR-028 rule 7: Sepolia wallets below 0.02 ETH trigger one `wallet.balance_low` notification. */
export const BALANCE_LOW_THRESHOLD_WEI = 20_000_000_000_000_000n;
const UUID_V5_NAMESPACE = Buffer.from("6ba7b8109dad11d180b400c04fd430c8", "hex");

/** Deterministic UUID v5 for notification `eventId` (Jobs-and-Events §4). */
export function notificationEventUuidV5(seed: string): NotificationEventId {
  const hash = createHash("sha1").update(UUID_V5_NAMESPACE).update(seed, "utf8").digest();
  hash[6] = (hash[6]! & 0x0f) | 0x50; // version 5
  hash[8] = (hash[8]! & 0x3f) | 0x80; // variant RFC 4122
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}` as NotificationEventId;
}

function toDescriptor(record: EnvironmentWithWallet): m1.EnvironmentDescriptor {
  const { env, wallet } = record;
  return {
    id: env.id,
    projectId: env.projectId,
    name: env.name,
    network: env.network,
    chainId: Number(env.chainId) as ChainId,
    confirmations: env.confirmations,
    explorerUrl: env.explorerUrl,
    watcherAutoStart: env.isWatcherAutoStart,
    walletAddress: (wallet?.address ?? null) as Address | null,
    walletId: (wallet?.id ?? null) as WalletId | null,
    walletGeneration: wallet?.generation ?? 0,
    connectionStatus: env.connectionStatus,
    deploymentRulesSummary: env.deployRuleSummary,
  };
}

function notFound(): Result<never> {
  return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
}

@Injectable()
export class EnvironmentReadFacade implements m1.EnvironmentReadService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: EnvironmentsRepository,
    @Inject(m1.RPC_CLIENT_FACTORY) private readonly rpcFactory: m1.RpcClientFactory,
    @Inject(m5.NOTIFICATION_SERVICE) private readonly notifications: m5.NotificationService,
  ) {}

  async getDescriptor(
    ctx: CallContext,
    environmentId: EnvironmentId,
  ): Promise<Result<m1.EnvironmentDescriptor>> {
    if (ctx.projectId === undefined) return notFound();
    const record = await this.db.withTransaction((tx) =>
      this.repo.findWithActiveWalletInTx(tx, environmentId),
    );
    if (!record || record.env.projectId !== ctx.projectId) {
      return notFound();
    }
    return ok(toDescriptor(record));
  }

  async listForProject(
    ctx: CallContext,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<m1.EnvironmentDescriptor>> {
    if (ctx.projectId === undefined || ctx.projectId !== projectId) {
      return [];
    }
    const records = await this.db.withTransaction((tx) =>
      this.repo.listWithActiveWalletByProjectInTx(tx, projectId),
    );
    return records.map(toDescriptor);
  }

  async getBalance(
    ctx: CallContext,
    environmentId: EnvironmentId,
  ): Promise<Result<m1.WalletBalance>> {
    if (ctx.projectId === undefined) return notFound();
    const record = await this.db.withTransaction((tx) =>
      this.repo.findWithActiveWalletInTx(tx, environmentId),
    );
    if (!record || record.env.projectId !== ctx.projectId) {
      return notFound();
    }
    if (!record.wallet) {
      return fail(
        "ineligible",
        "M1_WALLET_NOT_READY",
        "The deployer wallet is being created. Try again in a moment.",
      );
    }
    const { env, wallet } = record;
    const walletAddress = wallet.address as Address;

    // RPC call runs outside any open DB transaction (BE-12).
    const clientRes = await this.rpcFactory.clientFor(ctx, environmentId, "deploy");
    if (!clientRes.ok) return clientRes;
    const balanceWei = await clientRes.value.getBalance(walletAddress);
    const readAt = new Date();

    let lowBalanceFlagged = false;
    if (env.network === "sepolia") {
      if (balanceWei < BALANCE_LOW_THRESHOLD_WEI) {
        lowBalanceFlagged = true;
        if (wallet.balanceLowFlaggedAt === null) {
          await this.db.withTransaction(async (tx) => {
            const updated = await this.repo.setBalanceLowFlagInTx(tx, wallet.id, readAt);
            if (updated) {
              const eventId = notificationEventUuidV5(
                `wallet.balance_low:${environmentId}:${readAt.toISOString()}`,
              );
              await this.notifications.publishInTx(tx, ctx, {
                eventId,
                type: "wallet.balance_low",
                organizationId: ctx.organizationId,
                projectId: env.projectId,
                resource: { type: "environment", id: environmentId },
                hints: {},
                display: {
                  title: `Low deployer balance on ${env.name}`,
                  body: `Sepolia deployer wallet balance dropped below 0.02 ETH.`,
                },
                // ASSUMPTION: CallContext carries organizationId rather than orgSlug.
                link: links.environment(ctx.organizationId, env.projectId, environmentId),
                data: {
                  environmentId,
                  environmentName: env.name,
                  walletAddress,
                  balanceWei: balanceWei.toString() as WeiString,
                  thresholdWei: BALANCE_LOW_THRESHOLD_WEI.toString() as WeiString,
                },
              });
            }
          });
        }
      } else if (wallet.balanceLowFlaggedAt !== null) {
        await this.db.withTransaction((tx) => this.repo.clearBalanceLowFlagInTx(tx, wallet.id));
      }
    }

    return ok({
      environmentId,
      address: walletAddress,
      balanceWei,
      readAt: readAt.toISOString() as IsoUtcString,
      lowBalanceFlagged,
    });
  }
}
