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
};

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
