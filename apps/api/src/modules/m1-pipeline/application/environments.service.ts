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
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { DatabaseService } from "../../../platform/db/database.service.js";
import { ForbiddenError, UnavailableError } from "../../../platform/errors/platform.error.js";
import { fail, ok } from "../../../platform/errors/result.js";
import { DataEncryptionService } from "../infra/crypto/envelope-encryption.js";
import {
  type DeployerWalletRow,
  type EnvironmentRow,
  EnvironmentsRepository,
} from "../infra/environments.repository.js";
import { deployerWallets } from "../infra/tables/deployer-wallets.table.js";

const TABLE_NAME = "pipeline.environments";
const RPC_TIMEOUT_MS = 10_000;
/** Hardhat's well-known dev account #0 (public, not a secret). Local uses it with no stored key (ADR-016 r1.4). */
const HARDHAT_ACCOUNT_0 = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const MAX_RPC_RESPONSE_BYTES = 1024 * 1024; // 1 MiB (ADR-021 r6.3)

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
  readChainId(rpcUrl: string, timeoutMs?: number): Promise<bigint>;
}

export const CHAIN_ID_PROBE: unique symbol = Symbol.for("chainops.m1.CHAIN_ID_PROBE");

export type DnsLookup = (hostname: string) => Promise<ReadonlyArray<{ readonly address: string }>>;

export const DNS_LOOKUP: unique symbol = Symbol.for("chainops.m1.DNS_LOOKUP");

async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  const contentLength = response.headers.get("content-length");
  if (contentLength !== null && Number(contentLength) > maxBytes) {
    throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
  }
  if (!response.body) {
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > maxBytes) {
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
    return text;
  }
  const reader = response.body.getReader() as {
    read: () => Promise<{ done: boolean; value?: Uint8Array }>;
    cancel: () => Promise<void>;
  };
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** One JSON-RPC call with the ADR-021 r6 transport rules (no redirects, 1 MiB cap, timeout). */
async function jsonRpcResult(
  rpcUrl: string,
  method: string,
  params: ReadonlyArray<unknown>,
  timeoutMs: number,
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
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
    const raw = await readLimitedText(response, MAX_RPC_RESPONSE_BYTES);
    body = JSON.parse(raw) as typeof body;
  } catch (error) {
    if (error instanceof UnavailableError) throw error;
    throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
  }
  if (body.error || typeof body.result !== "string") {
    throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
  }
  return body.result;
}

function parseHexBigInt(value: string): bigint {
  try {
    return BigInt(value);
  } catch {
    throw new UnavailableError("rpc", { code: "M1_RPC_ERROR" });
  }
}

@Injectable()
export class FetchChainIdProbe implements ChainIdProbe {
  async readChainId(rpcUrl: string, timeoutMs: number = RPC_TIMEOUT_MS): Promise<bigint> {
    return parseHexBigInt(await jsonRpcResult(rpcUrl, "eth_chainId", [], timeoutMs));
  }
}

/** Extra reads for "Test connection" (LATER-M1-013). Separate from the chain probe so existing fakes keep working. */
export interface RpcInspector {
  readBlockNumber(rpcUrl: string, timeoutMs: number): Promise<bigint>;
  readBalance(rpcUrl: string, address: string, timeoutMs: number): Promise<bigint>;
}

export const RPC_INSPECTOR: unique symbol = Symbol.for("chainops.m1.RPC_INSPECTOR");

@Injectable()
export class FetchRpcInspector implements RpcInspector {
  async readBlockNumber(rpcUrl: string, timeoutMs: number): Promise<bigint> {
    return parseHexBigInt(await jsonRpcResult(rpcUrl, "eth_blockNumber", [], timeoutMs));
  }
  async readBalance(rpcUrl: string, address: string, timeoutMs: number): Promise<bigint> {
    return parseHexBigInt(
      await jsonRpcResult(rpcUrl, "eth_getBalance", [address, "latest"], timeoutMs),
    );
  }
}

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
  readonly connectionCheckedAt: string | null;
  readonly deploymentRulesSummary: string;
  /** Active deployer address, or null while the worker is still generating the Sepolia key. */
  readonly walletAddress: string | null;
  /** True when an encrypted RPC URL is stored. The URL itself is never returned (ADR-016, T-M1-029). */
  readonly rpcUrlStored: boolean;
  readonly createdAt: string;
}

function isBlockedIpv4Octets(a: number, b: number): boolean {
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return true; // link-local & cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a >= 224) return true; // multicast & reserved
  return false;
}

function parseIpv6Groups(raw: string): number[] | undefined {
  const addr = raw.split("%")[0]?.toLowerCase() ?? "";
  let head = addr;
  let embeddedV4: [number, number, number, number] | undefined;
  const lastColon = addr.lastIndexOf(":");
  const tail = lastColon >= 0 ? addr.slice(lastColon + 1) : "";
  if (tail.includes(".")) {
    const octets = tail.split(".").map(Number);
    if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return undefined;
    }
    embeddedV4 = [octets[0]!, octets[1]!, octets[2]!, octets[3]!];
    head = addr.slice(0, lastColon + 1) + "0:0";
  }
  const halves = head.split("::");
  if (halves.length > 2) return undefined;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && missing !== 0) return undefined;
  if (halves.length === 2 && missing < 1) return undefined;
  const parts = [...left, ...Array<string>(missing).fill("0"), ...right];
  const groups = parts.map((p) => Number.parseInt(p, 16));
  if (groups.some((g) => Number.isNaN(g) || g < 0 || g > 0xffff)) return undefined;
  if (embeddedV4) {
    groups[6] = (embeddedV4[0] << 8) | embeddedV4[1];
    groups[7] = (embeddedV4[2] << 8) | embeddedV4[3];
  }
  return groups;
}

export function isBlockedIp(rawIp: string): boolean {
  const host =
    rawIp
      .replace(/^\[|\]$/g, "")
      .split("%")[0]
      ?.toLowerCase() ?? "";
  const version = isIP(host);
  if (version === 4) {
    const [a, b] = host.split(".").map(Number);
    return a !== undefined && b !== undefined && isBlockedIpv4Octets(a, b);
  }
  if (version === 6) {
    const g = parseIpv6Groups(host);
    if (!g) return true;
    const isAllZeroPrefix = g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0;
    // ::/128 and ::1/128
    if (isAllZeroPrefix && g[5] === 0 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    // IPv4-mapped (::ffff:0:0/96), IPv4-compatible (::/96), NAT64 (64:ff9b::/96)
    const isV4Embedded =
      (isAllZeroPrefix && (g[5] === 0xffff || g[5] === 0)) ||
      (g[0] === 0x0064 && g[1] === 0xff9b && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0);
    if (isV4Embedded) {
      return isBlockedIpv4Octets((g[6]! >> 8) & 0xff, g[6]! & 0xff);
    }
    if ((g[0]! & 0xfe00) === 0xfc00) return true; // ULA fc00::/7
    if ((g[0]! & 0xffc0) === 0xfe80) return true; // link-local fe80::/10
    if ((g[0]! & 0xff00) === 0xff00) return true; // multicast ff00::/8
    return false;
  }
  return false;
}

export async function isAllowedSepoliaRpcUrl(
  rawUrl: string,
  allowPrivateRpc: boolean,
  dnsLookup: DnsLookup,
): Promise<boolean> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return false;
  }
  if (parsed.protocol !== "https:") return false;
  if (allowPrivateRpc) return true;

  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) {
    return false;
  }
  if (isIP(host) !== 0) {
    return !isBlockedIp(host);
  }
  let records: ReadonlyArray<{ readonly address: string }>;
  try {
    records = await dnsLookup(host);
  } catch {
    throw new UnavailableError("rpc", { code: "M1_RPC_UNREACHABLE" });
  }
  if (records.length === 0) return false;
  return records.every((record) => !isBlockedIp(record.address));
}

function toSafeView(row: EnvironmentRow, wallet?: DeployerWalletRow): SafeEnvironmentView {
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
    connectionCheckedAt: row.connectionCheckedAt?.toISOString() ?? null,
    deploymentRulesSummary: row.deployRuleSummary,
    walletAddress: wallet?.address ?? null,
    rpcUrlStored: row.rpcUrlCiphertext !== null,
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
    @Inject(m1.QUEUE_SERVICE) private readonly queue: m1.QueueService,
    @Optional()
    @Inject(CHAIN_ID_PROBE)
    private readonly chainIdProbe: ChainIdProbe = new FetchChainIdProbe(),
    @Optional()
    @Inject(DNS_LOOKUP)
    private readonly dnsLookup: DnsLookup = (hostname) => lookup(hostname, { all: true }),
    @Optional()
    @Inject(RPC_INSPECTOR)
    private readonly inspector: RpcInspector = new FetchRpcInspector(),
  ) {}

  /** Resolve the URL to call. Sepolia re-checks the SSRF rules because DNS can change after save. */
  private async resolveRpcUrl(env: EnvironmentRow): Promise<string | undefined> {
    if (env.network === "local_hardhat") {
      return this.config.getOrThrow<string>("CHAINOPS_LOCAL_RPC_URL");
    }
    if (!env.rpcUrlCiphertext) return undefined;
    const url = this.crypto.decrypt(
      "rpc-url",
      { table: TABLE_NAME, column: "rpc_url_ciphertext", rowId: env.id },
      env.rpcUrlCiphertext,
    );
    const allowPrivate = this.config.get<boolean>("CHAINOPS_ALLOW_PRIVATE_RPC") ?? false;
    try {
      return (await isAllowedSepoliaRpcUrl(url, allowPrivate, this.dnsLookup)) ? url : undefined;
    } catch {
      return undefined;
    }
  }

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
      const actualChainId = await this.chainIdProbe.readChainId(input.rpcUrl);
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
    const rpcUrl = await this.resolveRpcUrl(env);
    let chainId: ConnectionCheck;
    let latestBlock = skipped;
    let walletBalance = skipped;
    let status: EnvironmentRow["connectionStatus"] = "unreachable";
    if (rpcUrl === undefined) {
      chainId = { ok: false, ran: true, value: null, errorCode: "M1_RPC_UNREACHABLE" };
    } else {
      chainId = await attempt(() =>
        this.chainIdProbe.readChainId(rpcUrl, TEST_CONNECTION_TIMEOUT_MS),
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
          attempt(() => this.inspector.readBlockNumber(rpcUrl, TEST_CONNECTION_TIMEOUT_MS)),
          wallet
            ? attempt(() =>
                this.inspector.readBalance(rpcUrl, wallet.address, TEST_CONNECTION_TIMEOUT_MS),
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
