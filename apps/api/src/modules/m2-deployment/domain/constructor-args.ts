// Constructor argument validation against ABI (ADR-021 r3.2, ADR-025 r2.1, r8.4).
import type { m1 } from "@chainops/contracts";
import { encodeAbiParameters } from "viem";

export interface ConstructorValidationResult {
  readonly ok: boolean;
  readonly reason?: "CONSTRUCTOR_ARGS_INVALID" | "VALUE_NOT_ALLOWED";
  readonly message?: string;
  /** 1-based position of the first bad argument, when one argument is to blame. */
  readonly argument?: number;
}

export function validateConstructorCall(
  abi: ReadonlyArray<m1.AbiItem>,
  constructorArgs: ReadonlyArray<unknown>,
  valueWei: bigint,
): ConstructorValidationResult {
  if (valueWei < 0n) {
    return {
      ok: false,
      reason: "VALUE_NOT_ALLOWED",
      message: "Deployment value must be non-negative.",
    };
  }

  const ctor = abi.find((item) => item.type === "constructor");
  const isPayable = ctor?.stateMutability === "payable";
  if (valueWei > 0n && !isPayable) {
    return {
      ok: false,
      reason: "VALUE_NOT_ALLOWED",
      message: "Non-payable constructor must have value 0.",
    };
  }

  const inputs = ctor?.inputs ?? [];
  if (constructorArgs.length !== inputs.length) {
    return {
      ok: false,
      reason: "CONSTRUCTOR_ARGS_INVALID",
      message: `Expected ${inputs.length} constructor argument(s), got ${constructorArgs.length}.`,
    };
  }

  if (inputs.length === 0) {
    return { ok: true };
  }

  // Encode one argument at a time so the message can name the bad one (field error, #212).
  // ASSUMPTION: the web maps a server message back to its field by the "Argument N (" prefix,
  // because a Reason carries only a code and a message (contracts are fixed, AGENTS.md R4).
  for (const [index, input] of inputs.entries()) {
    try {
      encodeAbiParameters([input], [constructorArgs[index]]);
    } catch {
      return {
        ok: false,
        reason: "CONSTRUCTOR_ARGS_INVALID",
        argument: index + 1,
        message: `Argument ${index + 1} (${input.name || "unnamed"}, ${input.type}): the value does not match the type.`,
      };
    }
  }
  return { ok: true };
}
