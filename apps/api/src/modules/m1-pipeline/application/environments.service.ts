// Environment creation with ADR-016 RPC URL encryption, ADR-026 r11 chain-ID check, and audit.
import { Inject, Injectable, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  type CallContext,
  type ChainId,
  type EnvironmentId,
  m5,
  type Network,
  type OrganizationId,
  type ProjectId,
  type Result,
} from "@chainops/contracts";
import { randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import { type EnvironmentRow, EnvironmentsRepository } from "../infra/environments.repository.js";

const TABLE_NAME = "pipeline.environments";
const RPC_TIMEOUT_MS = 10_000;

const NETWORK_DEFAULTS: Readonly<
  Record<
    Network,
    { readonly chainId: bigint; readonly confirmations: number; readonly rule: string }
  >
> = {
  local_hardhat: {
    chainId: 31337n,
    confirmations: 1,
    rule: "System or human approval on the run",
  },
  sepolia: {
    chainId: 11155111n,
    confirmations: 2,
    rule: "Human approval required on the run",
  },
};

export interface ChainIdProbe {
  readChainId(rpcUrl: string): Promise<bigint>;
}

export const CHAIN_ID_PROBE: unique symbol = Symbol.for("chainops.m1.CHAIN_ID_PROBE");

@Injectable()
export class FetchChainIdProbe implements ChainIdProbe {
  async readChainId(rpcUrl: string): Promise<bigint> {
    let response: Response;
    try {
      response = await fetch(rpcUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
        signal: AbortSignal.timeout(RPC_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof Error && error.name === "TimeoutError") {
        throw new UnavailableError("rpc", { code: "M1_RPC_TIMEOUT" });
      }
      throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
    }
    if (response.status === 429) {
      throw new UnavailableError("rpc", { code: "M1_RPC_RATE_LIMITED" });
    }
    if (!response.ok) {
      throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
    }
    let body: { result?: unknown; error?: unknown };
    try {
      body = (await response.json()) as typeof body;
    } catch {
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
    if (body.error || typeof body.result !== "string") {
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
    try {
      return BigInt(body.result);
    } catch {
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
  }
}

export interface CreateEnvironmentInput {
  readonly name: string;
  readonly network: Network;
  readonly rpcUrl?: string;
  readonly explorerUrl?: string | null;
  readonly watcherAutoStart?: boolean;
}

export interface SafeEnvironmentView {
  readonly id: EnvironmentId;
  readonly projectId: ProjectId;
  readonly name: string;
  readonly network: Network;
  readonly chainId: string;
  readonly confirmations: number;
  readonly explorerUrl: string | null;
  readonly watcherAutoStart: boolean;
  readonly connectionStatus: EnvironmentRow["connectionStatus"];
  readonly deploymentRulesSummary: string;
  readonly createdAt: string;
}

function isPrivateOrMetadataHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === "localhost" || lower.endsWith(".localhost") || lower.endsWith(".local")) {
    return true;
  }
  const ipVersion = isIP(lower);
  if (ipVersion === 4) {
    const octets = lower.split(".").map(Number);
    const [a, b] = octets;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b !== undefined && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  if (ipVersion === 6) {
    return (
      lower === "::1" ||
      lower === "::" ||
      lower.startsWith("fe80:") ||
      lower.startsWith("fc") ||
      lower.startsWith("fd")
    );
  }
  return false;
}

function isAllowedSepoliaRpcUrl(rawUrl: string, allowPrivateRpc: boolean): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (!allowPrivateRpc && isPrivateOrMetadataHost(parsed.hostname)) return false;
  return true;
}

function toSafeView(row: EnvironmentRow): SafeEnvironmentView {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    network: row.network,
    chainId: String(row.chainId),
    confirmations: row.confirmations,
    explorerUrl: row.explorerUrl,
    watcherAutoStart: row.isWatcherAutoStart,
    connectionStatus: row.connectionStatus,
    deploymentRulesSummary: row.deployRuleSummary,
    createdAt: row.createdAt.toISOString(),
  };
}

@Injectable()
export class EnvironmentsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly repo: EnvironmentsRepository,
    private readonly crypto: DataEncryptionService,
    private readonly config: ConfigService,
    @Inject(m5.PERMISSION_SERVICE) private readonly permissions: m5.PermissionService,
    @Inject(m5.AUDIT_SERVICE) private readonly audit: m5.AuditService,
    @Optional()
    @Inject(CHAIN_ID_PROBE)
    private readonly chainIdProbe: ChainIdProbe = new FetchChainIdProbe(),
  ) {}

  async createEnvironment(
    ctx: CallContext,
    organizationId: OrganizationId,
    projectId: ProjectId,
    input: CreateEnvironmentInput,
  ): Promise<Result<SafeEnvironmentView>> {
    if (ctx.actor.kind !== "user") {
      throw new ForbiddenError("ROLE_INSUFFICIENT");
    }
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
      if (!input.rpcUrl || !isAllowedSepoliaRpcUrl(input.rpcUrl, allowPrivate)) {
        return fail(
          "invalidInput",
          "M1_ENVIRONMENT_RPC_URL_REJECTED",
          "This RPC address is not allowed.",
        );
      }
      targetRpcUrl = input.rpcUrl;
    }

    // Network call runs outside any DB transaction (BE-12).
    const actualChainId = await this.chainIdProbe.readChainId(targetRpcUrl);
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
        createdByUserId: ctx.actor.kind === "user" ? ctx.actor.userId : ("" as never),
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
      return row;
    });

    if (!inserted) {
      return fail("conflict", "M1_ENVIRONMENT_NAME_TAKEN", "An environment with this name exists.");
    }

    return ok(toSafeView(inserted));
  }
}
