// The output of one exec. `node:http` and not `fetch`: a command may print nothing for minutes, and
// `fetch` gives up on a silent body after its own timeout instead of the stage's.
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { StringDecoder } from "node:string_decoder";
import { UnavailableError } from "../../../../platform/errors/platform.error.js";

export type OpenExecStream = (url: URL, signal: AbortSignal) => Promise<AsyncIterable<Uint8Array>>;

export const openExecStream: OpenExecStream = (url, signal) =>
  new Promise((resolve, reject) => {
    const send = url.protocol === "https:" ? httpsRequest : httpRequest;
    const request = send(
      url,
      { method: "POST", headers: { "content-type": "application/json" }, signal },
      (response) => {
        if (response.statusCode === 200) return resolve(response);
        response.destroy();
        reject(new UnavailableError("docker"));
      },
    );
    request.on("error", () => reject(new UnavailableError("docker")));
    request.end(JSON.stringify({ Detach: false, Tty: false }));
  });

const HEADER = 8;

/**
 * Docker frames output as `[stream, 0, 0, 0, size:u32be] payload`. Payloads are handed on as they
 * arrive, never collected, and a character split between two pieces is kept whole.
 */
export async function readExecOutput(
  stream: AsyncIterable<Uint8Array>,
  onOutput: (text: string) => void,
): Promise<void> {
  const decoders = new Map<number, StringDecoder>();
  let header = Buffer.alloc(0);
  let remaining = 0;
  let decoder = new StringDecoder("utf8");
  for await (const chunk of stream) {
    let rest = Buffer.from(chunk);
    while (rest.length > 0) {
      if (remaining === 0) {
        const needed = HEADER - header.length;
        header = Buffer.concat([header, rest.subarray(0, needed)]);
        rest = rest.subarray(needed);
        if (header.length < HEADER) continue;
        const type = header[0] ?? 0;
        remaining = header.readUInt32BE(4);
        decoder = decoders.get(type) ?? new StringDecoder("utf8");
        decoders.set(type, decoder);
        header = Buffer.alloc(0);
        continue;
      }
      const payload = rest.subarray(0, remaining);
      rest = rest.subarray(payload.length);
      remaining -= payload.length;
      const text = decoder.write(payload);
      if (text !== "") onOutput(text);
    }
  }
  for (const last of decoders.values()) {
    const text = last.end();
    if (text !== "") onOutput(text);
  }
}
