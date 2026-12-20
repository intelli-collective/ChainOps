import type { m1 } from "@chainops/contracts";
import { decodeEventLog, toEventSignature, type Abi, type AbiEvent } from "viem";

export function eventJson(value: unknown): unknown {
  if (typeof value === "bigint") return value.toString();
  if (Array.isArray(value)) return value.map(eventJson);
  if (value !== null && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, eventJson(item)]));
  return value;
}

/** Failed decoding preserves raw evidence; no log is silently omitted. ABI is validated by C-017. */
export function decodeLog(input: readonly m1.AbiItem[], log: m1.RpcLog) {
  const abi = input as Abi;
  try {
    const decoded = decodeEventLog({
      abi,
      data: log.data,
      topics: [...log.topics] as [`0x${string}`, ...`0x${string}`[]],
      strict: true,
    });
    const event = abi.find(
      (item): item is AbiEvent =>
        item.type === "event" &&
        !item.anonymous &&
        item.name === decoded.eventName &&
        (() => {
          try {
            return (
              decodeEventLog({
                abi: [item],
                data: log.data,
                topics: [...log.topics] as [`0x${string}`, ...`0x${string}`[]],
                strict: true,
              }).eventName === decoded.eventName
            );
          } catch {
            return false;
          }
        })(),
    );
    if (!event) return { eventName: null, eventSignature: null, decodedParameters: null };
    const parameters = Array.isArray(decoded.args)
      ? Object.fromEntries(
          decoded.args.map((value, i) => [event.inputs[i]?.name || String(i), eventJson(value)]),
        )
      : (eventJson(decoded.args ?? {}) as Record<string, unknown>);
    return {
      eventName: event.name,
      eventSignature: toEventSignature(event),
      decodedParameters: parameters,
    };
  } catch {
    return { eventName: null, eventSignature: null, decodedParameters: null };
  }
}
