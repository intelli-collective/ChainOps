import { createHmac, timingSafeEqual } from "node:crypto";

const SIGNATURE = /^sha256=[0-9a-f]{64}$/;

/** ADR-018 rule 2.2: authenticate the raw bytes before using any JSON fields. */
export function matchesWebhookSignature(
  rawBody: Buffer,
  signature: string | undefined,
  secret: string,
): boolean {
  if (signature === undefined || !SIGNATURE.test(signature)) return false;

  const expected = Buffer.from(
    `sha256=${createHmac("sha256", secret).update(rawBody).digest("hex")}`,
    "ascii",
  );
  const received = Buffer.from(signature, "ascii");
  return received.length === expected.length && timingSafeEqual(received, expected);
}
