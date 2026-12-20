import { describe, expect, it } from "vitest";
import { encodeAbiParameters, encodeEventTopics, parseAbi } from "viem";
import type { m1 } from "@chainops/contracts";
import { decodeLog, eventJson } from "./event-decode.js";

const abi = parseAbi(["event Released(address indexed recipient, uint256 amount)"]);
const log: m1.RpcLog = {
  address: `0x${"12".repeat(20)}` as m1.RpcLog["address"],
  blockNumber: 10n,
  blockHash: `0x${"ab".repeat(32)}` as m1.RpcLog["blockHash"],
  transactionHash: `0x${"cd".repeat(32)}` as m1.RpcLog["transactionHash"],
  logIndex: 0n,
  topics: encodeEventTopics({
    abi,
    eventName: "Released",
    args: { recipient: `0x${"12".repeat(20)}` },
  }) as m1.RpcLog["topics"],
  data: encodeAbiParameters([{ type: "uint256" }], [2n ** 200n]),
};
describe("confirmed event decoding", () => {
  it("[AC-M3.2.F01-01] preserves full integers and the canonical event signature", () => {
    expect(decodeLog(abi, log)).toMatchObject({
      eventName: "Released",
      eventSignature: "Released(address,uint256)",
      decodedParameters: { recipient: `0x${"12".repeat(20)}`, amount: (2n ** 200n).toString() },
    });
  });
  it("[AC-M3.2.F01-01] keeps malformed or unknown logs undecoded", () => {
    expect(decodeLog(abi, { ...log, data: "0x" })).toEqual({
      eventName: null,
      eventSignature: null,
      decodedParameters: null,
    });
    expect(decodeLog([], log).eventName).toBeNull();
  });
  it("[AC-M3.2.F01-01] serializes nested arrays without truncating bigint values", () => {
    expect(eventJson({ tuple: [1n, { value: 2n ** 100n }] })).toEqual({
      tuple: ["1", { value: (2n ** 100n).toString() }],
    });
  });
});
