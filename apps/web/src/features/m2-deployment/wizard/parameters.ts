// Pure rules for the Parameters and Review steps of the Deploy Wizard (F-09, #212, #229).
// Nothing here talks to the network. The server stays the authority: these checks only give a
// fast field error before the request (ADR-021 r3.2); the preflight repeats every check.
import type { PreflightReason } from "@chainops/contracts";
import type { ErrorMessageTable } from "#api/error-display";
import { formatEth } from "#format/eth-wei";

// ASSUMPTION: 60 s estimate staleness window until LATER-M2-005 decides the limit.
export const ESTIMATE_STALE_MS = 60_000;

export interface ConstructorInput {
  readonly name: string;
  readonly type: string;
}

export interface ConstructorInfo {
  readonly artifactId: string;
  readonly contractName: string;
  readonly payable: boolean;
  readonly inputs: ReadonlyArray<ConstructorInput>;
}

export interface PreflightAnswer {
  readonly gasLimit: string;
  readonly maxFeePerGasWei: string;
  readonly maxCostWei: string;
  readonly balanceWei: string;
  readonly balanceAfterWei: string;
}

export interface PreflightReasonView {
  readonly code: string;
  readonly message: string;
}

export type ParsedArgument =
  { readonly ok: true; readonly value: unknown } | { readonly ok: false; readonly message: string };

const MAX_ARGUMENT_LENGTH = 10_000;

const bad = (message: string): ParsedArgument => ({ ok: false, message });

/** The widest number an `intN` / `uintN` type holds, as bounds. */
function intBounds(type: string): { readonly min: bigint; readonly max: bigint } | null {
  const match = /^(u?)int(\d*)$/.exec(type);
  if (!match) return null;
  const bits = BigInt(match[2] ? Number(match[2]) : 256);
  if (bits < 8n || bits > 256n || bits % 8n !== 0n) return null;
  return match[1]
    ? { min: 0n, max: 2n ** bits - 1n }
    : { min: -(2n ** (bits - 1n)), max: 2n ** (bits - 1n) - 1n };
}

/** Turns what the user typed into the value sent to the server, or a field message. */
export function parseArgument(type: string, raw: string): ParsedArgument {
  const text = raw.trim();
  if (text.length > MAX_ARGUMENT_LENGTH) return bad("This value is too long.");
  if (type === "string") return raw.length === 0 ? bad("Required.") : { ok: true, value: raw };
  if (text.length === 0) return bad("Required.");

  if (type === "address") {
    return /^0x[0-9a-fA-F]{40}$/.test(text)
      ? { ok: true, value: text }
      : bad("Enter a valid 42-character Ethereum address.");
  }
  if (type === "bool") {
    if (text === "true") return { ok: true, value: true };
    if (text === "false") return { ok: true, value: false };
    return bad("Enter true or false.");
  }
  const bounds = intBounds(type);
  if (bounds) {
    if (!/^-?\d+$/.test(text)) return bad("Enter a whole number.");
    const value = BigInt(text);
    if (value < bounds.min || value > bounds.max) {
      return bad(`Enter a number from ${bounds.min} to ${bounds.max}.`);
    }
    return { ok: true, value: value.toString() };
  }
  const bytes = /^bytes(\d*)$/.exec(type);
  if (bytes) {
    if (!/^0x([0-9a-fA-F]{2})*$/.test(text)) return bad("Enter hex bytes starting with 0x.");
    if (bytes[1] && text.length !== 2 + Number(bytes[1]) * 2) {
      return bad(`Enter exactly ${bytes[1]} bytes (${Number(bytes[1]) * 2} hex characters).`);
    }
    return { ok: true, value: text };
  }
  // Arrays and tuples are typed as JSON; the server checks every element against the ABI.
  if (type.endsWith("]") || type === "tuple" || type.startsWith("tuple")) {
    try {
      const value: unknown = JSON.parse(text);
      return typeof value === "object" && value !== null
        ? { ok: true, value }
        : bad("Enter a JSON array or object.");
    } catch {
      return bad("Enter valid JSON.");
    }
  }
  return bad(`The type ${type} is not supported here.`);
}

export type ParsedValue =
  { readonly ok: true; readonly wei: string } | { readonly ok: false; readonly message: string };

const MAX_VALUE_WEI = 2n ** 256n - 1n;

/**
 * Turns the amount typed in coin units (for example "0.5") into whole wei as a decimal string.
 * Empty means 0. Exact decimal parsing, no floats (R10). The server stays the authority.
 */
export function parseValueText(raw: string): ParsedValue {
  const text = raw.trim();
  if (text === "") return { ok: true, wei: "0" };
  const match = /^(\d+)(?:\.(\d{1,18}))?$/.exec(text);
  if (!match) {
    return { ok: false, message: "Enter an amount like 0.5, with at most 18 decimals." };
  }
  const wei = BigInt(match[1]!) * 10n ** 18n + BigInt((match[2] ?? "").padEnd(18, "0"));
  if (wei > MAX_VALUE_WEI) return { ok: false, message: "This amount is too large." };
  return { ok: true, wei: wei.toString() };
}

/** "0.5 ETH" for a wei string, using the network symbol; "0 ETH" when nothing is sent. */
export function valueLabel(valueWei: string, symbol: string): string {
  const text = formatEth(valueWei, 18);
  return text ? text.replace(/ ETH$/, ` ${symbol}`) : `0 ${symbol}`;
}

export interface ParsedArguments {
  readonly values: ReadonlyArray<unknown>;
  readonly errors: Readonly<Record<number, string>>;
  readonly valid: boolean;
}

/** Parses every input; `errors` is keyed by 0-based input position. */
export function parseArguments(
  inputs: ReadonlyArray<ConstructorInput>,
  raws: ReadonlyArray<string>,
): ParsedArguments {
  const values: unknown[] = [];
  const errors: Record<number, string> = {};
  inputs.forEach((input, index) => {
    const parsed = parseArgument(input.type, raws[index] ?? "");
    if (parsed.ok) values.push(parsed.value);
    else errors[index] = parsed.message;
  });
  return { values, errors, valid: Object.keys(errors).length === 0 };
}

/**
 * The server names a bad argument as "Argument N (name, type): ..." (M2 constructor validation).
 * ASSUMPTION: a reason carries only a code and a message (contracts are fixed), so the screen
 * finds the field by that prefix. If the wording changes, the message still shows in the list.
 */
export function serverFieldErrors(
  reasons: ReadonlyArray<PreflightReasonView>,
): Readonly<Record<number, string>> {
  const errors: Record<number, string> = {};
  for (const reason of reasons) {
    if (reason.code !== "CONSTRUCTOR_ARGS_INVALID") continue;
    const match = /^Argument (\d+) \([^)]*\): (.+)$/.exec(reason.message);
    if (match) errors[Number(match[1]) - 1] = match[2]!;
  }
  return errors;
}

export const PREFLIGHT_REASON_LABELS: Readonly<Partial<Record<PreflightReason, string>>> = {
  INSUFFICIENT_BALANCE: "The deployer balance is below the maximum cost. Top up the wallet.",
  GAS_LIMIT_EXCEEDED: "The deployment needs more gas than the network allows.",
  ESTIMATE_FAILED: "The deployment would fail (gas estimation failed).",
  RPC_UNAVAILABLE: "The environment RPC is unavailable. Try again in a moment.",
  WRONG_CHAIN: "The environment RPC reports a different chain than configured.",
  WALLET_NOT_READY: "The deployer wallet is not ready.",
  WALLET_BUSY: "Another deployment is already pending for this wallet.",
  VALUE_NOT_ALLOWED: "This constructor is not payable, so no value can be sent.",
  RUN_NOT_PASSED: "The pipeline run has not passed.",
  ARTIFACT_NOT_DEPLOYABLE: "Only deployable artifacts can be deployed.",
  ARTIFACT_INTEGRITY_FAILED: "The artifact failed its integrity check.",
  ARTIFACT_NOT_IN_RUN: "The artifact does not belong to this run.",
  ENVIRONMENT_NOT_IN_PROJECT: "The environment does not belong to this project.",
};

/** Reasons the user can read: a known label wins over the server text. */
export function reasonText(reason: PreflightReasonView): string {
  return PREFLIGHT_REASON_LABELS[reason.code as PreflightReason] ?? reason.message;
}

export const PARAMETER_ERROR_MESSAGES: ErrorMessageTable = {
  M2_PREFLIGHT_FAILED: "The deployment cannot go ahead yet.",
};

export interface CostView {
  readonly gasLimit: string;
  readonly maxCost: string;
  readonly balance: string;
  readonly balanceAfter: string;
  readonly maxFeeGwei: string;
  /** How many more deployments of this cost the balance after covers, or null if unknown. */
  readonly moreDeployments: number | null;
  readonly enoughFunds: boolean;
}

const eth = (wei: string, symbol: string): string => {
  const text = formatEth(wei, 4);
  return text ? text.replace(/ ETH$/, ` ${symbol}`) : "Unavailable";
};

function gwei(wei: bigint): string {
  const tenths = (wei * 10n) / 10n ** 9n;
  return `${tenths / 10n}.${tenths % 10n}`;
}

/** Number formatting for the cost cards; the symbol follows the network (Figma 6290:45319). */
export function costView(answer: PreflightAnswer, symbol: string): CostView {
  const maxCost = BigInt(answer.maxCostWei);
  const after = BigInt(answer.balanceAfterWei);
  return {
    gasLimit: BigInt(answer.gasLimit).toLocaleString("en-US"),
    maxCost: eth(answer.maxCostWei, symbol),
    balance: eth(answer.balanceWei, symbol),
    balanceAfter: eth(answer.balanceAfterWei, symbol),
    maxFeeGwei: gwei(BigInt(answer.maxFeePerGasWei)),
    moreDeployments: maxCost > 0n && after >= 0n ? Number(after / maxCost) : null,
    enoughFunds: after >= 0n,
  };
}

/** "SepoliaETH" on Sepolia, "ETH (test)" style is kept by the environment table. */
export function networkSymbol(network: string): string {
  return network === "sepolia" ? "SepoliaETH" : "ETH";
}

export function parseConstructorInfo(raw: unknown): ConstructorInfo | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Partial<ConstructorInfo>;
  if (typeof obj.contractName !== "string" || !Array.isArray(obj.inputs)) return null;
  return {
    artifactId: String(obj.artifactId ?? ""),
    contractName: obj.contractName,
    payable: obj.payable === true,
    inputs: (obj.inputs as ReadonlyArray<Partial<ConstructorInput> | null>).map((input) => ({
      name: typeof input?.name === "string" ? input.name : "",
      type: String(input?.type ?? ""),
    })),
  };
}

export function parsePreflightAnswer(raw: unknown): PreflightAnswer | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const keys = ["gasLimit", "maxFeePerGasWei", "maxCostWei", "balanceWei", "balanceAfterWei"];
  return keys.every((k) => typeof o[k] === "string" && /^-?\d+$/.test(o[k]))
    ? (o as unknown as PreflightAnswer)
    : null;
}
