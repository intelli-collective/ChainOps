// Pure rules for the environments list and add screens (M1.6.F01, #177). No React, no network.
import type { EnvironmentConnectionStatus, Network } from "@chainops/contracts";
import type { ErrorMessageTable } from "#api/error-display";

/**
 * ASSUMPTION: this mirrors `SafeEnvironmentView` in
 * apps/api/src/modules/m1-pipeline/application/environments.service.ts. The generated api-client has
 * no response types for these routes, so the web parses them here. If the API shape changes, the
 * parser throws `UnreadableEnvironmentError` and the screen shows its error state.
 * The view carries no RPC URL, only `rpcUrlStored` (ADR-016, ticket "RPC URL never shown").
 */
export type EnvironmentView = {
  readonly id: string;
  readonly name: string;
  readonly network: Network;
  readonly chainId: string;
  readonly confirmations: number;
  readonly explorerUrl: string | null;
  readonly watcherAutoStart: boolean;
  readonly connectionStatus: EnvironmentConnectionStatus;
  readonly connectionCheckedAt: string | null;
  readonly deploymentRulesSummary: string;
  readonly walletAddress: string | null;
  readonly rpcUrlStored: boolean;
};

export class UnreadableEnvironmentError extends Error {
  constructor() {
    super("Unreadable environments response");
    this.name = "UnreadableEnvironmentError";
  }
}

const NETWORKS: readonly Network[] = ["local_hardhat", "sepolia"];
const STATUSES: readonly EnvironmentConnectionStatus[] = [
  "not_checked",
  "reachable",
  "unreachable",
  "wrong_chain",
];

export const networkLabels: Readonly<Record<Network, string>> = {
  local_hardhat: "Local Hardhat (built-in node)",
  sepolia: "Sepolia (Ethereum testnet)",
};

/** Fixed by the network (ADR-026 r11, M1 NETWORK_DEFAULTS); the form shows them read-only. */
export const networkDefaults: Readonly<
  Record<Network, { chainId: string; confirmations: number; rule: string }>
> = {
  local_hardhat: { chainId: "31337", confirmations: 1, rule: "Any passed run" },
  sepolia: { chainId: "11155111", confirmations: 2, rule: "Approved runs only" },
};

export const environmentMessages: ErrorMessageTable = {
  M1_ENVIRONMENT_RPC_URL_REJECTED: "This RPC address is not allowed.",
  M1_ENVIRONMENT_WRONG_CHAIN: "This RPC endpoint is on a different chain.",
  M1_ENVIRONMENT_NAME_TAKEN: "An environment with this name exists.",
  M1_RPC_TIMEOUT: "The network didn't answer in time.",
  M1_RPC_RATE_LIMITED: "The network provider is rate-limiting requests.",
  M1_RPC_UNREACHABLE: "The network endpoint is unreachable.",
  M1_RPC_ERROR: "The network returned an error.",
};

/** Text for a failed check line, by code (API-23). Unknown codes get the generic text. */
export function checkErrorMessage(code: string | null): string {
  const message =
    code !== null && Object.hasOwn(environmentMessages, code)
      ? (environmentMessages as Record<string, string>)[code]
      : undefined;
  return message ?? "The network returned an error.";
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  if (typeof value !== "string") throw new UnreadableEnvironmentError();
  return value;
}

function nullableText(value: unknown): string | null {
  return value === null ? null : text(value);
}

function parseEnvironment(value: unknown): EnvironmentView {
  if (!record(value)) throw new UnreadableEnvironmentError();
  const network = value["network"];
  const status = value["connectionStatus"];
  const confirmations = value["confirmations"];
  if (
    !NETWORKS.includes(network as Network) ||
    !STATUSES.includes(status as EnvironmentConnectionStatus) ||
    typeof confirmations !== "number" ||
    typeof value["watcherAutoStart"] !== "boolean" ||
    typeof value["rpcUrlStored"] !== "boolean"
  ) {
    throw new UnreadableEnvironmentError();
  }
  return {
    id: text(value["id"]),
    name: text(value["name"]),
    network: network as Network,
    chainId: text(value["chainId"]),
    confirmations,
    explorerUrl: nullableText(value["explorerUrl"]),
    watcherAutoStart: value["watcherAutoStart"],
    connectionStatus: status as EnvironmentConnectionStatus,
    connectionCheckedAt: nullableText(value["connectionCheckedAt"]),
    deploymentRulesSummary: text(value["deploymentRulesSummary"]),
    walletAddress: nullableText(value["walletAddress"]),
    rpcUrlStored: value["rpcUrlStored"],
  };
}

export function parseEnvironments(data: unknown): readonly EnvironmentView[] {
  if (!record(data) || !Array.isArray(data["items"])) throw new UnreadableEnvironmentError();
  return (data["items"] as unknown[]).map(parseEnvironment);
}

export type EditAccess = {
  readonly visibility: "shown" | "disabled" | "hidden";
  readonly reason: string | null;
};

/**
 * Reads `environment.edit` from the project permissions list (ADR-027 r5). Anything unreadable
 * counts as hidden: the API still refuses the call, so this only decides what is drawn.
 */
export function parseEditAccess(data: unknown): EditAccess {
  const hidden: EditAccess = { visibility: "hidden", reason: null };
  if (!record(data) || !Array.isArray(data["items"])) return hidden;
  const entry = (data["items"] as unknown[]).find(
    (item) => record(item) && item["action"] === "environment.edit",
  );
  if (!record(entry)) return hidden;
  const visibility = entry["visibility"];
  if (visibility !== "shown" && visibility !== "disabled") return hidden;
  const reason = entry["reason"];
  return {
    visibility,
    reason: record(reason) && typeof reason["message"] === "string" ? reason["message"] : null,
  };
}

export function shortAddress(address: string): string {
  return address.length > 12 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}

const checkedFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
});

/** "Oct 27, 10:05 UTC" (Figma 6290:40353). */
export function formatChecked(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : `${checkedFormat.format(date)} UTC`;
}

export type AddDraft = {
  readonly name: string;
  readonly network: Network;
  readonly rpcUrl: string;
  readonly explorerUrl: string;
  readonly watcherAutoStart: boolean;
};

export const emptyDraft: AddDraft = {
  name: "",
  network: "local_hardhat",
  rpcUrl: "",
  explorerUrl: "",
  watcherAutoStart: true,
};

const NAME_MAX = 80;
const URL_MAX = 2048;

function urlProblem(value: string, httpsOnly: boolean): string | undefined {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "Enter a full address starting with https://.";
  }
  if (url.protocol === "https:") return undefined;
  if (url.protocol === "http:" && !httpsOnly) return undefined;
  return httpsOnly
    ? "The address must start with https://."
    : "Use an http:// or https:// address.";
}

/**
 * Checks the shape only. M1 owns the real rules (SSRF guard, chain ID probe), and its answers are
 * shown by code (M1_ENVIRONMENT_RPC_URL_REJECTED, M1_ENVIRONMENT_WRONG_CHAIN).
 */
export function validateDraft(draft: AddDraft): Readonly<Partial<Record<keyof AddDraft, string>>> {
  const errors: Partial<Record<keyof AddDraft, string>> = {};
  const name = draft.name.trim();
  if (!name) errors.name = "Enter a name.";
  else if (name.length > NAME_MAX) errors.name = `Use at most ${NAME_MAX} characters.`;
  const sepolia = draft.network === "sepolia";
  const rpc = draft.rpcUrl.trim();
  if (sepolia) {
    if (!rpc) errors.rpcUrl = "Enter the RPC URL.";
    else if (rpc.length > URL_MAX) errors.rpcUrl = `Use at most ${URL_MAX} characters.`;
    else {
      const problem = urlProblem(rpc, true);
      if (problem) errors.rpcUrl = problem;
    }
  }
  const explorer = draft.explorerUrl.trim();
  if (explorer) {
    if (explorer.length > 512) errors.explorerUrl = "Use at most 512 characters.";
    else {
      const problem = urlProblem(explorer, sepolia);
      if (problem) errors.explorerUrl = problem;
    }
  }
  return errors;
}

export type CreateEnvironmentRequest = {
  name: string;
  network: Network;
  rpcUrl?: string;
  explorerUrl?: string;
  watcherAutoStart: boolean;
};

/** Local Hardhat has no RPC URL to send: the node address is fixed by the stack (ADR-016 r1.4). */
export function toRequest(draft: AddDraft): CreateEnvironmentRequest {
  const explorer = draft.explorerUrl.trim();
  return {
    name: draft.name.trim(),
    network: draft.network,
    ...(draft.network === "sepolia" ? { rpcUrl: draft.rpcUrl.trim() } : {}),
    ...(explorer ? { explorerUrl: explorer } : {}),
    watcherAutoStart: draft.watcherAutoStart,
  };
}

// ---- Edit, test connection, balance (#201) ----

export type CheckLine = {
  readonly ok: boolean;
  /** False when an earlier check failed, so this one was not tried. */
  readonly ran: boolean;
  readonly value: string | null;
  readonly errorCode: string | null;
};

/**
 * ASSUMPTION: mirrors `ConnectionTestResult` in the M1 environments service (the generated client has
 * no response types). Unreadable data throws `UnreadableEnvironmentError`. It carries no RPC URL.
 */
export type ConnectionTestView = {
  readonly status: EnvironmentConnectionStatus;
  readonly checkedAt: string;
  readonly checks: {
    readonly chainId: CheckLine;
    readonly latestBlock: CheckLine;
    readonly walletBalance: CheckLine;
  };
};

function parseCheck(value: unknown): CheckLine {
  if (!record(value) || typeof value["ok"] !== "boolean" || typeof value["ran"] !== "boolean") {
    throw new UnreadableEnvironmentError();
  }
  const code = value["errorCode"];
  const val = value["value"];
  return {
    ok: value["ok"],
    ran: value["ran"],
    value: typeof val === "string" ? val : null,
    errorCode: typeof code === "string" ? code : null,
  };
}

export function parseConnectionTest(data: unknown): ConnectionTestView {
  if (!record(data) || !record(data["checks"])) throw new UnreadableEnvironmentError();
  const status = data["status"];
  if (!STATUSES.includes(status as EnvironmentConnectionStatus)) {
    throw new UnreadableEnvironmentError();
  }
  const checks = data["checks"];
  return {
    status: status as EnvironmentConnectionStatus,
    checkedAt: text(data["checkedAt"]),
    checks: {
      chainId: parseCheck(checks["chainId"]),
      latestBlock: parseCheck(checks["latestBlock"]),
      walletBalance: parseCheck(checks["walletBalance"]),
    },
  };
}

export type BalanceReading = {
  /** Wei as a decimal string; never a JS number (R10). */
  readonly balanceWei: string;
  readonly readAt: string;
  readonly lowBalanceFlagged: boolean;
};

export function parseBalance(data: unknown): BalanceReading {
  if (!record(data) || typeof data["lowBalanceFlagged"] !== "boolean") {
    throw new UnreadableEnvironmentError();
  }
  const wei = text(data["balanceWei"]);
  if (!/^\d+$/.test(wei)) throw new UnreadableEnvironmentError();
  return {
    balanceWei: wei,
    readAt: text(data["readAt"]),
    lowBalanceFlagged: data["lowBalanceFlagged"],
  };
}

/** Wei to ETH text with at most 4 decimals, rounded down: "420000000000000000" -> "0.42". BigInt only. */
export function formatEth(wei: string): string {
  const value = BigInt(wei);
  const whole = value / 10n ** 18n;
  const fraction = (value % 10n ** 18n).toString().padStart(18, "0").slice(0, 4).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

export type EditDraft = {
  readonly name: string;
  /** Empty means "keep the saved URL". The saved URL is never loaded into the form. */
  readonly rpcUrl: string;
  readonly explorerUrl: string;
  readonly watcherAutoStart: boolean;
};

export function draftFromEnvironment(environment: EnvironmentView): EditDraft {
  return {
    name: environment.name,
    rpcUrl: "",
    explorerUrl: environment.explorerUrl ?? "",
    watcherAutoStart: environment.watcherAutoStart,
  };
}

export function validateEditDraft(
  draft: EditDraft,
  network: Network,
): Readonly<Partial<Record<keyof EditDraft, string>>> {
  const errors: Partial<Record<keyof EditDraft, string>> = {};
  const found = validateDraft({
    name: draft.name,
    network,
    // A blank Sepolia URL is allowed on edit: it keeps the saved one.
    rpcUrl: draft.rpcUrl.trim() ? draft.rpcUrl : "https://keep.invalid",
    explorerUrl: draft.explorerUrl,
    watcherAutoStart: draft.watcherAutoStart,
  });
  if (found.name) errors.name = found.name;
  if (found.rpcUrl) errors.rpcUrl = found.rpcUrl;
  if (found.explorerUrl) errors.explorerUrl = found.explorerUrl;
  return errors;
}

export type UpdateEnvironmentRequest = {
  name?: string;
  rpcUrl?: string;
  explorerUrl?: string | null;
  watcherAutoStart?: boolean;
};

/**
 * Sends only what changed. Network and chain ID are never sent (fixed after creation), and Local
 * never sends an RPC URL. Clearing the explorer sends null.
 */
export function toUpdateRequest(
  draft: EditDraft,
  environment: EnvironmentView,
): UpdateEnvironmentRequest {
  const request: UpdateEnvironmentRequest = {};
  const name = draft.name.trim();
  if (name !== environment.name) request.name = name;
  const rpc = draft.rpcUrl.trim();
  if (environment.network === "sepolia" && rpc) request.rpcUrl = rpc;
  const explorer = draft.explorerUrl.trim();
  if (explorer !== (environment.explorerUrl ?? "")) request.explorerUrl = explorer || null;
  if (draft.watcherAutoStart !== environment.watcherAutoStart) {
    request.watcherAutoStart = draft.watcherAutoStart;
  }
  return request;
}
