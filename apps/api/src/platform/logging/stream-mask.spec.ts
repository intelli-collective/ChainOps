import { describe, expect, it } from "vitest";
import { StreamMasker } from "./stream-mask.js";

const SECRET = "fake-token-value-123";

function mask(chunks: string[], secrets = [SECRET]): string {
  const masker = new StreamMasker();
  for (const secret of secrets) masker.add(secret);
  return chunks.map((chunk) => masker.push(chunk)).join("") + masker.flush();
}

describe("StreamMasker (ADR-015 rule 9.2)", () => {
  it("[AC-M1.4.F02] masks a secret split at every position across two chunks", () => {
    const line = `before ${SECRET} after`;
    for (let at = 0; at <= line.length; at += 1) {
      expect(mask([line.slice(0, at), line.slice(at)])).toBe("before *** after");
    }
  });

  it("[AC-M1.4.F02] masks a secret that arrives one character at a time", () => {
    expect(mask([...`a ${SECRET} b`])).toBe("a *** b");
  });

  it("[AC-M1.4.F02] masks the base64 and URL-encoded forms", () => {
    const secret = "p@ss word!";
    const text = `${Buffer.from(secret).toString("base64")} ${encodeURIComponent(secret)}`;
    expect(mask([text], [secret])).toBe("*** ***");
  });

  it("[AC-M1.4.F02] leaves no part of a longer secret that contains a shorter one", () => {
    const masked = mask(["x abcd", "efgh y"], ["abcd", "abcdefgh"]);
    expect(masked).toBe("x *** y");
  });

  it("[AC-M1.4.F02] ignores values shorter than 4 characters", () => {
    expect(mask(["a abc b"], ["abc"])).toBe("a abc b");
  });
});
