import type { m1 } from "@chainops/contracts";
import { describe, expect, it } from "vitest";
import { validateConstructorCall } from "./constructor-args.js";

const PAYABLE_ABI: ReadonlyArray<m1.AbiItem> = [
  {
    type: "constructor",
    stateMutability: "payable",
    inputs: [
      { name: "owner", type: "address" },
      { name: "cap", type: "uint256" },
    ],
  },
];

const NONPAYABLE_ABI: ReadonlyArray<m1.AbiItem> = [
  {
    type: "constructor",
    stateMutability: "nonpayable",
    inputs: [{ name: "name", type: "string" }],
  },
];

describe("validateConstructorCall", () => {
  it("[AC-T-M2-004] accepts valid ABI-encoded constructor arguments and payable value", () => {
    expect(
      validateConstructorCall(
        PAYABLE_ABI,
        ["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", "1000"],
        10n,
      ),
    ).toEqual({ ok: true });
    expect(validateConstructorCall([], [], 0n)).toEqual({ ok: true });
  });

  it("[AC-T-M2-004] refuses wrong argument count, invalid ABI value, and non-payable wei", () => {
    expect(
      validateConstructorCall(PAYABLE_ABI, ["0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"], 0n),
    ).toMatchObject({ ok: false, reason: "CONSTRUCTOR_ARGS_INVALID" });
    expect(validateConstructorCall(PAYABLE_ABI, ["not-an-address", "1000"], 0n)).toMatchObject({
      ok: false,
      reason: "CONSTRUCTOR_ARGS_INVALID",
    });
    expect(validateConstructorCall(NONPAYABLE_ABI, ["Token"], 1n)).toMatchObject({
      ok: false,
      reason: "VALUE_NOT_ALLOWED",
    });
  });
});
