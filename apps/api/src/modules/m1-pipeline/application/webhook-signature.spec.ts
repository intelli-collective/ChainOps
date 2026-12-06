import { createHmac, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { matchesWebhookSignature } from "./webhook-signature.js";

describe("GitHub webhook signature", () => {
  const secret = randomBytes(32).toString("hex");
  const rawBody = Buffer.from('{ "message": "café" }\n');
  const signature = `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`;

  it("[AC-M1.3.F02] verifies the original bytes including whitespace and UTF-8", () => {
    expect(matchesWebhookSignature(rawBody, signature, secret)).toBe(true);
  });

  it("[AC-M1.3.F02] rejects a one-byte change to the signed body", () => {
    const changed = Buffer.from(rawBody);
    changed[1] = 0x09;
    expect(matchesWebhookSignature(changed, signature, secret)).toBe(false);
  });

  it("[AC-M1.3.F02] rejects missing and malformed signatures", () => {
    for (const invalid of [undefined, signature.slice(0, -1), `${signature},${signature}`]) {
      expect(matchesWebhookSignature(rawBody, invalid, secret)).toBe(false);
    }
  });
});
