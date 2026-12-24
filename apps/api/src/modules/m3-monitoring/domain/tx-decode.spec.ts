import { describe, expect, it } from "vitest";
import { encodeFunctionData, parseAbi } from "viem";
import { decodeFunctionCall } from "./tx-decode.js";

const abi = parseAbi(["function withdraw(uint256 amount)", "function pause()"]);

describe("ADR-023 r6.4 function-call decoding", () => {
  it("[AC-252] decodes a known selector to its function name", () => {
    const input = encodeFunctionData({ abi, functionName: "withdraw", args: [500n] });
    expect(decodeFunctionCall(abi, input)).toEqual({
      functionSelector: input.slice(0, 10).toLowerCase(),
      functionName: "withdraw",
    });
  });
  it("[AC-252] keeps the selector but leaves the name null when it matches no ABI function", () => {
    const input = "0xdeadbeef00000000000000000000000000000000000000000000000000000000beef";
    expect(decodeFunctionCall(abi, input)).toEqual({
      functionSelector: "0xdeadbeef",
      functionName: null,
    });
  });
  it("[AC-252] leaves both null when the input is too short to hold a selector", () => {
    expect(decodeFunctionCall(abi, "0x1234")).toEqual({
      functionSelector: null,
      functionName: null,
    });
    expect(decodeFunctionCall(abi, "0x")).toEqual({ functionSelector: null, functionName: null });
  });
  it("[AC-252] never throws on an empty ABI", () => {
    const input = encodeFunctionData({ abi, functionName: "pause", args: [] });
    expect(decodeFunctionCall([], input)).toEqual({
      functionSelector: input.slice(0, 10).toLowerCase(),
      functionName: null,
    });
  });
});
