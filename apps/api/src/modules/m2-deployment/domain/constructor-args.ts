// Constructor argument validation against ABI (ADR-021 r3.2, ADR-025 r2.1, r8.4).
import type { m1 } from "@chainops/contracts";
import { encodeAbiParameters } from "viem";

export interface ConstructorValidationResult {
  readonly ok: boolean;
  readonly reason?: "CONSTRUCTOR_ARGS_INVALID" | "VALUE_NOT_ALLOWED";
  readonly message?: string;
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

  try {
    encodeAbiParameters(inputs, constructorArgs);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason: "CONSTRUCTOR_ARGS_INVALID",
      message: "Constructor arguments do not match the contract ABI.",
    };
  }
}
