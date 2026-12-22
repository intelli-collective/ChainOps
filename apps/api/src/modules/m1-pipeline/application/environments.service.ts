// Environment creation with ADR-016 RPC URL encryption, ADR-026 r11 chain-ID check, and audit.
import { Inject, Injectable, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type CallContext,
  type ChainId,
  type EnvironmentId,
  m1,
  m5,
  type Network,
  type OrganizationId,
  type ProjectId,
  type Result,
} from "@chainops/contracts";
import { randomUUID } from "node:crypto";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { NETWORK_DEFAULTS } from "../domain/network-defaults.js";
import { CHAIN_ID_PROBE, type ChainIdProbe, FetchChainIdProbe } from "../infra/rpc/rpc-probes.js";
import {
  DNS_LOOKUP,
  type DnsLookup,
  isAllowedSepoliaRpcUrl,
  rpcPolicyFor,
  systemDnsLookup,
} from "../infra/rpc/rpc-url-policy.js";
import { toSafeView, type SafeEnvironmentView } from "./environment-view.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { EnvironmentsRepository } from "../infra/environments.repository.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";

const TABLE_NAME = "pipeline.environments";
/** Hardhat's well-known dev account #0 (public, not a secret). Local uses it with no stored key (ADR-016 r1.4). */
const HARDHAT_ACCOUNT_0 = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";

export interface CreateEnvironmentInput {
  readonly name: string;
  readonly network: Network;
  readonly rpcUrl?: string;
  readonly explorerUrl?: string | null;
  readonly watcherAutoStart?: boolean;
}

export interface UpdateEnvironmentInput {
  readonly name?: string;
  readonly rpcUrl?: string;
  readonly explorerUrl?: string | null;
  readonly watcherAutoStart?: boolean;
}

export type { SafeEnvironmentView };

@Injectable()
export class EnvironmentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: EnvironmentsRepository,
    private readonly crypto: DataEncryptionService,
    private readonly config: ConfigService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Optional()
    @Inject(CHAIN_ID_PROBE)
    private readonly chainIdProbe: ChainIdProbe = new FetchChainIdProbe(),
    @Optional()
    @Inject(DNS_LOOKUP)
    private readonly dnsLookup: DnsLookup = systemDnsLookup,
  ) {}

  async updateEnvironment(
    ctx: CallContext,
    organizationId: OrganizationId,
    projectId: ProjectId,
    environmentId: EnvironmentId,
    input: UpdateEnvironmentInput,
  ): Promise<Result<SafeEnvironmentView>> {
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
    const spec = NETWORK_DEFAULTS[env.network];

    // LATER-M1-015 (ASSUMPTION): network and chain ID are fixed after creation; Local URL is fixed.
    if (input.rpcUrl !== undefined && env.network === "local_hardhat") {
      return fail(
        "invalidInput",
        "M1_ENVIRONMENT_RPC_URL_REJECTED",
        "This RPC address is not allowed.",
      );
    }
    if (
      env.network === "sepolia" &&
      input.explorerUrl &&
      !input.explorerUrl.startsWith("https://")
    ) {
      return fail(
        "invalidInput",
        "PLATFORM_VALIDATION_FAILED",
        "Sepolia explorer URL must use https.",
      );
    }

    let rpcUrlCiphertext: string | undefined;
    if (input.rpcUrl !== undefined) {
      const allowPrivate = this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false;
      if (!(await isAllowedSepoliaRpcUrl(input.rpcUrl, allowPrivate, this.dnsLookup))) {
        return fail(
          "invalidInput",
          "M1_ENVIRONMENT_RPC_URL_REJECTED",
          "This RPC address is not allowed.",
        );
      }
      // Network call runs outside any DB transaction (BE-12).
      const actualChainId = await this.chainIdProbe.readChainId(
        input.rpcUrl,
        undefined,
        rpcPolicyFor(env.network, allowPrivate),
      );
      if (actualChainId !== spec.chainId) {
        return fail(
          "ineligible",
          "M1_ENVIRONMENT_WRONG_CHAIN",
          "This RPC endpoint is on a different chain.",
        );
      }
      rpcUrlCiphertext = this.crypto.encrypt(
        "rpc-url",
        { table: TABLE_NAME, column: "rpc_url_ciphertext", rowId: env.id },
        input.rpcUrl,
      );
    }

    const changedFields: string[] = [];
    if (input.name !== undefined && input.name !== env.name) changedFields.push("name");
    if (rpcUrlCiphertext !== undefined) changedFields.push("rpcUrl");
    if (input.explorerUrl !== undefined && input.explorerUrl !== env.explorerUrl) {
      changedFields.push("explorerUrl");
    }
    if (input.watcherAutoStart !== undefined && input.watcherAutoStart !== env.isWatcherAutoStart) {
      changedFields.push("watcherAutoStart");
    }
    if (changedFields.length === 0) return ok(toSafeView(env, wallet));

    const result = await this.db.withTransaction(async (tx) => {
      const updated = await this.repo.updateInTx(tx, projectId, environmentId, {
        ...(changedFields.includes("name") ? { name: input.name! } : {}),
        ...(rpcUrlCiphertext !== undefined
          ? {
              rpcUrlCiphertext,
              connectionStatus: "reachable" as const,
              connectionCheckedAt: new Date(),
            }
          : {}),
        ...(changedFields.includes("explorerUrl")
          ? { explorerUrl: input.explorerUrl ?? null }
          : {}),
        ...(changedFields.includes("watcherAutoStart")
          ? { isWatcherAutoStart: input.watcherAutoStart! }
          : {}),
      });
      if (updated === undefined || updated === "name_taken") return updated;
      await this.audit.recordInTx(tx, ctx, {
        action: "m1.environment.changed",
        resource: { type: "environment", id: environmentId },
        organizationId,
        projectId,
        details: { environmentId, changedFields }, // field names only, never values (Jobs-and-Events #7)
        detailsSchemaVersion: 1,
      });
      return updated;
    });
    if (result === undefined)
      return fail("notFound", "PLATFORM_NOT_FOUND", "Environment not found.");
    if (result === "name_taken") {
      return fail("conflict", "M1_ENVIRONMENT_NAME_TAKEN", "An environment with this name exists.");
    }
    return ok(toSafeView(result, wallet));
  }

  /** Project environments for the list screen. Reads need `project.view` (Permission-Catalogue #10). */
  async listEnvironments(
    ctx: CallContext,
    organizationId: OrganizationId,
    projectId: ProjectId,
  ): Promise<ReadonlyArray<SafeEnvironmentView>> {
    await this.permissions.assertCan(ctx, "project.view", {
      type: "project",
      id: projectId,
      organizationId,
      projectId,
    });
    const records = await this.db.withTransaction((tx) =>
      this.repo.listWithActiveWalletByProjectInTx(tx, projectId),
    );
    return records.map(({ env, wallet }) => toSafeView(env, wallet));
  }

  async createEnvironment(
    ctx: CallContext,
    organizationId: OrganizationId,
    projectId: ProjectId,
    input: CreateEnvironmentInput,
  ): Promise<Result<SafeEnvironmentView>> {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
    const actorUserId = ctx.actor.userId;
    await this.permissions.assertCan(ctx, "environment.edit", {
      type: "environment",
      id: projectId,
      organizationId,
      projectId,
    });

    const spec = NETWORK_DEFAULTS[input.network];
    let targetRpcUrl: string;
    if (input.network === "local_hardhat") {
      targetRpcUrl = this.config.getOrThrow<string>("CHAINOPS_LOCAL_RPC_URL");
    } else {
      const allowPrivate = this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false;
      if (
        !input.rpcUrl ||
        !(await isAllowedSepoliaRpcUrl(input.rpcUrl, allowPrivate, this.dnsLookup))
      ) {
        return fail(
          "invalidInput",
          "M1_ENVIRONMENT_RPC_URL_REJECTED",
          "This RPC address is not allowed.",
        );
      }
      targetRpcUrl = input.rpcUrl;
    }

    // Network call runs outside any DB transaction (BE-12).
    const actualChainId = await this.chainIdProbe.readChainId(
      targetRpcUrl,
      undefined,
      rpcPolicyFor(input.network, this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false),
    );
    if (actualChainId !== spec.chainId) {
      return fail(
        "ineligible",
        "M1_ENVIRONMENT_WRONG_CHAIN",
        "This RPC endpoint is on a different chain.",
      );
    }

    const rowId = randomUUID() as EnvironmentId;
    const rpcUrlCiphertext =
      input.network === "sepolia"
        ? this.crypto.encrypt(
            "rpc-url",
            { table: TABLE_NAME, column: "rpc_url_ciphertext", rowId },
            targetRpcUrl,
          )
        : null;

    const inserted = await this.db.withTransaction(async (tx) => {
      const row = await this.repo.insertInTx(tx, {
        id: rowId,
        projectId,
        name: input.name,
        network: input.network,
        chainId: spec.chainId,
        rpcUrlCiphertext,
        explorerUrl: input.explorerUrl ?? null,
        confirmations: spec.confirmations,
        deployRuleSummary: spec.rule,
        isWatcherAutoStart: input.watcherAutoStart ?? true,
        connectionStatus: "reachable",
        connectionCheckedAt: new Date(),
        createdByUserId: actorUserId,
      });
      if (!row) return undefined;

      await this.audit.recordInTx(tx, ctx, {
        action: "m1.environment.created",
        resource: { type: "environment", id: row.id },
        organizationId,
        projectId,
        details: {
          environmentId: row.id,
          name: row.name,
          network: row.network,
          chainId: Number(row.chainId) as ChainId,
        },
        detailsSchemaVersion: 1,
      });
      if (input.network === "sepolia") {
        // ADR-016 r1.4: the worker generates the key; same transaction as the environment row (R11).
        // ASSUMPTION: the actor is the system component `m1.wallet-generator`, the one component
        // Permission-Catalogue allows for `system.wallet.generate`. Jobs-and-Events lists the actor
        // as "user (PM)"; if the M1 owner picks that, only this envelope changes.
        await this.queue.sendInTx(tx, "m1.generate-wallet", {
          v: 1,
          correlationId: ctx.correlationId,
          actor: { kind: "system", component: "m1.wallet-generator" },
          orgId: organizationId,
          projectId,
          environmentId: row.id,
          walletGeneration: 1,
          cause: "environment_created",
        });
      } else {
        // Local Hardhat uses account #0 with no stored key, so no job (ADR-016 r1.4; T-21 `builtin`).
        await tx.insert(deployerWallets).values({
          environmentId: row.id,
          projectId,
          address: HARDHAT_ACCOUNT_0,
          generation: 1,
          keySource: "builtin",
          privateKeyCiphertext: null,
          status: "active",
        });
      }
      return row;
    });

    if (!inserted) {
      return fail("conflict", "M1_ENVIRONMENT_NAME_TAKEN", "An environment with this name exists.");
    }

    return ok(toSafeView(inserted));
  }
}
