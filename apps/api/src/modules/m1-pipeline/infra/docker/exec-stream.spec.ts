import { describe, expect, it } from "vitest";
import { readExecOutput } from "./exec-stream.js";

const frame = (type: number, payload: Buffer) => {
  const header = Buffer.alloc(8);
  header[0] = type;
  header.writeUInt32BE(payload.length, 4);
  return Buffer.concat([header, payload]);
};

describe("exec output", () => {
  it("joins frames split at any byte, keeping characters and both streams whole", async () => {
    const euro = Buffer.from("€");
    const all = Buffer.concat([
      frame(1, Buffer.concat([Buffer.from("cost "), euro.subarray(0, 1)])),
      frame(2, Buffer.from("warn\n")),
      frame(1, Buffer.concat([euro.subarray(1), Buffer.from("5\n")])),
    ]);
    async function* bytes() {
      for (const byte of all) yield Uint8Array.of(byte);
      await Promise.resolve();
    }
    let text = "";
    await readExecOutput(bytes(), (piece) => {
      text += piece;
    });
    expect(text).toBe("cost warn\n€5\n");
  });
});
